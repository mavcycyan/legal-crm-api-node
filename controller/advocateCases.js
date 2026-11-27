const db = require('../db/connection')
const AdvocateCases = require('../model/AdvocateCases')
const AdvocateWorks = require('../model/AdvocateWorks')
const Users = require('../model/Users')
const Finances = require('../model/Finances')
const Files = require('../model/Files')
const categories = require('./advocateCategories')
const { listQuery, columns } = require('../utils/query')
const { fromJson, toJson, idsFrom, withJson } = require('../utils/json')
const { feeFields } = require('../utils/works')
const { required } = require('../utils/validate')
const { sendResponse, sendError } = require('../utils/response')

const allowed = {
    filter: columns('advocate_cases', ['result', 'advocate_id', 'advocate_category_id', 'proc_num']),
    sort: columns('advocate_cases', ['id', 'visit_date', 'visit_date_end', 'proc_num', 'plot', 'result', 'created_at']),
    search: columns('advocate_cases', ['plot', 'proc_num'])
}

function clientNamesMap() {
    const map = {}
    db.prepare('SELECT id, full_name FROM clients').all().forEach(c => { map[c.id] = c.full_name })
    return map
}

function advocateNamesMap() {
    const map = {}
    db.prepare('SELECT id, name FROM users WHERE role_id = 4').all().forEach(u => { map[u.id] = u.name })
    return map
}

function namesOf(ids, map) {
    return Array.isArray(ids) ? ids.map(id => map[id]).filter(Boolean).join(', ') : ''
}

function listItem(row, maps, withClients) {
    const advocates = fromJson(row.advocates)
    const clients = fromJson(row.clients)
    const item = {
        id: row.id,
        visit_date: row.visit_date,
        visit_date_end: row.visit_date_end,
        advocates_names: namesOf(advocates, maps.advocates)
    }
    if (withClients) {
        item.clients_names = namesOf(clients, maps.clients)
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

// Three modes, same as the original API:
// 1) advocate + category slug: subcategories if the category has children, otherwise this advocate's cases in it
// 2) advocate only: all cases of the advocate
// 3) nothing: all active cases
module.exports.getList = async function(req, res) {
    const input = req.query
    const maps = { advocates: advocateNamesMap(), clients: clientNamesMap() }
    let result
    let withClients = false

    if (input.advocate_id && input.advocate_category_slug) {
        const category = db.prepare('SELECT * FROM advocate_categories WHERE slug = ?').get(input.advocate_category_slug)
        if (!category) {
            return sendError(res, 'Wrong advocate category slug')
        }
        const hasChildren = db.prepare('SELECT 1 FROM advocate_categories WHERE parent_id = ? LIMIT 1').get(category.id)
        if (hasChildren) {
            return categories.listCategories(req, res, category.id)
        }
        result = selectCases(
            ['advocate_cases.inactive = 0', 'advocate_cases.advocate_id = ?', 'advocate_cases.advocate_category_id = ?'],
            [input.advocate_id, category.id], input
        )
        withClients = true
    } else if (input.advocate_id && input.advocate_category_slug === undefined) {
        result = selectCases(['advocate_cases.inactive = 0', 'advocate_cases.advocate_id = ?'], [input.advocate_id], input)
    } else {
        result = selectCases(['advocate_cases.inactive = 0'], [], input)
    }

    const cases = result.rows.map(row => listItem(row, maps, withClients))
    sendResponse(res, cases, 'Advocate cases returned successfully', result.count, { response: 'cases' })
}

module.exports.getArchive = async function(req, res) {
    const maps = { advocates: advocateNamesMap(), clients: clientNamesMap() }
    const result = selectCases(['advocate_cases.inactive = 1'], [], req.query)
    // the archive page shows client names too (the original API did not send them)
    const cases = result.rows.map(row => listItem(row, maps, true))
    sendResponse(res, cases, 'Advocate cases returned successfully', result.count, { response: 'cases' })
}

module.exports.getCase = async function(req, res) {
    const item = AdvocateCases.find(req.params.id)
    if (!item) {
        return sendError(res, 'Advocate case not found.', null, 404)
    }
    item.clients = fromJson(item.clients)
    item.advocates = fromJson(item.advocates)
    item.advocate_works = db.prepare('SELECT * FROM advocate_works WHERE advocate_case_id = ? ORDER BY id').all(item.id)
        .map(work => ({ ...work, what_done: fromJson(work.what_done), worker: fromJson(work.worker) }))

    const price = Finances.latest('advocatecases', item.id)
    item.fee = price ? price.price : null
    item.date_end = price ? price.date_end : null

    sendResponse(res, item, `Advocate case "${item.plot}" returned successfully`)
}

// Case with its clients (for the "clients of the case" modal)
module.exports.getClientCase = async function(req, res) {
    const item = AdvocateCases.find(req.params.id)
    if (!item) {
        return sendError(res, 'Advocate case not found.', null, 404)
    }
    const clientIds = (fromJson(item.clients) || []).map(Number)
    const clients = clientIds.length
        ? db.prepare(`SELECT * FROM clients WHERE id IN (${clientIds.map(() => '?').join(', ')})`).all(...clientIds)
        : []

    const price = Finances.latest('advocatecases', item.id)
    item.fee = price ? price.price : null
    item.clients = fromJson(item.clients)
    item.advocates = fromJson(item.advocates)
    item.advocates_names = Users.namesOf(item.advocates)

    sendResponse(res, { clients, case: item }, `Advocate case "${item.plot}" returned successfully`)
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

module.exports.addCase = async function(req, res) {
    const input = req.body
    const errors = required(input, ['visit_date'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }

    const item = db.transaction(() => {
        const created = AdvocateCases.create({ ...input, ...caseFields(input) })
        if (input.fee !== undefined) {
            Finances.createInitial('advocatecases', created.id, input.visit_date, input.fee, input.payment)
        }
        return created
    })()

    sendResponse(res, withJson(item, ['advocates', 'clients']), 'Advocate case created successfully')
}

module.exports.updateCase = async function(req, res) {
    const input = req.body
    const item = AdvocateCases.find(req.params.id)
    if (!item) {
        return sendError(res, 'Advocate case not found.', null, 404)
    }
    const errors = required(input, ['visit_date'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }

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
    sendResponse(res, withJson(updated, ['advocates', 'clients']), `Advocate case "${updated.visit_date}" updated successfully.`)
}

module.exports.setActivity = async function(req, res) {
    const item = AdvocateCases.find(req.params.id)
    if (!item) {
        return sendError(res, 'Advocate case not found.', null, 404)
    }
    const errors = required(req.body, ['inactive'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }
    const updated = AdvocateCases.update(item.id, { inactive: Number(req.body.inactive) })
    sendResponse(res, withJson(updated, ['advocates', 'clients']), `Advocate case "${updated.plot}" inactive status changed to "${req.body.inactive}" successfully.`)
}

module.exports.deleteCase = async function(req, res) {
    const item = AdvocateCases.find(req.params.id)
    if (!item) {
        return sendError(res, 'Advocate case not found.', null, 404)
    }
    db.transaction(() => {
        db.prepare('SELECT id FROM advocate_works WHERE advocate_case_id = ?').all(item.id).forEach(work => {
            Files.removeForWork('advocates_works', work.id)
            AdvocateWorks.remove(work.id)
        })
        Finances.deleteForParent('advocatecases', item.id)
        AdvocateCases.remove(item.id)
    })()
    res.json({ success: true, message: 'Case deleted successfully.' })
}
