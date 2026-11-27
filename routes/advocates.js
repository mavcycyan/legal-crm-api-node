const express = require('express')
const router = express.Router()
const auth = require('../middleware/auth')
const role = require('../middleware/role')
const upload = require('../middleware/upload')
const { asyncHandler: a } = require('../middleware/errors')
const advocates = require('../controller/advocates')
const categories = require('../controller/advocateCategories')
const cases = require('../controller/advocateCases')
const works = require('../controller/advocateWorks')
const clients = require('../controller/clients')
const files = require('../controller/files')

const team = [auth, role('root', 'director', 'advocate')]
const managers = [auth, role('root', 'director')]
const filesType = (req, res, next) => { req.params.type = 'advocates_works'; next() }

router.get('/advocates', team, a(advocates.getList))
router.get('/advocates/:id', team, a(advocates.getAdvocate))

router.get('/advocates_categories', team, a(categories.getList))
router.get('/advocates_categories_byslug', team, a(categories.getBySlug))
router.post('/advocates_categories', team, a(categories.addCategory))
router.get('/advocates_categories/:id', team, a(categories.getCategory))
router.put('/advocates_categories/:id', team, a(categories.updateCategory))
router.delete('/advocates_categories/:id', team, a(categories.deleteCategory))

router.get('/advocates_cases', team, a(cases.getList))
router.post('/advocates_cases', team, a(cases.addCase))
router.put('/advocates_cases/activity/:id', team, a(cases.setActivity))
router.get('/advocates_cases/:id', team, a(cases.getCase))
router.put('/advocates_cases/:id', team, a(cases.updateCase))
router.delete('/advocates_cases/:id', managers, a(cases.deleteCase))
router.get('/archive/advocates_cases', managers, a(cases.getArchive))
router.get('/get_client_case/:id', team, a(cases.getClientCase))

router.get('/advocates_works', team, a(works.getList))
router.post('/advocates_works', team, a(works.addWork))
router.get('/advocates_works/:id', team, a(works.getWork))
router.put('/advocates_works/:id', team, a(works.updateWork))
router.delete('/advocates_works/:id', team, a(works.deleteWork))

router.get('/advocates_works/:id/files', team, filesType, a(files.getFiles))
router.post('/advocates_works/:id/files', team, filesType, upload, a(files.upload))
router.delete('/advocates_works/:id/files/:fileId', team, filesType, a(files.deleteFile))

// advocates manage their own clients with the same clients endpoints
router.get('/advocate_clients', team, a(clients.getList))
router.get('/advocates_clients', team, a(clients.getList))
router.post('/advocates_clients', team, a(clients.addClient))
router.get('/advocates_clients/:id', team, a(clients.getClient))
router.put('/advocates_clients/:id', team, a(clients.updateClient))
router.delete('/advocates_clients/:id', team, a(clients.deleteClient))

module.exports = router
