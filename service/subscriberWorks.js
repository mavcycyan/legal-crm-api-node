const db = require('../db/connection')
const SubscriberWorks = require('../model/SubscriberWorks')
const Users = require('../model/Users')
const Finances = require('../model/Finances')
const Files = require('../model/Files')
const { listQuery, columns } = require('../utils/query')
const { fromJson, withJson } = require('../utils/json')
const { workFields, feeFields } = require('../utils/works')
const { requireFields } = require('../utils/validate')
const { ServiceError, NotFoundError } = require('../utils/errors')

const allowed = {
    filter: columns('subscriber_works', ['result', 'name']),
    sort: columns('subscriber_works', ['id', 'date', 'date_end', 'name', 'result', 'created_at']),
    search: columns('subscriber_works', ['name'])
}

function findOrFail(id) {
    const work = SubscriberWorks.find(id)
    if (!work) {
        throw new NotFoundError('Subscriber work not found.')
    }
    return work
}

function getList(query) {
    const subscriberId = query.subscriber_id
    if (!subscriberId) {
        throw new ServiceError('No subscriber_id sent')
    }
    const q = listQuery(query, allowed)
    const where = ['subscriber_works.subscriber_id = ?', ...q.where].join(' AND ')
    const names = Users.namesMap()

    const items = db.prepare(`SELECT * FROM subscriber_works WHERE ${where}${q.order}${q.limit}`)
        .all(subscriberId, ...q.params).map(work => {
            const worker = fromJson(work.worker)
            return {
                id: work.id,
                date: work.date,
                date_end: work.date_end,
                name: work.name,
                result: work.result,
                worker,
                workers_names: Users.namesOf(worker, names),
                ...feeFields(Finances.latest('subscriberworks', work.id)),
                subscriber_id: work.subscriber_id
            }
        })
    const count = db.prepare(`SELECT COUNT(*) AS c FROM subscriber_works WHERE ${where}`).get(subscriberId, ...q.params).c

    return { items, count }
}

function getWork(id) {
    const work = findOrFail(id)
    const latest = Finances.latest('subscriberworks', work.id)
    work.worker = fromJson(work.worker)
    work.what_done = fromJson(work.what_done)
    work.workers_names = Users.namesOf(work.worker)
    work.fee = latest ? latest.price : null
    work.status = latest ? latest.status : null
    return work
}

function addWork(input) {
    requireFields(input, ['date', 'subscriber_id'])

    const work = db.transaction(() => {
        const created = SubscriberWorks.create({ ...input, ...workFields(input) })
        if (input.fee !== undefined) {
            Finances.createInitial('subscriberworks', created.id, input.date, input.fee, input.payment)
        }
        return created
    })()

    return withJson(work, ['worker', 'what_done'])
}

function updateWork(id, input) {
    const work = findOrFail(id)
    requireFields(input, ['date', 'subscriber_id'])

    const updated = SubscriberWorks.update(work.id, {
        date: input.date,
        date_end: input.date_end ?? null,
        name: input.name ?? null,
        result: input.result ?? null,
        subscriber_id: input.subscriber_id,
        what_done: null,
        worker: null,
        ...workFields(input)
    })
    return withJson(updated, ['worker', 'what_done'])
}

function deleteWork(id) {
    const work = findOrFail(id)
    db.transaction(() => {
        Finances.deleteForParent('subscriberworks', work.id)
        Files.removeForWork('subscriber_works', work.id)
        SubscriberWorks.remove(work.id)
    })()
}

module.exports = { getList, getWork, addWork, updateWork, deleteWork }
