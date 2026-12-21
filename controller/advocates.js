const advocatesService = require('../service/advocates')
const { sendResponse } = require('../utils/response')

module.exports.getList = async function(req, res) {
    const { items, count } = advocatesService.getList(req.query)
    sendResponse(res, items, 'Advocates returned successfully', count)
}

module.exports.getAdvocate = async function(req, res) {
    const advocate = advocatesService.getAdvocate(req.params.id)
    sendResponse(res, advocate, `Advocate "${advocate.name}" returned successfully`)
}
