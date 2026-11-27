const express = require('express')
const router = express.Router()
const auth = require('../middleware/auth')
const { asyncHandler: a } = require('../middleware/errors')
const finances = require('../controller/finances')

// :type = clientworks | subscribers | subscriberworks | advocatecases
router.get('/fin/:type/prices', auth, a(finances.getList))
router.get('/fin/:type/prices/:id', auth, a(finances.getPrice))
router.put('/fin/:type/prices_bulk_update', auth, a(finances.bulkUpdate))

module.exports = router
