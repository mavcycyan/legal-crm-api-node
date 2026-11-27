const db = require('../db/connection')
const AdvocateWorks = require('../model/AdvocateWorks')
const Users = require('../model/Users')
const Files = require('../model/Files')
const { listQuery, columns } = require('../utils/query')
const { fromJson, withJson } = require('../utils/json')
const { workFields } = require('../utils/works')
const { required } = require('../utils/validate')
const { sendResponse, sendError } = require('../utils/response')

const allowed = {
    filter: columns('advocate_works', ['result', 'name']),
    sort: columns('advocate_works', ['id', 'date', 'date_end', 'name', 'result', 'created_at'])
}

module.exports.getList = async function(req, res) {
    const q = listQuery(req.query, allowed)
    const where = [...q.where]
    const params = [...q.params]
    if (req.query.case_id) {
        where.unshift('advocate_works.advocate_case_id = ?')
        params.unshift(req.query.case_id)
    }
    const whereSql = where.length ? ` WHERE ${where.join(' AND ')}` : ''
    const names = Users.namesMap()

    const works = db.prepare(`SELECT * FROM advocate_works${whereSql}${q.order}${q.limit}`).all(...params).map(work => {
        const worker = fromJson(work.worker)
        return {
            id: work.id,
            date: work.date,
            date_end: work.date_end,
            name: work.name,
            result: work.result,
            worker,
            workers_names: Users.namesOf(worker, names),
            advocate_case_id: work.advocate_case_id
        }
    })
    const count = db.prepare(`SELECT COUNT(*) AS c FROM advocate_works${whereSql}`).get(...params).c

    sendResponse(res, works, 'Advocate works returned successfully', count)
}

module.exports.getWork = async function(req, res) {
    const work = AdvocateWorks.find(req.params.id)
    if (!work) {
        return sendError(res, 'Advocate work not found.', null, 404)
    }
    work.worker = fromJson(work.worker)
    work.what_done = fromJson(work.what_done)
    work.workers_names = Users.namesOf(work.worker)
    sendResponse(res, work, 'Advocate work returned successfully')
}

module.exports.addWork = async function(req, res) {
    const input = req.body
    const errors = required(input, ['date', 'advocate_case_id'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }
    const work = AdvocateWorks.create({ ...input, ...workFields(input) })
    sendResponse(res, withJson(work, ['worker', 'what_done']), 'Advocate work created successfully')
}

module.exports.updateWork = async function(req, res) {
    const input = req.body
    const work = AdvocateWorks.find(req.params.id)
    if (!work) {
        return sendError(res, 'Advocate work not found.', null, 404)
    }
    const errors = required(input, ['date', 'advocate_case_id'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }
    const updated = AdvocateWorks.update(work.id, {
        date: input.date,
        date_end: input.date_end ?? null,
        name: input.name ?? null,
        result: input.result ?? null,
        advocate_case_id: input.advocate_case_id,
        what_done: null,
        worker: null,
        ...workFields(input)
    })
    sendResponse(res, withJson(updated, ['worker', 'what_done']), 'Advocate work updated successfully.')
}

module.exports.deleteWork = async function(req, res) {
    const work = AdvocateWorks.find(req.params.id)
    if (!work) {
        return sendError(res, 'Advocate work not found.', null, 404)
    }
    db.transaction(() => {
        Files.removeForWork('advocates_works', work.id)
        AdvocateWorks.remove(work.id)
    })()
    res.json({ success: true, message: 'Advocate work deleted successfully.' })
}
