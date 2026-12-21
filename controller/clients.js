const clientsService = require('../service/clients')
const { sendResponse } = require('../utils/response')

module.exports.getList = async function(req, res) {
    const { items, count } = clientsService.getList(req.query)
    sendResponse(res, items, 'Clients returned successfully', count)
}

module.exports.getArchive = async function(req, res) {
    const { items, count } = clientsService.getArchive(req.query)
    sendResponse(res, items, 'Clients returned successfully', count)
}

module.exports.getClient = async function(req, res) {
    const client = clientsService.getClient(req.params.id)
    sendResponse(res, client, `Client "${client.full_name}" returned successfully`)
}

module.exports.addClient = async function(req, res) {
    const client = clientsService.addClient(req.body)
    sendResponse(res, client, 'Client created successfully')
}

module.exports.updateClient = async function(req, res) {
    const client = clientsService.updateClient(req.params.id, req.body)
    sendResponse(res, client, `Client "${client.full_name}" updated successfully.`)
}

module.exports.setActivity = async function(req, res) {
    const client = clientsService.setActivity(req.params.id, req.body)
    sendResponse(res, client, `Client "${client.full_name}" inactive status changed to "${req.body.inactive}" successfully.`)
}

module.exports.deleteClient = async function(req, res) {
    const client = clientsService.deleteClient(req.params.id)
    res.json({ success: true, message: `Client "${client.full_name}" deleted successfully.` })
}
