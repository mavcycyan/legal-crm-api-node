const calculationsService = require('../service/calculations')
const { sendResponse } = require('../utils/response')

module.exports.getList = async function(req, res) {
    sendResponse(res, calculationsService.getList(req.query.date), 'Subscribers calculations returned successfully')
}

module.exports.getCalculation = async function(req, res) {
    const calc = calculationsService.getCalculation(req.params.id)
    sendResponse(res, calc, 'Subscriber calculation returned successfully')
}

module.exports.addCalculation = async function(req, res) {
    const calc = calculationsService.addCalculation(req.body)
    sendResponse(res, calc, 'Subscriber calculation created successfully')
}

module.exports.updateCalculation = async function(req, res) {
    const calc = calculationsService.updateCalculation(req.params.id, req.body)
    sendResponse(res, calc, 'Subscriber calculation updated successfully')
}
