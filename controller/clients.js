const db = require('../db/connection')
const Clients = require('../model/Clients')
const ClientWorks = require('../model/ClientWorks')
const Finances = require('../model/Finances')
const { listQuery, columns } = require('../utils/query')
const { fromJson } = require('../utils/json')
const { required } = require('../utils/validate')
const { sendResponse, sendError } = require('../utils/response')

const PENDING_WORKS = "(SELECT COUNT(*) FROM client_works w WHERE w.client_id = clients.id AND w.result = 'pending')"
// visit date and purpose of the client's first work
const FIRST_WORK = field => `(SELECT w.${field} FROM client_works w WHERE w.client_id = clients.id ORDER BY w.visit_date ASC LIMIT 1)`

const allowed = {
    sort: {
        ...columns('clients', ['id', 'full_name', 'phone', 'address', 'worker', 'created_at']),
        visit_date: FIRST_WORK('visit_date'),
        visit_purpose: FIRST_WORK('visit_purpose'),
        pending_works: PENDING_WORKS
    },
    search: columns('clients', ['full_name', 'phone', 'address'])
}

function list(req, res, inactive) {
    const input = req.query
    const q = listQuery(input, allowed)
    const withPending = input.with_pending !== undefined

    const where = ['clients.inactive = ?', ...q.where]
    const params = [inactive, ...q.params]
    if (withPending && input.filtcust_pending === 'pending' && !inactive) {
        where.push(`${PENDING_WORKS} > 0`)
    }

    const clients = db.prepare(`
        SELECT clients.*,
               ${FIRST_WORK('visit_date')} AS first_visit_date,
               ${FIRST_WORK('visit_purpose')} AS first_visit_purpose,
               ${withPending ? PENDING_WORKS : 'NULL'} AS pending_works
        FROM clients
        WHERE ${where.join(' AND ')}${q.order}${q.limit}
    `).all(...params).map(client => ({
        id: client.id,
        full_name: client.full_name,
        phone: client.phone,
        address: client.address,
        visit_date: client.first_visit_date,
        visit_purpose: client.first_visit_purpose,
        pending_works: client.pending_works,
        worker: client.worker
    }))

    // the total ignores the "pending only" filter, like the original API
    const count = db.prepare(`SELECT COUNT(*) AS c FROM clients WHERE ${['clients.inactive = ?', ...q.where].join(' AND ')}`)
        .get(inactive, ...q.params).c

    sendResponse(res, clients, 'Clients returned successfully', count)
}

module.exports.getList = async function(req, res) {
    list(req, res, 0)
}

module.exports.getArchive = async function(req, res) {
    list(req, res, 1)
}

module.exports.getClient = async function(req, res) {
    const client = Clients.find(req.params.id)
    if (!client) {
        return sendError(res, 'Client not found.', null, 404)
    }

    client.client_works = db.prepare('SELECT * FROM client_works WHERE client_id = ? ORDER BY id').all(client.id)
        .map(work => ({ ...work, what_done: fromJson(work.what_done), worker: fromJson(work.worker) }))

    sendResponse(res, client, `Client "${client.full_name}" returned successfully`)
}

module.exports.addClient = async function(req, res) {
    const errors = required(req.body, ['full_name'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }
    const client = Clients.create(req.body)
    sendResponse(res, client, 'Client created successfully')
}

module.exports.updateClient = async function(req, res) {
    const input = req.body
    const client = Clients.find(req.params.id)
    if (!client) {
        return sendError(res, 'Client not found.', null, 404)
    }
    const errors = required(input, ['full_name'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }

    const updated = Clients.update(client.id, {
        full_name: input.full_name,
        where_knows: input.where_knows ?? null,
        birthday: input.birthday ?? null,
        address: input.address ?? null,
        phone: input.phone ?? null,
        worker: input.worker ?? null,
        review: input.review ?? null
    })
    sendResponse(res, updated, `Client "${updated.full_name}" updated successfully.`)
}

module.exports.setActivity = async function(req, res) {
    const client = Clients.find(req.params.id)
    if (!client) {
        return sendError(res, 'Client not found.', null, 404)
    }
    const errors = required(req.body, ['inactive'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }
    const updated = Clients.update(client.id, { inactive: Number(req.body.inactive) })
    sendResponse(res, updated, `Client "${updated.full_name}" inactive status changed to "${req.body.inactive}" successfully.`)
}

module.exports.deleteClient = async function(req, res) {
    const client = Clients.find(req.params.id)
    if (!client) {
        return sendError(res, 'Client not found.', null, 404)
    }

    db.transaction(() => {
        db.prepare('SELECT id FROM client_works WHERE client_id = ?').all(client.id).forEach(work => {
            Finances.deleteForParent('clientworks', work.id)
            ClientWorks.remove(work.id)
        })
        Clients.remove(client.id)
    })()

    res.json({ success: true, message: `Client "${client.full_name}" deleted successfully.` })
}
