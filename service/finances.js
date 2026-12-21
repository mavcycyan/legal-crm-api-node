const Finances = require('../model/Finances')
const { ValidationError, NotFoundError } = require('../utils/errors')

// type is one of clientworks, subscribers, subscriberworks, advocatecases

function getList(type, parentId) {
    return Finances.listByParent(type, parentId || null)
}

function getPrice(type, id) {
    const price = Finances.find(type, id)
    if (!price) {
        throw new NotFoundError('Price not found.')
    }
    return price
}

function bulkUpdate(type, input) {
    const { parent_id: parentId, prices } = input
    if (!parentId || !Array.isArray(prices)) {
        throw new ValidationError({ prices: ['parent_id and prices are required.'] })
    }
    return Finances.bulkUpdate(type, parentId, prices)
}

module.exports = { getList, getPrice, bulkUpdate }
