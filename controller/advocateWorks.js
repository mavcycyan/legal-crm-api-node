const advocateWorksService = require('../service/advocateWorks')
const { sendResponse } = require('../utils/response')

module.exports.getList = async function(req, res) {
    const { items, count } = advocateWorksService.getList(req.query)
    sendResponse(res, items, 'Advocate works returned successfully', count)
}

module.exports.getWork = async function(req, res) {
    const work = advocateWorksService.getWork(req.params.id)
    sendResponse(res, work, 'Advocate work returned successfully')
}

module.exports.addWork = async function(req, res) {
    const work = advocateWorksService.addWork(req.body)
    sendResponse(res, work, 'Advocate work created successfully')
}

module.exports.updateWork = async function(req, res) {
    const work = advocateWorksService.updateWork(req.params.id, req.body)
    sendResponse(res, work, 'Advocate work updated successfully.')
}

module.exports.deleteWork = async function(req, res) {
    advocateWorksService.deleteWork(req.params.id)
    res.json({ success: true, message: 'Advocate work deleted successfully.' })
}
