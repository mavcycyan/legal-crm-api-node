const makeModel = require('./base')

module.exports = makeModel('advocate_cases', [
    'visit_date', 'visit_date_end', 'advocates', 'clients', 'proc_num', 'plot', 'plot_big',
    'result', 'advocate_category_id', 'advocate_id', 'client_id', 'inactive'
])
