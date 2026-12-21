const subscribersService = require('../service/subscribers')
const { sendResponse } = require('../utils/response')

module.exports.getList = async function(req, res) {
    const { items, count } = subscribersService.getList(req.query)
    sendResponse(res, items, 'Subscribers returned successfully', count)
}

module.exports.getArchive = async function(req, res) {
    const { items, count } = subscribersService.getArchive(req.query)
    sendResponse(res, items, 'Subscribers returned successfully', count)
}

module.exports.getSubscriber = async function(req, res) {
    const subscriber = subscribersService.getSubscriber(req.params.id)
    sendResponse(res, subscriber, `Subscriber "${subscriber.name}" returned successfully`)
}

module.exports.addSubscriber = async function(req, res) {
    const subscriber = subscribersService.addSubscriber(req.body)
    sendResponse(res, subscriber, 'Subscriber created successfully')
}

module.exports.updateSubscriber = async function(req, res) {
    const subscriber = subscribersService.updateSubscriber(req.params.id, req.body)
    sendResponse(res, subscriber, `Subscriber "${subscriber.name}" updated successfully.`)
}

module.exports.updateStopReason = async function(req, res) {
    const subscriber = subscribersService.updateStopReason(req.params.id, req.body)
    sendResponse(res, subscriber, `Subscriber "${subscriber.name}" stop reason updated successfully.`)
}

module.exports.setActivity = async function(req, res) {
    const subscriber = subscribersService.setActivity(req.params.id, req.body)
    sendResponse(res, subscriber, `Subscriber "${subscriber.name}" inactive status changed to "${req.body.inactive}" successfully.`)
}

module.exports.deleteSubscriber = async function(req, res) {
    const subscriber = subscribersService.deleteSubscriber(req.params.id)
    res.json({ success: true, message: `Subscriber "${subscriber.name}" deleted successfully.` })
}
