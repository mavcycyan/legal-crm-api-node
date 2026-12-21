const express = require('express')
const router = express.Router()
const auth = require('../middleware/auth')
const role = require('../middleware/role')
const { asyncHandler: a } = require('../middleware/errors')
const finances = require('../controller/finances')

// fees are available to the same roles as the records they belong to
const lawyers = role('root', 'director', 'lawyer')
const advocates = role('root', 'director', 'advocate')
const access = {
    clientworks: lawyers,
    subscribers: lawyers,
    subscriberworks: lawyers,
    advocatecases: advocates
}

// an unknown type goes further and gets 404 from the model
function financeAccess(req, res, next) {
    const check = Object.hasOwn(access, req.params.type) ? access[req.params.type] : null
    return check ? check(req, res, next) : next()
}

// :type = clientworks | subscribers | subscriberworks | advocatecases
router.get('/fin/:type/prices', auth, financeAccess, a(finances.getList))
router.get('/fin/:type/prices/:id', auth, financeAccess, a(finances.getPrice))
router.put('/fin/:type/prices_bulk_update', auth, financeAccess, a(finances.bulkUpdate))

module.exports = router
