const { toJson, idsFrom } = require('./json')

// Prepares worker / what_done from the form for saving:
// worker comes as [{id, description}] and is stored as [id, ...]; what_done is stored as is
function workFields(input) {
    const fields = {}
    if (input.worker !== undefined) {
        fields.worker = (input.worker === '' || input.worker === null) ? null : toJson(idsFrom(input.worker))
    }
    if (input.what_done !== undefined) {
        fields.what_done = (input.what_done === '' || input.what_done === null) ? null : toJson(input.what_done)
    }
    return fields
}

// fee / fee_status / fee_currency columns shown in lists
function feeFields(price) {
    return {
        fee: price ? price.price : null,
        fee_status: price ? price.status : null,
        fee_currency: price ? price.price_cur : null
    }
}

module.exports = { workFields, feeFields }
