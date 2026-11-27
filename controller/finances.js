const Finances = require('../model/Finances')
const { sendResponse, sendError } = require('../utils/response')

// /fin/:type/prices — type is one of clientworks, subscribers, subscriberworks, advocatecases

module.exports.getList = async function(req, res) {
    const prices = Finances.listByParent(req.params.type, req.query.parent_id || null)
    sendResponse(res, prices, 'Prices and payments returned successfully')
}

module.exports.getPrice = async function(req, res) {
    const price = Finances.find(req.params.type, req.params.id)
    if (!price) {
        return sendError(res, 'Price not found.', null, 404)
    }
    sendResponse(res, price, 'Price returned successfully')
}

module.exports.bulkUpdate = async function(req, res) {
    const { parent_id: parentId, prices } = req.body
    if (!parentId || !Array.isArray(prices)) {
        return sendError(res, 'Validation Error.', { prices: ['parent_id and prices are required.'] })
    }
    const result = Finances.bulkUpdate(req.params.type, parentId, prices)
    sendResponse(res, result, 'Prices and payments updated successfully')
}
