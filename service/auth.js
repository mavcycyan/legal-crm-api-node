const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const keys = require('../config/keys')
const Users = require('../model/Users')
const { requireFields } = require('../utils/validate')
const { ServiceError, ValidationError, NotFoundError } = require('../utils/errors')

function login(input) {
    requireFields(input, ['email', 'password'], 422)

    const user = Users.findByEmail(input.email)
    const passwordOk = user && bcrypt.compareSync(input.password, user.password)

    // same message for wrong email and wrong password
    if (!passwordOk || user.inactive) {
        throw new ServiceError('Invalid credentials', { status: 401 })
    }

    const token = jwt.sign({ sub: user.id, ver: user.token_version }, keys.jwt_secret, { expiresIn: keys.jwt_expires_in })

    return { user: Users.publicFields(user), token }
}

function register(input) {
    requireFields(input, ['name', 'email', 'password', 'role_id'])
    if (String(input.password).length < 4) {
        throw new ValidationError({ password: ['The password field must be at least 4 characters.'] })
    }
    if (Users.findByEmail(input.email)) {
        throw new ValidationError({ email: ['The email has already been taken.'] })
    }

    const user = Users.create({
        name: input.name,
        email: input.email,
        birthday: input.birthday ?? null,
        address: input.address ?? null,
        phone: input.phone ?? null,
        password: bcrypt.hashSync(input.password, 10),
        role_id: input.role_id
    })
    return Users.publicFields(user)
}

function resetPassword(userId, input) {
    if (!input.password || String(input.password).length < 4 || input.check_password !== input.password) {
        throw new ValidationError({ password: ['Password must be at least 4 characters and match the confirmation.'] }, 422)
    }

    const user = Users.find(userId)
    if (!user) {
        throw new NotFoundError('Користувач не знайдений')
    }

    // bumping token_version invalidates all tokens issued before
    Users.update(user.id, {
        password: bcrypt.hashSync(input.password, 10),
        token_version: user.token_version + 1
    })
}

module.exports = { login, register, resetPassword }
