const express = require('express')
const router = express.Router()
const auth = require('../middleware/auth')
const role = require('../middleware/role')
const { asyncHandler: a } = require('../middleware/errors')
const calculations = require('../controller/calculations')

const managers = [auth, role('root', 'director')]

router.get('/calculations/subscribers', managers, a(calculations.getList))
router.post('/calculations/subscribers', managers, a(calculations.addCalculation))
router.get('/calculations/subscribers/:id', managers, a(calculations.getCalculation))
router.put('/calculations/subscribers/:id', managers, a(calculations.updateCalculation))

module.exports = router
