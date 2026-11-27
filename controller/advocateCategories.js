const db = require('../db/connection')
const AdvocateCategories = require('../model/AdvocateCategories')
const { fromJson } = require('../utils/json')
const { required } = require('../utils/validate')
const { sendResponse, sendError } = require('../utils/response')

// Flat list for selects: subcategories as "Parent (Child)", plus top-level categories without children
function formList() {
    const all = db.prepare('SELECT * FROM advocate_categories ORDER BY id').all()
    const parents = all.filter(c => c.parent_id === null)
    const children = all.filter(c => c.parent_id !== null)
    const list = []

    const parentIdsWithChildren = [...new Set(children.map(c => c.parent_id))]
    parentIdsWithChildren.forEach(parentId => {
        const parent = parents.find(p => p.id === parentId)
        if (parent) {
            children.filter(c => c.parent_id === parentId)
                .forEach(child => list.push({ id: child.id, name: `${parent.name} (${child.name})` }))
        }
    })
    parents.filter(p => !parentIdsWithChildren.includes(p.id))
        .forEach(p => list.push({ id: p.id, name: p.name }))

    return list
}

function listCategories(req, res, parentId = null) {
    let categories
    if (req.query.type === 'formlist') {
        categories = formList()
    } else if (parentId === null) {
        categories = db.prepare('SELECT * FROM advocate_categories WHERE parent_id IS NULL ORDER BY id').all()
    } else {
        categories = db.prepare('SELECT * FROM advocate_categories WHERE parent_id = ? ORDER BY id').all(parentId)
    }
    const extras = parentId !== null ? { response: 'subcategories' } : null
    sendResponse(res, categories, 'Advocate categories returned successfully', null, extras)
}

module.exports.listCategories = listCategories

module.exports.getList = async function(req, res) {
    listCategories(req, res)
}

module.exports.getBySlug = async function(req, res) {
    if (!req.query.slug) {
        return sendError(res, 'Validation Error.', ['Field \'slug\' not sent or is empty.'])
    }
    const category = db.prepare('SELECT * FROM advocate_categories WHERE slug = ?').get(req.query.slug)
    if (!category) {
        return sendError(res, 'Advocate category not found.', null, 404)
    }
    sendResponse(res, category, `Advocate category "${category.name}" returned successfully`)
}

module.exports.getCategory = async function(req, res) {
    const category = AdvocateCategories.find(req.params.id)
    if (!category) {
        return sendError(res, 'Advocate category not found.', null, 404)
    }
    category.advocate_cases = db.prepare('SELECT * FROM advocate_cases WHERE advocate_category_id = ? ORDER BY id').all(category.id)
        .map(c => ({ ...c, advocates: fromJson(c.advocates), clients: fromJson(c.clients) }))
    sendResponse(res, category, `Advocate category "${category.name}" returned successfully`)
}

module.exports.addCategory = async function(req, res) {
    const errors = required(req.body, ['slug'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }
    const category = AdvocateCategories.create(req.body)
    sendResponse(res, category, 'Advocate category created successfully')
}

module.exports.updateCategory = async function(req, res) {
    const category = AdvocateCategories.find(req.params.id)
    if (!category) {
        return sendError(res, 'Advocate category not found.', null, 404)
    }
    const errors = required(req.body, ['slug'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }
    const updated = AdvocateCategories.update(category.id, { name: req.body.name ?? null, slug: req.body.slug })
    sendResponse(res, updated, `Advocate category "${updated.name}" updated successfully.`)
}

module.exports.deleteCategory = async function(req, res) {
    const category = AdvocateCategories.find(req.params.id)
    if (!category) {
        return sendError(res, 'Advocate category not found.', null, 404)
    }
    AdvocateCategories.remove(category.id)
    res.json({ success: true, message: 'Advocate category deleted successfully.' })
}
