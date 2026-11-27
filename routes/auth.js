const express = require('express')
const router = express.Router()
const auth = require('../middleware/auth')
const role = require('../middleware/role')
const { asyncHandler: a } = require('../middleware/errors')
const controller = require('../controller/auth')

router.post('/login', a(controller.login))
router.post('/register', auth, role('root', 'director'), a(controller.register))
router.post('/password_reset/:id', auth, role('root', 'director'), a(controller.passwordReset))

module.exports = router
