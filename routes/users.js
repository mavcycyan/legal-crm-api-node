const express = require('express')
const router = express.Router()
const auth = require('../middleware/auth')
const role = require('../middleware/role')
const { asyncHandler: a } = require('../middleware/errors')
const users = require('../controller/users')

router.use('/users', auth, role('root', 'director'))

router.get('/users', a(users.getList))
router.get('/users/:id', a(users.getUser))
router.put('/users/activity/:id', a(users.setActivity))
router.put('/users/:id', a(users.updateUser))
router.delete('/users/:id', a(users.deleteUser))

module.exports = router
