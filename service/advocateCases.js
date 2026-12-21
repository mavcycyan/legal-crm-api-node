const db = require('../db/connection')
const AdvocateCases = require('../model/AdvocateCases')
const AdvocateWorks = require('../model/AdvocateWorks')
const Users = require('../model/Users')
const Finances = require('../model/Finances')
const Files = require('../model/Files')
const categoriesService = require('./advocateCategories')
const { listQuery, columns } = require('../utils/query')
const { fromJson, toJson, idsFrom, withJson } = require('../utils/json')
const { feeFields } = require('../utils/works')
const { requireFields } = require('../utils/validate')
const { ServiceError, NotFoundError } = require('../utils/errors')

const allowed = {
    filter: columns('advocate_cases', ['result', 'advocate_id', 'advocate_category_id', 'proc_num']),
    sort: columns('advocate_cases', ['id', 'visit_date', 'visit_date_end', 'proc_num', 'plot', 'result', 'created_at']),
    search: columns('advocate_cases', ['plot', 'proc_num'])
}

function findOrFail(id) {
    const item = AdvocateCases.find(id)
    if (!item) {
        throw new NotFoundError('Advocate case not found.')
    }
    return item
}

function clientNamesMap() {
    const map = {}
    db.prepare('SELECT id, full_name FROM clients').all().forEach(c => { map[c.id] = c.full_name })
    return map
}

function namesMaps() {
    return { advocates: Users.advocatesMap(), clients: clientNamesMap() }
}

function listItem(row, maps, withClients) {
    const advocates = fromJson(row.advocates)
    const clients = fromJson(row.clients)
    const item = {
        id: row.id,
        visit_date: row.visit_date,
        visit_date_end: row.visit_date_end,
        advocates_names: Users.namesOf(advocates, maps.advocates)
    }
    if (withClients) {
        item.clients_names = Users.namesOf(clients, maps.clients)
        item.clients = clients
    }
    return {
        ...item,
        proc_num: row.proc_num,
        plot: row.plot,
        result: row.result,
        ...feeFields(Finances.latest('advocatecases', row.id)),
        advocate_category_id: row.advocate_category_id,
        advocate_name: row.advocate_name ?? null,
        advocate_id: row.advocate_id,
        client_name: row.client_name ?? null
    }
}

function selectCases(baseWhere, baseParams, input) {
    const q = listQuery(input, allowed)
    const where = [...baseWhere, ...q.where].join(' AND ')
    const params = [...baseParams, ...q.params]

    const rows = db.prepare(`
        SELECT advocate_cases.*, users.name AS advocate_name, clients.full_name AS client_name
        FROM advocate_cases
        LEFT JOIN users ON users.id = advocate_cases.advocate_id
        LEFT JOIN clients ON clients.id = advocate_cases.client_id
        WHERE ${where}${q.order}${q.limit}
    `).all(...params)
    const count = db.prepare(`SELECT COUNT(*) AS c FROM advocate_cases WHERE ${where}`).get(...params).c

    return { rows, count }
}

function caseFields(input) {
    const fields = {}
    if (input.clients !== undefined) {
        fields.clients = (input.clients === '' || input.clients === null) ? null : toJson(idsFrom(input.clients))
    }
    if (input.advocates !== undefined) {
        fields.advocates = (input.advocates === '' || input.advocates === null) ? null : toJson(idsFrom(input.advocates))
    }
    return fields
}

// Three modes, same as the original API:
// 1) advocate + category slug: subcategories if the category has children, otherwise this advocate's cases in it
// 2) advocate only: all cases of the advocate
// 3) nothing: all active cases
// Returns { subcategories } or { items, count }
function getList(query) {
    let result
    let withClients = false

    if (query.advocate_id && query.advocate_category_slug) {
        const category = categoriesService.findBySlug(query.advocate_category_slug)
        if (!category) {
            throw new ServiceError('Wrong advocate category slug')
        }
        if (categoriesService.hasChildren(category.id)) {
            return { subcategories: categoriesService.getList(query, category.id) }
        }
        result = selectCases(
            ['advocate_cases.inactive = 0', 'advocate_cases.advocate_id = ?', 'advocate_cases.advocate_category_id = ?'],
            [query.advocate_id, category.id], query
        )
        withClients = true
    } else if (query.advocate_id && query.advocate_category_slug === undefined) {
        result = selectCases(['advocate_cases.inactive = 0', 'advocate_cases.advocate_id = ?'], [query.advocate_id], query)
    } else {
        result = selectCases(['advocate_cases.inactive = 0'], [], query)
    }

    const maps = namesMaps()
    return { items: result.rows.map(row => listItem(row, maps, withClients)), count: result.count }
}

function getArchive(query) {
    const maps = namesMaps()
    const { rows, count } = selectCases(['advocate_cases.inactive = 1'], [], query)
    // the archive page shows client names too (the original API did not send them)
    return { items: rows.map(row => listItem(row, maps, true)), count }
}

function getCase(id) {
    const item = findOrFail(id)
    item.clients = fromJson(item.clients)
    item.advocates = fromJson(item.advocates)
    item.advocate_works = db.prepare('SELECT * FROM advocate_works WHERE advocate_case_id = ? ORDER BY id').all(item.id)
        .map(work => withJson(work, ['what_done', 'worker']))

    const price = Finances.latest('advocatecases', item.id)
    item.fee = price ? price.price : null
    item.date_end = price ? price.date_end : null

    return item
}

// Case with its clients (for the "clients of the case" modal)
function getClientCase(id) {
    const item = findOrFail(id)
    const clientIds = (fromJson(item.clients) || []).map(Number)
    const clients = clientIds.length
        ? db.prepare(`SELECT * FROM clients WHERE id IN (${clientIds.map(() => '?').join(', ')})`).all(...clientIds)
        : []

    const price = Finances.latest('advocatecases', item.id)
    item.fee = price ? price.price : null
    item.clients = fromJson(item.clients)
    item.advocates = fromJson(item.advocates)
    item.advocates_names = Users.namesOf(item.advocates)

    return { clients, case: item }
}

function addCase(input) {
    requireFields(input, ['visit_date'])

    const item = db.transaction(() => {
        const created = AdvocateCases.create({ ...input, ...caseFields(input) })
        if (input.fee !== undefined) {
            Finances.createInitial('advocatecases', created.id, input.visit_date, input.fee, input.payment)
        }
        return created
    })()

    return withJson(item, ['advocates', 'clients'])
}

function updateCase(id, input) {
    const item = findOrFail(id)
    requireFields(input, ['visit_date'])

    const updated = AdvocateCases.update(item.id, {
        visit_date: input.visit_date,
        visit_date_end: input.visit_date_end ?? null,
        proc_num: input.proc_num ?? null,
        plot: input.plot ?? null,
        plot_big: input.plot_big ?? null,
        result: input.result ?? null,
        advocate_category_id: input.advocate_category_id ?? null,
        advocates: null,
        clients: null,
        // the single client_id field is legacy: clients are stored in `clients` now
        client_id: null,
        ...caseFields(input)
    })
    return withJson(updated, ['advocates', 'clients'])
}

function setActivity(id, input) {
    const item = findOrFail(id)
    requireFields(input, ['inactive'])
    const updated = AdvocateCases.update(item.id, { inactive: Number(input.inactive) })
    return withJson(updated, ['advocates', 'clients'])
}

// Deletes the case with its works, files and fees
function deleteCase(id) {
    const item = findOrFail(id)
    db.transaction(() => {
        db.prepare('SELECT id FROM advocate_works WHERE advocate_case_id = ?').all(item.id).forEach(work => {
            Files.removeForWork('advocates_works', work.id)
            AdvocateWorks.remove(work.id)
        })
        Finances.deleteForParent('advocatecases', item.id)
        AdvocateCases.remove(item.id)
    })()
}

module.exports = { getList, getArchive, getCase, getClientCase, addCase, updateCase, setActivity, deleteCase }
