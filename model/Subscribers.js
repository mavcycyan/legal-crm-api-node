const makeModel = require('./base')

module.exports = makeModel('subscribers', [
    'name', 'edrpou', 'contract_date', 'responsible_person_id',
    'contact_person_name', 'contact_person_phone',
    'director_person_name', 'director_person_phone',
    'accountant_person_name', 'accountant_person_phone',
    'legal_address', 'actual_address', 'holder', 'info', 'inactive', 'stop_reason'
])
