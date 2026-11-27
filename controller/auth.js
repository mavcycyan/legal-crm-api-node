const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const keys = require('../config/keys')
const Users = require('../model/Users')
const { required } = require('../utils/validate')
const { sendError } = require('../utils/response')

module.exports.login = async function(req, res) {
    const errors = required(req.body, ['email', 'password'])
    if (errors) {
        return res.status(422).json({ message: 'Validation Error.', errors })
    }

    const user = Users.findByEmail(req.body.email)
    const passwordOk = user && bcrypt.compareSync(req.body.password, user.password)

    // same message for wrong email and wrong password
    if (!passwordOk || user.inactive) {
        return res.status(401).json({ message: 'Invalid credentials' })
    }

    const token = jwt.sign({ sub: user.id, ver: user.token_version }, keys.jwt_secret, { expiresIn: keys.jwt_expires_in })

    res.json({ user: Users.publicFields(user), token })
}

module.exports.register = async function(req, res) {
    const input = req.body
    const errors = required(input, ['name', 'email', 'password', 'role_id'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }
    if (String(input.password).length < 4) {
        return sendError(res, 'Validation Error.', { password: ['The password field must be at least 4 characters.'] })
    }
    if (Users.findByEmail(input.email)) {
        return sendError(res, 'Validation Error.', { email: ['The email has already been taken.'] })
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

    res.status(201).json({ success: true, data: Users.publicFields(user), message: 'User registered successfully' })
}

module.exports.passwordReset = async function(req, res) {
    const input = req.body

    if (!input.password || String(input.password).length < 4 || input.check_password !== input.password) {
        return res.status(422).json({
            success: false,
            error: { password: ['Password must be at least 4 characters and match the confirmation.'] }
        })
    }

    const user = Users.find(req.params.id)
    if (!user) {
        return res.status(404).json({ success: false, error: 'Користувач не знайдений' })
    }

    // bumping token_version invalidates all tokens issued before
    Users.update(user.id, {
        password: bcrypt.hashSync(input.password, 10),
        token_version: user.token_version + 1
    })

    res.json({ success: true, message: 'Пароль успішно змінено, авторизацію скасовано' })
}
