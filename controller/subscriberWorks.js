const db = require('../db/connection')
const SubscriberWorks = require('../model/SubscriberWorks')
const Users = require('../model/Users')
const Finances = require('../model/Finances')
const Files = require('../model/Files')
const { listQuery, columns } = require('../utils/query')
const { fromJson, withJson } = require('../utils/json')
const { workFields, feeFields } = require('../utils/works')
const { required } = require('../utils/validate')
const { sendResponse, sendError } = require('../utils/response')

const allowed = {
    filter: columns('subscriber_works', ['result', 'name']),
    sort: columns('subscriber_works', ['id', 'date', 'date_end', 'name', 'result', 'created_at']),
    search: columns('subscriber_works', ['name'])
}

module.exports.getList = async function(req, res) {
    const subscriberId = req.query.subscriber_id
    if (!subscriberId) {
        return sendError(res, 'No subscriber_id sent')
    }
    const q = listQuery(req.query, allowed)
    const where = ['subscriber_works.subscriber_id = ?', ...q.where].join(' AND ')
    const names = Users.namesMap()

    const works = db.prepare(`SELECT * FROM subscriber_works WHERE ${where}${q.order}${q.limit}`)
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

    sendResponse(res, works, 'Subscriber works returned successfully', count)
}

module.exports.getWork = async function(req, res) {
    const work = SubscriberWorks.find(req.params.id)
    if (!work) {
        return sendError(res, 'Subscriber work not found.', null, 404)
    }
    const latest = Finances.latest('subscriberworks', work.id)
    work.worker = fromJson(work.worker)
    work.what_done = fromJson(work.what_done)
    work.workers_names = Users.namesOf(work.worker)
    work.fee = latest ? latest.price : null
    work.status = latest ? latest.status : null

    sendResponse(res, work, 'Subscriber work returned successfully')
}

module.exports.addWork = async function(req, res) {
    const input = req.body
    const errors = required(input, ['date', 'subscriber_id'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }

    const work = db.transaction(() => {
        const created = SubscriberWorks.create({ ...input, ...workFields(input) })
        if (input.fee !== undefined) {
            Finances.createInitial('subscriberworks', created.id, input.date, input.fee, input.payment)
        }
        return created
    })()

    sendResponse(res, withJson(work, ['worker', 'what_done']), 'Subscriber work created successfully')
}

module.exports.updateWork = async function(req, res) {
    const input = req.body
    const work = SubscriberWorks.find(req.params.id)
    if (!work) {
        return sendError(res, 'Subscriber work not found.', null, 404)
    }
    const errors = required(input, ['date', 'subscriber_id'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }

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
    sendResponse(res, withJson(updated, ['worker', 'what_done']), 'Subscriber work updated successfully.')
}

module.exports.deleteWork = async function(req, res) {
    const work = SubscriberWorks.find(req.params.id)
    if (!work) {
        return sendError(res, 'Subscriber work not found.', null, 404)
    }
    db.transaction(() => {
        Finances.deleteForParent('subscriberworks', work.id)
        Files.removeForWork('subscriber_works', work.id)
        SubscriberWorks.remove(work.id)
    })()
    res.json({ success: true, message: 'Subscriber work deleted successfully.' })
}
