const db = require('../db/connection')
const ClientWorks = require('../model/ClientWorks')
const Users = require('../model/Users')
const Finances = require('../model/Finances')
const Files = require('../model/Files')
const { listQuery, columns } = require('../utils/query')
const { fromJson, withJson } = require('../utils/json')
const { workFields, feeFields } = require('../utils/works')
const { requireFields } = require('../utils/validate')
const { ServiceError, NotFoundError } = require('../utils/errors')

const allowed = {
    filter: columns('client_works', ['result', 'client_id', 'visit_purpose']),
    sort: {
        ...columns('client_works', ['id', 'visit_date', 'visit_date_end', 'visit_purpose', 'result', 'created_at']),
        ...columns('clients', ['full_name', 'phone', 'where_knows'])
    }
}

function findOrFail(id) {
    const work = ClientWorks.find(id)
    if (!work) {
        throw new NotFoundError('Client work not found.')
    }
    return work
}

function listItem(work, names) {
    const worker = fromJson(work.worker)
    return {
        id: work.id,
        visit_date: work.visit_date,
        visit_date_end: work.visit_date_end,
        visit_purpose: work.visit_purpose,
        result: work.result,
        worker,
        workers_names: Users.namesOf(worker, names),
        ...feeFields(Finances.latest('clientworks', work.id)),
        client_id: work.client_id
    }
}

// All works of all clients (lawyer's "works" page)
function getList(query) {
    const q = listQuery(query, allowed)
    const where = q.where.length ? ` WHERE ${q.where.join(' AND ')}` : ''
    const names = Users.namesMap()

    const items = db.prepare(`
        SELECT client_works.*, clients.full_name, clients.phone, clients.where_knows
        FROM client_works JOIN clients ON clients.id = client_works.client_id
        ${where}${q.order}${q.limit}
    `).all(...q.params).map(work => {
        const item = listItem(work, names)
        return {
            id: item.id,
            visit_date: item.visit_date,
            visit_purpose: item.visit_purpose,
            where_knows: work.where_knows,
            full_name: work.full_name,
            phone: work.phone,
            result: item.result,
            workers_names: item.workers_names,
            fee: item.fee,
            fee_status: item.fee_status,
            fee_currency: item.fee_currency,
            client_id: item.client_id
        }
    })
    const count = db.prepare(`SELECT COUNT(*) AS c FROM client_works${where}`).get(...q.params).c

    return { items, count }
}

// Works of one client (client card)
function getByClient(query) {
    const clientId = query.client_id
    if (!clientId) {
        throw new ServiceError('No client_id sent')
    }
    const q = listQuery(query, allowed)
    const where = ['client_works.client_id = ?', ...q.where].join(' AND ')
    const names = Users.namesMap()

    const items = db.prepare(`SELECT * FROM client_works WHERE ${where}${q.order}${q.limit}`)
        .all(clientId, ...q.params).map(work => listItem(work, names))
    const count = db.prepare(`SELECT COUNT(*) AS c FROM client_works WHERE ${where}`).get(clientId, ...q.params).c

    return { items, count }
}

function getWork(id) {
    const work = findOrFail(id)
    const latest = Finances.latest('clientworks', work.id)
    work.worker = fromJson(work.worker)
    work.what_done = fromJson(work.what_done)
    work.workers_names = Users.namesOf(work.worker)
    work.fee = latest ? latest.price : null
    work.status = latest ? latest.status : null
    return work
}

function addWork(input) {
    requireFields(input, ['visit_date', 'visit_purpose', 'client_id'])

    const work = db.transaction(() => {
        const created = ClientWorks.create({ ...input, ...workFields(input) })
        if (input.fee !== undefined) {
            Finances.createInitial('clientworks', created.id, input.visit_date, input.fee, input.payment)
        }
        return created
    })()

    return withJson(work, ['worker', 'what_done'])
}

function updateWork(id, input) {
    const work = findOrFail(id)
    requireFields(input, ['visit_date', 'visit_purpose', 'client_id'])

    const updated = ClientWorks.update(work.id, {
        visit_date: input.visit_date,
        visit_date_end: input.visit_date_end ?? null,
        visit_purpose: input.visit_purpose,
        result: input.result ?? null,
        client_id: input.client_id,
        what_done: null,
        worker: null,
        ...workFields(input)
    })
    return withJson(updated, ['worker', 'what_done'])
}

function deleteWork(id) {
    const work = findOrFail(id)
    db.transaction(() => {
        Finances.deleteForParent('clientworks', work.id)
        Files.removeForWork('client_works', work.id)
        ClientWorks.remove(work.id)
    })()
}

module.exports = { getList, getByClient, getWork, addWork, updateWork, deleteWork }
