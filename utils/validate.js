const { ValidationError } = require('./errors')

// Minimal "required" validation with Laravel-like error messages: { field: ['The field name field is required.'] }
function required(input, fields) {
    const errors = {}
    fields.forEach(field => {
        const value = input[field]
        if (value === undefined || value === null || value === '') {
            errors[field] = [`The ${field.replace(/_/g, ' ')} field is required.`]
        }
    })
    return Object.keys(errors).length > 0 ? errors : null
}

// Same check for services: throws instead of returning the errors
function requireFields(input, fields, status) {
    const errors = required(input, fields)
    if (errors) {
        throw new ValidationError(errors, status)
    }
}

module.exports = { requireFields }
