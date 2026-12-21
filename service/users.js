const db = require('../db/connection')
const Users = require('../model/Users')
const { listQuery, columns } = require('../utils/query')
const { requireFields } = require('../utils/validate')
const { ValidationError, NotFoundError } = require('../utils/errors')

const allowed = {
    sort: columns('users', ['id', 'name', 'email', 'birthday', 'phone', 'role_id', 'inactive', 'created_at'])
}

function findOrFail(id) {
    const user = Users.find(id)
    if (!user) {
        throw new NotFoundError('User not found.')
    }
    return user
}

function getList(query) {
    const q = listQuery(query, allowed)
    // inactive users always go to the end of the list
    const order = q.order ? q.order.replace(' ORDER BY ', ' ORDER BY users.inactive ASC, ') : ' ORDER BY users.inactive ASC'

    const items = db.prepare(`SELECT * FROM users${order}${q.limit}`).all()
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

    return { items, count }
}

// Everyone except the super admin: used for "who worked on it" selects
function getWorkers(query) {
    const q = listQuery(query, allowed)
    const items = db.prepare(`SELECT * FROM users WHERE role_id != 1${q.order}${q.limit}`).all().map(Users.publicFields)
    const count = db.prepare('SELECT COUNT(*) AS c FROM users WHERE role_id != 1').get().c

    return { items, count }
}

function getUser(id) {
    return Users.publicFields(findOrFail(id))
}

function updateUser(id, input) {
    const user = findOrFail(id)
    requireFields(input, ['email'])
    const sameEmail = Users.findByEmail(input.email)
    if (sameEmail && sameEmail.id !== user.id) {
        throw new ValidationError({ email: ['The email has already been taken.'] })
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
    return Users.publicFields(updated)
}

function setActivity(id, input) {
    const user = findOrFail(id)
    requireFields(input, ['inactive'])
    return Users.publicFields(Users.update(user.id, { inactive: Number(input.inactive) }))
}

function deleteUser(id) {
    const user = findOrFail(id)
    Users.remove(user.id)
}

module.exports = { getList, getWorkers, getUser, updateUser, setActivity, deleteUser }
