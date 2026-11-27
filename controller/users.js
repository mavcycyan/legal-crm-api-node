const db = require('../db/connection')
const Users = require('../model/Users')
const { listQuery, columns } = require('../utils/query')
const { required } = require('../utils/validate')
const { sendResponse, sendError } = require('../utils/response')

const allowed = {
    sort: columns('users', ['id', 'name', 'email', 'birthday', 'phone', 'role_id', 'inactive', 'created_at'])
}

module.exports.getList = async function(req, res) {
    const q = listQuery(req.query, allowed)
    // inactive users always go to the end of the list
    const order = q.order ? q.order.replace(' ORDER BY ', ' ORDER BY users.inactive ASC, ') : ' ORDER BY users.inactive ASC'

    const users = db.prepare(`SELECT * FROM users${order}${q.limit}`).all()
        .map(user => ({
            id: user.id,
            name: user.name,
            email: user.email,
            birthday: user.birthday,
            address: user.address,
            phone: user.phone,
            role_id: user.role_id,
            inactive: user.inactive,
            certificate_num: user.certificate_num,
            certificate_place: user.certificate_place
        }))
    const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c

    sendResponse(res, users, 'Users returned successfully', count)
}

// Everyone except the super admin: used for "who worked on it" selects
module.exports.getWorkers = async function(req, res) {
    const q = listQuery(req.query, allowed)
    const users = db.prepare(`SELECT * FROM users WHERE role_id != 1${q.order}${q.limit}`).all().map(Users.publicFields)
    const count = db.prepare('SELECT COUNT(*) AS c FROM users WHERE role_id != 1').get().c

    sendResponse(res, users, 'Users returned successfully', count)
}

module.exports.getUser = async function(req, res) {
    const user = Users.find(req.params.id)
    if (!user) {
        return sendError(res, 'User not found.', null, 404)
    }
    sendResponse(res, Users.publicFields(user), `User "${user.name}" returned successfully`)
}

module.exports.updateUser = async function(req, res) {
    const input = req.body
    const user = Users.find(req.params.id)
    if (!user) {
        return sendError(res, 'User not found.', null, 404)
    }

    const errors = required(input, ['email'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }

    const updated = Users.update(user.id, {
        name: input.name,
        email: input.email,
        birthday: input.birthday ?? null,
        address: input.address ?? null,
        phone: input.phone ?? null,
        role_id: input.role_id,
        certificate_num: input.certificate_num ?? null,
        certificate_place: input.certificate_place ?? null
    })

    sendResponse(res, Users.publicFields(updated), `User "${updated.name}" updated successfully.`)
}

module.exports.setActivity = async function(req, res) {
    const user = Users.find(req.params.id)
    if (!user) {
        return sendError(res, 'User not found.', null, 404)
    }
    const errors = required(req.body, ['inactive'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }

    const updated = Users.update(user.id, { inactive: Number(req.body.inactive) })
    sendResponse(res, Users.publicFields(updated), `User "${updated.name}" inactive status changed to "${req.body.inactive}" successfully.`)
}

module.exports.deleteUser = async function(req, res) {
    const user = Users.find(req.params.id)
    if (!user) {
        return sendError(res, 'User not found.', null, 404)
    }
    Users.remove(user.id)
    res.json({ success: true, message: 'User deleted successfully.' })
}
