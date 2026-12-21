const db = require('../db/connection')
const SubscrCalculations = require('../model/SubscrCalculations')
const Finances = require('../model/Finances')
const { fromJson, toJson, withJson } = require('../utils/json')
const { requireFields } = require('../utils/validate')
const { startOfMonth, endOfMonth, previousMonthStart } = require('../utils/dates')
const { ServiceError, NotFoundError } = require('../utils/errors')

function findOrFail(id) {
    const calc = SubscrCalculations.find(id)
    if (!calc) {
        throw new NotFoundError('Subscriber calculation not found.')
    }
    return calc
}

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
function getList(date) {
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

    const year = (date ? new Date(date) : new Date()).getFullYear()
    const calculations = db.prepare(`SELECT * FROM subscr_calculations WHERE date BETWEEN ? AND ? ORDER BY date, id`)
        .all(`${year}-01-01`, `${year}-12-31`)
        .filter(c => subscribers.some(s => s.id === c.subscriber_id))
        .map(view)

    return { subscribers, calculations, current_month_data: [] }
}

function getCalculation(id) {
    return withJson(findOrFail(id), ['payments'])
}

function addCalculation(input) {
    requireFields(input, ['subscriber_id', 'date'])

    const month = startOfMonth(input.date)
    const exists = db.prepare('SELECT id FROM subscr_calculations WHERE subscriber_id = ? AND date = ?').get(input.subscriber_id, month)
    if (exists) {
        throw new ServiceError(`This subscriber (${input.subscriber_id}) already has records for this month (${input.date}).`)
    }

    const calc = SubscrCalculations.create({
        subscriber_id: input.subscriber_id,
        chalk: input.chalk ?? null,
        payments: toJson(input.payments || []),
        date: month
    })
    return withJson(calc, ['payments'])
}

function updateCalculation(id, input) {
    const calc = findOrFail(id)
    requireFields(input, ['subscriber_id'])

    const updated = SubscrCalculations.update(calc.id, {
        subscriber_id: input.subscriber_id,
        chalk: input.chalk ?? null,
        payments: toJson(input.payments || [])
    })
    return withJson(updated, ['payments'])
}

// Closes the current month for one subscriber: balance = fee - payments this month + previous month's balance.
// Called when a subscriber is moved to the archive.
function generateForSubscriber(subscriberId, date = new Date()) {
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

module.exports = { getList, getCalculation, addCalculation, updateCalculation, generateForSubscriber }
