const express = require('express')
const router = express.Router()
const auth = require('../middleware/auth')
const role = require('../middleware/role')
const upload = require('../middleware/upload')
const { asyncHandler: a } = require('../middleware/errors')
const subscribers = require('../controller/subscribers')
const subscriberWorks = require('../controller/subscriberWorks')
const advocates = require('../controller/advocates')
const users = require('../controller/users')
const files = require('../controller/files')

const lawyers = [auth, role('root', 'director', 'lawyer')]
const managers = [auth, role('root', 'director')]
const filesType = (req, res, next) => { req.params.type = 'subscriber_works'; next() }

router.get('/subscribers', lawyers, a(subscribers.getList))
router.post('/subscribers', lawyers, a(subscribers.addSubscriber))
router.put('/subscribers/activity/:id', lawyers, a(subscribers.setActivity))
router.get('/subscribers/:id', lawyers, a(subscribers.getSubscriber))
router.put('/subscribers/:id', lawyers, a(subscribers.updateSubscriber))
router.delete('/subscribers/:id', managers, a(subscribers.deleteSubscriber))
router.get('/archive/subscribers', managers, a(subscribers.getArchive))
router.put('/subscribers_stop_reason/:id', managers, a(subscribers.updateStopReason))

router.get('/subscriber_works', lawyers, a(subscriberWorks.getList))
router.post('/subscriber_works', lawyers, a(subscriberWorks.addWork))
router.get('/subscriber_works/:id', lawyers, a(subscriberWorks.getWork))
router.put('/subscriber_works/:id', lawyers, a(subscriberWorks.updateWork))
router.delete('/subscriber_works/:id', lawyers, a(subscriberWorks.deleteWork))

router.get('/subscriber_works/:id/files', lawyers, filesType, a(files.getFiles))
router.post('/subscriber_works/:id/files', lawyers, filesType, upload, a(files.upload))
router.delete('/subscriber_works/:id/files/:fileId', lawyers, filesType, a(files.deleteFile))

router.get('/lawyer_advocates', lawyers, a(advocates.getList))
router.get('/lawyer_workers', lawyers, a(users.getWorkers))

module.exports = router
