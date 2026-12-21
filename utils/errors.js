// Errors thrown by services. Services know nothing about req/res:
// middleware/errors.js turns these errors into the usual { success: false, message, data } response.

class ServiceError extends Error {
    // validation errors go with HTTP 200, the Angular app relies on it
    constructor(message, { status = 200, data = null } = {}) {
        super(message)
        this.name = this.constructor.name
        this.status = status
        this.data = data
    }
}

class ValidationError extends ServiceError {
    constructor(errors, status = 200) {
        super('Validation Error.', { status, data: errors })
    }
}

class NotFoundError extends ServiceError {
    constructor(message) {
        super(message, { status: 404 })
    }
}

module.exports = { ServiceError, ValidationError, NotFoundError }
