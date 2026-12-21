const db = require('../db/connection')
const Clients = require('../model/Clients')
const ClientWorks = require('../model/ClientWorks')
const Finances = require('../model/Finances')
const Files = require('../model/Files')
const { listQuery, columns } = require('../utils/query')
const { withJson } = require('../utils/json')
const { requireFields } = require('../utils/validate')
const { NotFoundError } = require('../utils/errors')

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

function findOrFail(id) {
    const client = Clients.find(id)
    if (!client) {
        throw new NotFoundError('Client not found.')
    }
    return client
}

function list(query, inactive) {
    const q = listQuery(query, allowed)
    const withPending = query.with_pending !== undefined

    const where = ['clients.inactive = ?', ...q.where]
    const params = [inactive, ...q.params]
    // the total ignores the "pending only" filter, like the original API
    const count = db.prepare(`SELECT COUNT(*) AS c FROM clients WHERE ${where.join(' AND ')}`).get(...params).c

    if (withPending && query.filtcust_pending === 'pending' && !inactive) {
        where.push(`${PENDING_WORKS} > 0`)
    }

    const items = db.prepare(`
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

    return { items, count }
}

function getList(query) {
    return list(query, 0)
}

function getArchive(query) {
    return list(query, 1)
}

function getClient(id) {
    const client = findOrFail(id)
    client.client_works = db.prepare('SELECT * FROM client_works WHERE client_id = ? ORDER BY id').all(client.id)
        .map(work => withJson(work, ['what_done', 'worker']))
    return client
}

function addClient(input) {
    requireFields(input, ['full_name'])
    return Clients.create(input)
}

function updateClient(id, input) {
    const client = findOrFail(id)
    requireFields(input, ['full_name'])

    return Clients.update(client.id, {
        full_name: input.full_name,
        where_knows: input.where_knows ?? null,
        birthday: input.birthday ?? null,
        address: input.address ?? null,
        phone: input.phone ?? null,
        worker: input.worker ?? null,
        review: input.review ?? null
    })
}

function setActivity(id, input) {
    const client = findOrFail(id)
    requireFields(input, ['inactive'])
    return Clients.update(client.id, { inactive: Number(input.inactive) })
}

// Deletes the client with all works, their files and fees, returns the deleted client
function deleteClient(id) {
    const client = findOrFail(id)

    db.transaction(() => {
        db.prepare('SELECT id FROM client_works WHERE client_id = ?').all(client.id).forEach(work => {
            Finances.deleteForParent('clientworks', work.id)
            Files.removeForWork('client_works', work.id)
            ClientWorks.remove(work.id)
        })
        Clients.remove(client.id)
    })()

    return client
}

module.exports = { getList, getArchive, getClient, addClient, updateClient, setActivity, deleteClient }
