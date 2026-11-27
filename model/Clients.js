const makeModel = require('./base')

module.exports = makeModel('clients', [
    'full_name', 'where_knows', 'birthday', 'address', 'phone', 'worker', 'review', 'inactive'
])
