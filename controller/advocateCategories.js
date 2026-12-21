const categoriesService = require('../service/advocateCategories')
const { sendResponse } = require('../utils/response')

module.exports.getList = async function(req, res) {
    sendResponse(res, categoriesService.getList(req.query), 'Advocate categories returned successfully')
}

module.exports.getBySlug = async function(req, res) {
    const category = categoriesService.getBySlug(req.query.slug)
    sendResponse(res, category, `Advocate category "${category.name}" returned successfully`)
}

module.exports.getCategory = async function(req, res) {
    const category = categoriesService.getCategory(req.params.id)
    sendResponse(res, category, `Advocate category "${category.name}" returned successfully`)
}

module.exports.addCategory = async function(req, res) {
    const category = categoriesService.addCategory(req.body)
    sendResponse(res, category, 'Advocate category created successfully')
}

module.exports.updateCategory = async function(req, res) {
    const category = categoriesService.updateCategory(req.params.id, req.body)
    sendResponse(res, category, `Advocate category "${category.name}" updated successfully.`)
}

module.exports.deleteCategory = async function(req, res) {
    categoriesService.deleteCategory(req.params.id)
    res.json({ success: true, message: 'Advocate category deleted successfully.' })
}
