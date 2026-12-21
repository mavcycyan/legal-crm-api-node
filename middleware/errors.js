const { ServiceError } = require('../utils/errors')
const { sendError } = require('../utils/response')

// Express 4 does not catch rejected promises from async handlers
function asyncHandler(fn) {
    return function (req, res, next) {
        Promise.resolve(fn(req, res, next)).catch(next)
    }
}

function notFound(req, res) {
    res.status(404).json({ success: false, message: 'Not found' })
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
    // expected errors from services: validation, not found etc.
    if (err instanceof ServiceError) {
        return sendError(res, err.message, err.data, err.status)
    }
    console.error(err)
    if (err.status && err.status < 500) {
        return res.status(err.status).json({ success: false, message: err.message })
    }
    // no stack traces in responses
    res.status(500).json({ success: false, message: 'Server error' })
}

module.exports = { asyncHandler, notFound, errorHandler }
