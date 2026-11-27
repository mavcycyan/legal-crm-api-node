const makeModel = require('./base')

module.exports = makeModel('client_works', [
    'visit_date', 'visit_date_end', 'visit_purpose', 'what_done', 'result', 'worker', 'client_id'
])
