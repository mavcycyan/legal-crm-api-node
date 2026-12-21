const db = require('../db/connection')
const makeModel = require('./base')

const Users = makeModel('users', [
    'name', 'email', 'password', 'birthday', 'address', 'phone',
    'role_id', 'inactive', 'certificate_num', 'certificate_place', 'token_version'
])

// Never send password hashes or internal fields to the client
Users.publicFields = function (user) {
    if (!user) {
        return user
    }
    const { password, token_version, role_name, ...rest } = user
    return rest
}

Users.findByEmail = function (email) {
    return db.prepare('SELECT * FROM users WHERE email = ?').get(email)
}

Users.findWithRole = function (id) {
    return db.prepare(`SELECT users.*, roles.name AS role_name
                       FROM users JOIN roles ON roles.id = users.role_id
                       WHERE users.id = ?`).get(id)
}

// {id: name} map, used to turn stored worker ids into "Name 1, Name 2"
Users.namesMap = function () {
    const map = {}
    db.prepare('SELECT id, name FROM users').all().forEach(u => { map[u.id] = u.name })
    return map
}

// The same map for advocates only (role_id = 4)
Users.advocatesMap = function () {
    const map = {}
    db.prepare('SELECT id, name FROM users WHERE role_id = 4').all().forEach(u => { map[u.id] = u.name })
    return map
}

Users.namesOf = function (ids, map) {
    if (!Array.isArray(ids)) {
        return ''
    }
    const names = map || Users.namesMap()
    return ids.map(id => names[id]).filter(Boolean).join(', ')
}

module.exports = Users
