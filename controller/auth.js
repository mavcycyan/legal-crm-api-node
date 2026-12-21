const authService = require('../service/auth')
const { ServiceError } = require('../utils/errors')

// login and password reset have their own error formats, different from the rest of the API

module.exports.login = async function(req, res) {
    try {
        res.json(authService.login(req.body))
    } catch (err) {
        if (!(err instanceof ServiceError)) {
            throw err
        }
        const body = { message: err.message }
        if (err.data) {
            body.errors = err.data
        }
        res.status(err.status).json(body)
    }
}

module.exports.register = async function(req, res) {
    const user = authService.register(req.body)
    res.status(201).json({ success: true, data: user, message: 'User registered successfully' })
}

module.exports.passwordReset = async function(req, res) {
    try {
        authService.resetPassword(req.params.id, req.body)
        res.json({ success: true, message: 'Пароль успішно змінено, авторизацію скасовано' })
    } catch (err) {
        if (!(err instanceof ServiceError)) {
            throw err
        }
        res.status(err.status).json({ success: false, error: err.data || err.message })
    }
}
