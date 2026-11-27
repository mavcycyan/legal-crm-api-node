const makeModel = require('./base')

module.exports = makeModel('advocate_works', [
    'date', 'date_end', 'name', 'what_done', 'result', 'worker', 'advocate_case_id'
])
