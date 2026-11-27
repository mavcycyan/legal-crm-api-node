const makeModel = require('./base')

module.exports = makeModel('subscriber_works', [
    'date', 'date_end', 'name', 'what_done', 'result', 'worker', 'subscriber_id'
])
