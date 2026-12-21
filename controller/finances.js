const financesService = require('../service/finances')
const { sendResponse } = require('../utils/response')

// /fin/:type/prices — type is one of clientworks, subscribers, subscriberworks, advocatecases

module.exports.getList = async function(req, res) {
    const prices = financesService.getList(req.params.type, req.query.parent_id)
    sendResponse(res, prices, 'Prices and payments returned successfully')
}

module.exports.getPrice = async function(req, res) {
    const price = financesService.getPrice(req.params.type, req.params.id)
    sendResponse(res, price, 'Price returned successfully')
}

module.exports.bulkUpdate = async function(req, res) {
    const prices = financesService.bulkUpdate(req.params.type, req.body)
    sendResponse(res, prices, 'Prices and payments updated successfully')
}
