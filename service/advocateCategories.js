const db = require('../db/connection')
const AdvocateCategories = require('../model/AdvocateCategories')
const { withJson } = require('../utils/json')
const { requireFields } = require('../utils/validate')
const { ValidationError, NotFoundError } = require('../utils/errors')

function findOrFail(id) {
    const category = AdvocateCategories.find(id)
    if (!category) {
        throw new NotFoundError('Advocate category not found.')
    }
    return category
}

// Returns undefined when there is no such category: callers answer differently
function findBySlug(slug) {
    return db.prepare('SELECT * FROM advocate_categories WHERE slug = ?').get(slug)
}

function hasChildren(id) {
    return Boolean(db.prepare('SELECT 1 FROM advocate_categories WHERE parent_id = ? LIMIT 1').get(id))
}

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

// Top-level categories, or subcategories of `parentId`
function getList(query, parentId = null) {
    if (query.type === 'formlist') {
        return formList()
    }
    if (parentId === null) {
        return db.prepare('SELECT * FROM advocate_categories WHERE parent_id IS NULL ORDER BY id').all()
    }
    return db.prepare('SELECT * FROM advocate_categories WHERE parent_id = ? ORDER BY id').all(parentId)
}

function getBySlug(slug) {
    if (!slug) {
        throw new ValidationError(['Field \'slug\' not sent or is empty.'])
    }
    const category = findBySlug(slug)
    if (!category) {
        throw new NotFoundError('Advocate category not found.')
    }
    return category
}

function getCategory(id) {
    const category = findOrFail(id)
    category.advocate_cases = db.prepare('SELECT * FROM advocate_cases WHERE advocate_category_id = ? ORDER BY id').all(category.id)
        .map(item => withJson(item, ['advocates', 'clients']))
    return category
}

function addCategory(input) {
    requireFields(input, ['slug'])
    return AdvocateCategories.create(input)
}

function updateCategory(id, input) {
    const category = findOrFail(id)
    requireFields(input, ['slug'])
    return AdvocateCategories.update(category.id, { name: input.name ?? null, slug: input.slug })
}

function deleteCategory(id) {
    const category = findOrFail(id)
    AdvocateCategories.remove(category.id)
}

module.exports = {
    findBySlug, hasChildren, getList, getBySlug, getCategory, addCategory, updateCategory, deleteCategory
}
