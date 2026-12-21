const subscriberWorksService = require('../service/subscriberWorks')
const { sendResponse } = require('../utils/response')

module.exports.getList = async function(req, res) {
    const { items, count } = subscriberWorksService.getList(req.query)
    sendResponse(res, items, 'Subscriber works returned successfully', count)
}

module.exports.getWork = async function(req, res) {
    const work = subscriberWorksService.getWork(req.params.id)
    sendResponse(res, work, 'Subscriber work returned successfully')
}

module.exports.addWork = async function(req, res) {
    const work = subscriberWorksService.addWork(req.body)
    sendResponse(res, work, 'Subscriber work created successfully')
}

module.exports.updateWork = async function(req, res) {
    const work = subscriberWorksService.updateWork(req.params.id, req.body)
    sendResponse(res, work, 'Subscriber work updated successfully.')
}

module.exports.deleteWork = async function(req, res) {
    subscriberWorksService.deleteWork(req.params.id)
    res.json({ success: true, message: 'Subscriber work deleted successfully.' })
}
