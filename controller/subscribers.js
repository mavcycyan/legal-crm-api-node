const db = require('../db/connection')
const Subscribers = require('../model/Subscribers')
const SubscriberWorks = require('../model/SubscriberWorks')
const Users = require('../model/Users')
const Finances = require('../model/Finances')
const Files = require('../model/Files')
const calculations = require('./calculations')
const { listQuery, columns } = require('../utils/query')
const { fromJson } = require('../utils/json')
const { required } = require('../utils/validate')
const { sendResponse, sendError } = require('../utils/response')

const PENDING_WORKS = "(SELECT COUNT(*) FROM subscriber_works w WHERE w.subscriber_id = subscribers.id AND w.result = 'pending')"

const allowed = {
    sort: {
        ...columns('subscribers', ['id', 'name', 'edrpou', 'contract_date', 'contact_person_name', 'director_person_name',
            'accountant_person_name', 'legal_address', 'actual_address', 'created_at']),
        pending_works: PENDING_WORKS
    },
    search: columns('subscribers', ['name', 'edrpou'])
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

function advocatesMap() {
    const map = {}
    db.prepare('SELECT id, name FROM users WHERE role_id = 4').all().forEach(u => { map[u.id] = u.name })
    return map
}

function list(req, res, inactive) {
    const input = req.query
    const q = listQuery(input, allowed)
    const withPending = input.with_pending !== undefined

    const where = ['subscribers.inactive = ?', ...q.where]
    if (!inactive && withPending && input.filtcust_pending === 'pending') {
        where.push(`${PENDING_WORKS} > 0`)
    }
    const pendingSelect = withPending && !inactive ? PENDING_WORKS : 'NULL'
    const advocates = advocatesMap()

    const subscribers = db.prepare(`SELECT subscribers.*, ${pendingSelect} AS pending_works FROM subscribers
                                    WHERE ${where.join(' AND ')}${q.order}${q.limit}`)
        .all(inactive, ...q.params)
        .map(s => listItem(s, advocates, inactive ? undefined : withPending))

    const count = db.prepare(`SELECT COUNT(*) AS c FROM subscribers WHERE ${['subscribers.inactive = ?', ...q.where].join(' AND ')}`)
        .get(inactive, ...q.params).c

    sendResponse(res, subscribers, 'Subscribers returned successfully', count)
}

module.exports.getList = async function(req, res) {
    list(req, res, 0)
}

module.exports.getArchive = async function(req, res) {
    list(req, res, 1)
}

module.exports.getSubscriber = async function(req, res) {
    const subscriber = Subscribers.find(req.params.id)
    if (!subscriber) {
        return sendError(res, 'Subscriber not found.', null, 404)
    }

    subscriber.subscriber_works = db.prepare('SELECT * FROM subscriber_works WHERE subscriber_id = ? ORDER BY id').all(subscriber.id)
        .map(work => ({ ...work, what_done: fromJson(work.what_done), worker: fromJson(work.worker) }))

    if (subscriber.responsible_person_id !== null) {
        const person = Users.find(subscriber.responsible_person_id)
        subscriber.responsible_person = person ? person.name : null
    }
    const price = Finances.latest('subscribers', subscriber.id)
    subscriber.fee = price ? price.price : null
    subscriber.date_end = price ? price.date_end : null

    sendResponse(res, subscriber, `Subscriber "${subscriber.name}" returned successfully`)
}

module.exports.addSubscriber = async function(req, res) {
    const input = req.body
    const errors = required(input, ['name'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }

    const subscriber = db.transaction(() => {
        const created = Subscribers.create(input)
        if (input.fee !== undefined) {
            Finances.createInitial('subscribers', created.id, input.contract_date ?? null, input.fee, input.payment)
        }
        return created
    })()

    sendResponse(res, subscriber, 'Subscriber created successfully')
}

module.exports.updateSubscriber = async function(req, res) {
    const input = req.body
    const subscriber = Subscribers.find(req.params.id)
    if (!subscriber) {
        return sendError(res, 'Subscriber not found.', null, 404)
    }
    const errors = required(input, ['name'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }

    const fields = ['name', 'edrpou', 'contract_date', 'responsible_person_id', 'contact_person_name', 'contact_person_phone',
        'director_person_name', 'director_person_phone', 'accountant_person_name', 'accountant_person_phone',
        'legal_address', 'actual_address', 'info', 'holder']
    const data = {}
    fields.forEach(field => { data[field] = input[field] ?? null })

    const updated = Subscribers.update(subscriber.id, data)
    sendResponse(res, updated, `Subscriber "${updated.name}" updated successfully.`)
}

module.exports.updateStopReason = async function(req, res) {
    const subscriber = Subscribers.find(req.params.id)
    if (!subscriber) {
        return sendError(res, 'Subscriber not found.', null, 404)
    }
    const updated = Subscribers.update(subscriber.id, { stop_reason: req.body.stop_reason ?? null })
    sendResponse(res, updated, `Subscriber "${updated.name}" stop reason updated successfully.`)
}

module.exports.setActivity = async function(req, res) {
    const subscriber = Subscribers.find(req.params.id)
    if (!subscriber) {
        return sendError(res, 'Subscriber not found.', null, 404)
    }
    const errors = required(req.body, ['inactive'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }

    const inactive = Number(req.body.inactive)
    const updated = db.transaction(() => {
        // archiving closes the current month's balance for this subscriber
        if (inactive === 1) {
            calculations.generateForSubscriber(subscriber.id)
        }
        return Subscribers.update(subscriber.id, { inactive })
    })()

    sendResponse(res, updated, `Subscriber "${updated.name}" inactive status changed to "${req.body.inactive}" successfully.`)
}

module.exports.deleteSubscriber = async function(req, res) {
    const subscriber = Subscribers.find(req.params.id)
    if (!subscriber) {
        return sendError(res, 'Subscriber not found.', null, 404)
    }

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

    res.json({ success: true, message: `Subscriber "${subscriber.name}" deleted successfully.` })
}
