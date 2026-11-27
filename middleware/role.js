// Usage: role('root', 'director')
module.exports = function role(...roles) {
    return function (req, res, next) {
        if (!req.user || !roles.includes(req.user.role_name)) {
            return res.status(403).json({ message: 'Access Denied' })
        }
        next()
    }
}
