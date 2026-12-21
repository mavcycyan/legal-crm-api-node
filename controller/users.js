const usersService = require('../service/users')
const { sendResponse } = require('../utils/response')

module.exports.getList = async function(req, res) {
    const { items, count } = usersService.getList(req.query)
    sendResponse(res, items, 'Users returned successfully', count)
}

module.exports.getWorkers = async function(req, res) {
    const { items, count } = usersService.getWorkers(req.query)
    sendResponse(res, items, 'Users returned successfully', count)
}

module.exports.getUser = async function(req, res) {
    const user = usersService.getUser(req.params.id)
    sendResponse(res, user, `User "${user.name}" returned successfully`)
}

module.exports.updateUser = async function(req, res) {
    const user = usersService.updateUser(req.params.id, req.body)
    sendResponse(res, user, `User "${user.name}" updated successfully.`)
}

module.exports.setActivity = async function(req, res) {
    const user = usersService.setActivity(req.params.id, req.body)
    sendResponse(res, user, `User "${user.name}" inactive status changed to "${req.body.inactive}" successfully.`)
}

module.exports.deleteUser = async function(req, res) {
    usersService.deleteUser(req.params.id)
    res.json({ success: true, message: 'User deleted successfully.' })
}
