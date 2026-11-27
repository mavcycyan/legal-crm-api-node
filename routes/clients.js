const express = require('express')
const router = express.Router()
const auth = require('../middleware/auth')
const role = require('../middleware/role')
const upload = require('../middleware/upload')
const { asyncHandler: a } = require('../middleware/errors')
const clients = require('../controller/clients')
const clientWorks = require('../controller/clientWorks')
const files = require('../controller/files')
const advocateCases = require('../controller/advocateCases')
const advocateCategories = require('../controller/advocateCategories')

const lawyers = [auth, role('root', 'director', 'lawyer')]
const managers = [auth, role('root', 'director')]
const filesType = (req, res, next) => { req.params.type = 'client_works'; next() }

router.get('/clients', lawyers, a(clients.getList))
router.post('/clients', lawyers, a(clients.addClient))
router.put('/clients/activity/:id', lawyers, a(clients.setActivity))
router.get('/clients/:id', lawyers, a(clients.getClient))
router.put('/clients/:id', lawyers, a(clients.updateClient))
router.delete('/clients/:id', managers, a(clients.deleteClient))
router.get('/archive/clients', managers, a(clients.getArchive))

router.get('/client_works', lawyers, a(clientWorks.getList))
router.get('/client_works_list', lawyers, a(clientWorks.getByClient))
router.post('/client_works', lawyers, a(clientWorks.addWork))
router.get('/client_works/:id', lawyers, a(clientWorks.getWork))
router.put('/client_works/:id', lawyers, a(clientWorks.updateWork))
router.delete('/client_works/:id', lawyers, a(clientWorks.deleteWork))

router.get('/client_works/:id/files', lawyers, filesType, a(files.getFiles))
router.post('/client_works/:id/files', lawyers, filesType, upload, a(files.upload))
router.delete('/client_works/:id/files/:fileId', lawyers, filesType, a(files.deleteFile))

// lawyers can see advocates' categories/cases and create a case for an advocate
router.post('/lawyer_advocates_cases', lawyers, a(advocateCases.addCase))
router.get('/lawyer_advocates_categories', lawyers, a(advocateCategories.getList))
router.get('/lawyer_advocates_cases', lawyers, a(advocateCases.getList))

module.exports = router
