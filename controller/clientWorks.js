const clientWorksService = require('../service/clientWorks')
const { sendResponse } = require('../utils/response')

module.exports.getList = async function(req, res) {
    const { items, count } = clientWorksService.getList(req.query)
    sendResponse(res, items, 'Client works returned successfully', count)
}

module.exports.getByClient = async function(req, res) {
    const { items, count } = clientWorksService.getByClient(req.query)
    sendResponse(res, items, 'Client works returned successfully', count)
}

module.exports.getWork = async function(req, res) {
    const work = clientWorksService.getWork(req.params.id)
    sendResponse(res, work, 'Client work returned successfully')
}

module.exports.addWork = async function(req, res) {
    const work = clientWorksService.addWork(req.body)
    sendResponse(res, work, 'Client work created successfully')
}

module.exports.updateWork = async function(req, res) {
    const work = clientWorksService.updateWork(req.params.id, req.body)
    sendResponse(res, work, 'Client work updated successfully.')
}

module.exports.deleteWork = async function(req, res) {
    clientWorksService.deleteWork(req.params.id)
    res.json({ success: true, message: 'Client work deleted successfully.' })
}
