const casesService = require('../service/advocateCases')
const { sendResponse } = require('../utils/response')

// The list can return subcategories instead of cases, response_extras tells the frontend which one it got
module.exports.getList = async function(req, res) {
    const { subcategories, items, count } = casesService.getList(req.query)
    if (subcategories) {
        return sendResponse(res, subcategories, 'Advocate categories returned successfully', null, { response: 'subcategories' })
    }
    sendResponse(res, items, 'Advocate cases returned successfully', count, { response: 'cases' })
}

module.exports.getArchive = async function(req, res) {
    const { items, count } = casesService.getArchive(req.query)
    sendResponse(res, items, 'Advocate cases returned successfully', count, { response: 'cases' })
}

module.exports.getCase = async function(req, res) {
    const item = casesService.getCase(req.params.id)
    sendResponse(res, item, `Advocate case "${item.plot}" returned successfully`)
}

module.exports.getClientCase = async function(req, res) {
    const data = casesService.getClientCase(req.params.id)
    sendResponse(res, data, `Advocate case "${data.case.plot}" returned successfully`)
}

module.exports.addCase = async function(req, res) {
    const item = casesService.addCase(req.body)
    sendResponse(res, item, 'Advocate case created successfully')
}

module.exports.updateCase = async function(req, res) {
    const item = casesService.updateCase(req.params.id, req.body)
    sendResponse(res, item, `Advocate case "${item.visit_date}" updated successfully.`)
}

module.exports.setActivity = async function(req, res) {
    const item = casesService.setActivity(req.params.id, req.body)
    sendResponse(res, item, `Advocate case "${item.plot}" inactive status changed to "${req.body.inactive}" successfully.`)
}

module.exports.deleteCase = async function(req, res) {
    casesService.deleteCase(req.params.id)
    res.json({ success: true, message: 'Case deleted successfully.' })
}
