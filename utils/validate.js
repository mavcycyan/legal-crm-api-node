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

module.exports = { required }
