const db = require('../db/connection')
const Subscribers = require('../model/Subscribers')
const SubscriberWorks = require('../model/SubscriberWorks')
const Users = require('../model/Users')
const Finances = require('../model/Finances')
const Files = require('../model/Files')
const calculationsService = require('./calculations')
const { listQuery, columns } = require('../utils/query')
const { withJson } = require('../utils/json')
const { requireFields } = require('../utils/validate')
const { NotFoundError } = require('../utils/errors')

const PENDING_WORKS = "(SELECT COUNT(*) FROM subscriber_works w WHERE w.subscriber_id = subscribers.id AND w.result = 'pending')"

const allowed = {
    sort: {
        ...columns('subscribers', ['id', 'name', 'edrpou', 'contract_date', 'contact_person_name', 'director_person_name',
            'accountant_person_name', 'legal_address', 'actual_address', 'created_at']),
        pending_works: PENDING_WORKS
    },
    search: columns('subscribers', ['name', 'edrpou'])
}

const editable = ['name', 'edrpou', 'contract_date', 'responsible_person_id', 'contact_person_name', 'contact_person_phone',
    'director_person_name', 'director_person_phone', 'accountant_person_name', 'accountant_person_phone',
    'legal_address', 'actual_address', 'info', 'holder']

function findOrFail(id) {
    const subscriber = Subscribers.find(id)
    if (!subscriber) {
        throw new NotFoundError('Subscriber not found.')
    }
    return subscriber
}

function listItem(subscriber, advocates, withPending) {
    const price = Finances.latest('subscribers', subscriber.id)
    const item = {
        id: subscriber.id,
        name: subscriber.name,
        edrpou: subscriber.edrpou,
        // the original API looks up the responsible person among advocates only
        responsible_person: advocates[subscriber.responsible_person_id] ?? null,
        contract_date: subscriber.contract_date,
        contact_person_name: subscriber.contact_person_name,
        contact_person_phone: subscriber.contact_person_phone,
        director_person_name: subscriber.director_person_name,
        director_person_phone: subscriber.director_person_phone,
        accountant_person_name: subscriber.accountant_person_name,
        accountant_person_phone: subscriber.accountant_person_phone,
        legal_address: subscriber.legal_address,
        actual_address: subscriber.actual_address
    }
    if (withPending !== undefined) {
        item.pending_works = withPending ? subscriber.pending_works : null
    }
    item.fee = price ? price.price : null
    item.fee_status = price ? price.status : null
    return item
}

function list(query, inactive) {
    const q = listQuery(query, allowed)
    const withPending = query.with_pending !== undefined

    const where = ['subscribers.inactive = ?', ...q.where]
    const params = [inactive, ...q.params]
    // the total ignores the "pending only" filter, like the original API
    const count = db.prepare(`SELECT COUNT(*) AS c FROM subscribers WHERE ${where.join(' AND ')}`).get(...params).c

    if (!inactive && withPending && query.filtcust_pending === 'pending') {
        where.push(`${PENDING_WORKS} > 0`)
    }
    const pendingSelect = withPending && !inactive ? PENDING_WORKS : 'NULL'
    const advocates = Users.advocatesMap()

    const items = db.prepare(`SELECT subscribers.*, ${pendingSelect} AS pending_works FROM subscribers
                              WHERE ${where.join(' AND ')}${q.order}${q.limit}`)
        .all(...params)
        .map(s => listItem(s, advocates, inactive ? undefined : withPending))

    return { items, count }
}

function getList(query) {
    return list(query, 0)
}

function getArchive(query) {
    return list(query, 1)
}

function getSubscriber(id) {
    const subscriber = findOrFail(id)

    subscriber.subscriber_works = db.prepare('SELECT * FROM subscriber_works WHERE subscriber_id = ? ORDER BY id').all(subscriber.id)
        .map(work => withJson(work, ['what_done', 'worker']))

    if (subscriber.responsible_person_id !== null) {
        const person = Users.find(subscriber.responsible_person_id)
        subscriber.responsible_person = person ? person.name : null
    }
    const price = Finances.latest('subscribers', subscriber.id)
    subscriber.fee = price ? price.price : null
    subscriber.date_end = price ? price.date_end : null

    return subscriber
}

function addSubscriber(input) {
    requireFields(input, ['name'])

    return db.transaction(() => {
        const created = Subscribers.create(input)
        if (input.fee !== undefined) {
            Finances.createInitial('subscribers', created.id, input.contract_date ?? null, input.fee, input.payment)
        }
        return created
    })()
}

function updateSubscriber(id, input) {
    const subscriber = findOrFail(id)
    requireFields(input, ['name'])

    const data = {}
    editable.forEach(field => { data[field] = input[field] ?? null })

    return Subscribers.update(subscriber.id, data)
}

function updateStopReason(id, input) {
    const subscriber = findOrFail(id)
    return Subscribers.update(subscriber.id, { stop_reason: input.stop_reason ?? null })
}

function setActivity(id, input) {
    const subscriber = findOrFail(id)
    requireFields(input, ['inactive'])

    const inactive = Number(input.inactive)
    return db.transaction(() => {
        // archiving closes the current month's balance for this subscriber
        if (inactive === 1) {
            calculationsService.generateForSubscriber(subscriber.id)
        }
        return Subscribers.update(subscriber.id, { inactive })
    })()
}

// Deletes the subscriber with works, files, fees and calculations, returns the deleted subscriber
function deleteSubscriber(id) {
    const subscriber = findOrFail(id)

    db.transaction(() => {
        db.prepare('SELECT id FROM subscriber_works WHERE subscriber_id = ?').all(subscriber.id).forEach(work => {
            Finances.deleteForParent('subscriberworks', work.id)
            Files.removeForWork('subscriber_works', work.id)
            SubscriberWorks.remove(work.id)
        })
        Finances.deleteForParent('subscribers', subscriber.id)
        db.prepare('DELETE FROM subscr_calculations WHERE subscriber_id = ?').run(subscriber.id)
        Subscribers.remove(subscriber.id)
    })()

    return subscriber
}

module.exports = {
    getList, getArchive, getSubscriber, addSubscriber, updateSubscriber, updateStopReason, setActivity, deleteSubscriber
}
