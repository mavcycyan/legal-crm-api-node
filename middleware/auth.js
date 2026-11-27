const jwt = require('jsonwebtoken')
const keys = require('../config/keys')
const Users = require('../model/Users')

module.exports = function auth(req, res, next) {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : null

    if (!token) {
        return res.status(401).json({ message: 'Unauthenticated.' })
    }

    try {
        const payload = jwt.verify(token, keys.jwt_secret)
        const user = Users.findWithRole(payload.sub)

        // token_version changes on password reset, which logs the user out everywhere
        if (!user || user.token_version !== payload.ver) {
            return res.status(401).json({ message: 'Unauthenticated.' })
        }

        req.user = user
        next()
    } catch (e) {
        return res.status(401).json({ message: 'Unauthenticated.' })
    }
}
