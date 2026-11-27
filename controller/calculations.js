const db = require('../db/connection')
const SubscrCalculations = require('../model/SubscrCalculations')
const Finances = require('../model/Finances')
const { fromJson, toJson, withJson } = require('../utils/json')
const { required } = require('../utils/validate')
const { startOfMonth, endOfMonth, previousMonthStart } = require('../utils/dates')
const { sendResponse, sendError } = require('../utils/response')

function view(calc) {
    return {
        id: calc.id,
        chalk: calc.chalk,
        payments: fromJson(calc.payments),
        date: calc.date,
        subscriber_id: calc.subscriber_id
    }
}

// Monthly table: all subscribers + their calculations for the year of `date`
module.exports.getList = async function(req, res) {
    const subscribers = db.prepare('SELECT id, name, holder, inactive, stop_reason FROM subscribers ORDER BY inactive, name').all()
        .map(s => {
            const price = Finances.latest('subscribers', s.id)
            return {
                id: s.id,
                name: s.name,
                holder: s.holder,
                fee: price ? price.price : null,
                inactive: s.inactive,
                stop_reason: s.stop_reason
            }
        })

    const year = (req.query.date ? new Date(req.query.date) : new Date()).getFullYear()
    const calculations = db.prepare(`SELECT * FROM subscr_calculations WHERE date BETWEEN ? AND ? ORDER BY date, id`)
        .all(`${year}-01-01`, `${year}-12-31`)
        .filter(c => subscribers.some(s => s.id === c.subscriber_id))
        .map(view)

    sendResponse(res, { subscribers, calculations, current_month_data: [] }, 'Subscribers calculations returned successfully')
}

module.exports.getCalculation = async function(req, res) {
    const calc = SubscrCalculations.find(req.params.id)
    if (!calc) {
        return sendError(res, 'Subscriber calculation not found.', null, 404)
    }
    sendResponse(res, { ...calc, payments: fromJson(calc.payments) }, 'Subscriber calculation returned successfully')
}

module.exports.addCalculation = async function(req, res) {
    const input = req.body
    const errors = required(input, ['subscriber_id', 'date'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }

    const month = startOfMonth(input.date)
    const exists = db.prepare('SELECT id FROM subscr_calculations WHERE subscriber_id = ? AND date = ?').get(input.subscriber_id, month)
    if (exists) {
        return sendError(res, `This subscriber (${input.subscriber_id}) already has records for this month (${input.date}).`)
    }

    const calc = SubscrCalculations.create({
        subscriber_id: input.subscriber_id,
        chalk: input.chalk ?? null,
        payments: toJson(input.payments || []),
        date: month
    })
    sendResponse(res, withJson(calc, ['payments']), 'Subscriber calculation created successfully')
}

module.exports.updateCalculation = async function(req, res) {
    const input = req.body
    const calc = SubscrCalculations.find(req.params.id)
    if (!calc) {
        return sendError(res, 'Subscriber calculation not found.', null, 404)
    }
    const errors = required(input, ['subscriber_id'])
    if (errors) {
        return sendError(res, 'Validation Error.', errors)
    }

    const updated = SubscrCalculations.update(calc.id, {
        subscriber_id: input.subscriber_id,
        chalk: input.chalk ?? null,
        payments: toJson(input.payments || [])
    })
    sendResponse(res, withJson(updated, ['payments']), 'Subscriber calculation updated successfully')
}

// Closes the current month for one subscriber: balance = fee - payments this month + previous month's balance.
// Called when a subscriber is moved to the archive.
module.exports.generateForSubscriber = function(subscriberId, date = new Date()) {
    const month = startOfMonth(date)
    const price = Finances.latest('subscribers', subscriberId)
    const fee = price ? Number(price.price) || 0 : 0

    const payments = Finances.subscriberPaymentsBetween(month, endOfMonth(date))
        .filter(p => price && p.fin_subscriber_price_id === price.id)
        .map(p => ({ date: p.date, amount: p.amount }))
    const paid = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0)

    const previous = db.prepare('SELECT chalk FROM subscr_calculations WHERE subscriber_id = ? AND date = ?')
        .get(subscriberId, previousMonthStart(month))

    SubscrCalculations.create({
        subscriber_id: subscriberId,
        chalk: fee - paid + (previous ? Number(previous.chalk) || 0 : 0),
        payments: toJson(payments),
        date: month
    })
}
