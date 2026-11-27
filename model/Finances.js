const db = require('../db/connection')
const { now } = require('../utils/dates')
const { toJson, fromJson } = require('../utils/json')

// Fees ("prices") and payments for four parent entities.
// In the Laravel version these were four copies of the same service; here it's one module with a config.
const types = {
    clientworks: {
        prices: 'fin_client_work_prices',
        payments: 'fin_client_work_payments',
        parent: 'client_work_id',
        priceFk: 'fin_client_work_price_id',
        extra: []
    },
    subscribers: {
        prices: 'fin_subscriber_prices',
        payments: 'fin_subscriber_payments',
        parent: 'subscriber_id',
        priceFk: 'fin_subscriber_price_id',
        extra: []
    },
    subscriberworks: {
        prices: 'fin_subscr_work_prices',
        payments: 'fin_subscr_work_payments',
        parent: 'subscriber_work_id',
        priceFk: 'fin_subscr_work_price_id',
        extra: []
    },
    advocatecases: {
        prices: 'fin_advocate_case_prices',
        payments: 'fin_advocate_case_payments',
        parent: 'advocate_case_id',
        priceFk: 'fin_advocate_case_price_id',
        extra: ['name', 'deadlines']
    }
}

function config(type) {
    const cfg = types[type]
    if (!cfg) {
        throw Object.assign(new Error(`Unknown finance type: ${type}`), { status: 404 })
    }
    return cfg
}

function withPayments(cfg, price) {
    const payments = db.prepare(`SELECT * FROM ${cfg.payments} WHERE ${cfg.priceFk} = ? ORDER BY id`).all(price.id)
    const row = { ...price, payments }
    if ('deadlines' in row) {
        row.deadlines = fromJson(row.deadlines)
    }
    return row
}

function listByParent(type, parentId) {
    const cfg = config(type)
    const rows = parentId
        ? db.prepare(`SELECT * FROM ${cfg.prices} WHERE ${cfg.parent} = ? ORDER BY id`).all(parentId)
        : db.prepare(`SELECT * FROM ${cfg.prices} ORDER BY id`).all()
    return rows.map(price => withPayments(cfg, price))
}

function find(type, id) {
    const cfg = config(type)
    const price = db.prepare(`SELECT * FROM ${cfg.prices} WHERE id = ?`).get(id)
    return price ? withPayments(cfg, price) : null
}

// The most recent fee shown in lists ("fee", "fee_status", "fee_currency")
function latest(type, parentId) {
    const cfg = config(type)
    return db.prepare(`SELECT * FROM ${cfg.prices} WHERE ${cfg.parent} = ? ORDER BY created_at DESC, id DESC LIMIT 1`)
        .get(parentId) || null
}

function priceRow(cfg, price, parentId) {
    const row = {
        date: price.date ?? null,
        date_end: price.date_end ?? null,
        price: price.price ?? null,
        price_cur: price.price_cur ?? null,
        status: price.status ?? null
    }
    if (price.info !== undefined) {
        row.info = price.info
    }
    if (cfg.extra.includes('name') && price.name !== undefined) {
        row.name = price.name
    }
    if (cfg.extra.includes('deadlines') && price.deadlines !== undefined && price.deadlines !== '') {
        row.deadlines = toJson(price.deadlines)
    }
    if (parentId !== undefined) {
        row[cfg.parent] = parentId
    }
    return row
}

// "UAH 41.5" — currency and the exchange rate the payment was made at
function paymentRow(cfg, pay, priceId) {
    const row = { date: pay.date ?? null, amount: pay.amount ?? null }
    if (pay.amount_currency && pay.amount_currency_val) {
        row.amount_currency = `${pay.amount_currency} ${pay.amount_currency_val}`
    }
    if (priceId !== undefined) {
        row[cfg.priceFk] = priceId
    }
    return row
}

function insert(table, row) {
    const data = { ...row, created_at: now(), updated_at: now() }
    const cols = Object.keys(data)
    return db.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
        .run(...cols.map(c => data[c])).lastInsertRowid
}

function updateRow(table, id, row) {
    const data = { ...row, updated_at: now() }
    const cols = Object.keys(data)
    db.prepare(`UPDATE ${table} SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE id = ?`)
        .run(...cols.map(c => data[c]), id)
}

// First fee and payment created together with a work / subscriber / case
function createInitial(type, parentId, date, fee, payment) {
    const cfg = config(type)
    const priceId = insert(cfg.prices, { date, date_end: null, price: fee === '' ? 0 : fee, [cfg.parent]: parentId })
    if (payment !== undefined) {
        insert(cfg.payments, { date, amount: payment === '' ? 0 : payment, [cfg.priceFk]: priceId })
    }
    return priceId
}

function deleteForParent(type, parentId) {
    const cfg = config(type)
    const ids = db.prepare(`SELECT id FROM ${cfg.prices} WHERE ${cfg.parent} = ?`).all(parentId).map(r => r.id)
    ids.forEach(id => {
        db.prepare(`DELETE FROM ${cfg.payments} WHERE ${cfg.priceFk} = ?`).run(id)
        db.prepare(`DELETE FROM ${cfg.prices} WHERE id = ?`).run(id)
    })
}

// Saves the whole fees/payments form at once: updates existing rows, creates new ones (id === null),
// deletes rows that are no longer in the form. Runs in one transaction.
const bulkUpdate = function (type, parentId, prices) {
    const cfg = config(type)

    const run = db.transaction(() => {
        const keptPriceIds = prices.filter(p => p.id !== null && p.id !== undefined).map(p => p.id)

        // prices removed in the form
        const existing = db.prepare(`SELECT id FROM ${cfg.prices} WHERE ${cfg.parent} = ?`).all(parentId).map(r => r.id)
        existing.filter(id => !keptPriceIds.includes(id)).forEach(id => {
            db.prepare(`DELETE FROM ${cfg.payments} WHERE ${cfg.priceFk} = ?`).run(id)
            db.prepare(`DELETE FROM ${cfg.prices} WHERE id = ?`).run(id)
        })

        prices.forEach(price => {
            const payments = Array.isArray(price.payments) ? price.payments : []

            if (price.id === null || price.id === undefined) {
                const priceId = insert(cfg.prices, priceRow(cfg, price, parentId))
                payments.forEach(pay => insert(cfg.payments, paymentRow(cfg, pay, priceId)))
                return
            }

            updateRow(cfg.prices, price.id, priceRow(cfg, price))

            const keptPaymentIds = payments.filter(p => p.id !== null && p.id !== undefined).map(p => p.id)
            const existingPayments = db.prepare(`SELECT id FROM ${cfg.payments} WHERE ${cfg.priceFk} = ?`).all(price.id).map(r => r.id)
            existingPayments.filter(id => !keptPaymentIds.includes(id))
                .forEach(id => db.prepare(`DELETE FROM ${cfg.payments} WHERE id = ?`).run(id))

            payments.forEach(pay => {
                if (pay.id === null || pay.id === undefined) {
                    insert(cfg.payments, paymentRow(cfg, pay, price.id))
                } else {
                    updateRow(cfg.payments, pay.id, paymentRow(cfg, pay))
                }
            })
        })
    })

    run()
    return listByParent(type, parentId)
}

// Subscriber payments inside a period, used by monthly calculations
function subscriberPaymentsBetween(start, end) {
    return db.prepare(`SELECT amount, date, fin_subscriber_price_id FROM fin_subscriber_payments
                       WHERE date >= ? AND date <= ? ORDER BY date ASC`).all(start, `${end} 23:59:59`)
}

module.exports = { types, listByParent, find, latest, createInitial, deleteForParent, bulkUpdate, subscriberPaymentsBetween }
