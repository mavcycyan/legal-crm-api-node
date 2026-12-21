const db = require('../db/connection')
const AdvocateWorks = require('../model/AdvocateWorks')
const Users = require('../model/Users')
const Files = require('../model/Files')
const { listQuery, columns } = require('../utils/query')
const { fromJson, withJson } = require('../utils/json')
const { workFields } = require('../utils/works')
const { requireFields } = require('../utils/validate')
const { NotFoundError } = require('../utils/errors')

const allowed = {
    filter: columns('advocate_works', ['result', 'name']),
    sort: columns('advocate_works', ['id', 'date', 'date_end', 'name', 'result', 'created_at'])
}

function findOrFail(id) {
    const work = AdvocateWorks.find(id)
    if (!work) {
        throw new NotFoundError('Advocate work not found.')
    }
    return work
}

function getList(query) {
    const q = listQuery(query, allowed)
    const where = [...q.where]
    const params = [...q.params]
    if (query.case_id) {
        where.unshift('advocate_works.advocate_case_id = ?')
        params.unshift(query.case_id)
    }
    const whereSql = where.length ? ` WHERE ${where.join(' AND ')}` : ''
    const names = Users.namesMap()

    const items = db.prepare(`SELECT * FROM advocate_works${whereSql}${q.order}${q.limit}`).all(...params).map(work => {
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

    return { items, count }
}

function getWork(id) {
    const work = findOrFail(id)
    work.worker = fromJson(work.worker)
    work.what_done = fromJson(work.what_done)
    work.workers_names = Users.namesOf(work.worker)
    return work
}

function addWork(input) {
    requireFields(input, ['date', 'advocate_case_id'])
    const work = AdvocateWorks.create({ ...input, ...workFields(input) })
    return withJson(work, ['worker', 'what_done'])
}

function updateWork(id, input) {
    const work = findOrFail(id)
    requireFields(input, ['date', 'advocate_case_id'])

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
    return withJson(updated, ['worker', 'what_done'])
}

function deleteWork(id) {
    const work = findOrFail(id)
    db.transaction(() => {
        Files.removeForWork('advocates_works', work.id)
        AdvocateWorks.remove(work.id)
    })()
}

module.exports = { getList, getWork, addWork, updateWork, deleteWork }
