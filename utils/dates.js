// Dates are stored as text, like Laravel does: 'YYYY-MM-DD HH:MM:SS' for timestamps, 'YYYY-MM-DD' for dates

const pad = n => String(n).padStart(2, '0')

function now() {
    const d = new Date()
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function toDate(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function startOfMonth(value) {
    const d = value ? new Date(value) : new Date()
    return toDate(new Date(d.getFullYear(), d.getMonth(), 1))
}

function endOfMonth(value) {
    const d = value ? new Date(value) : new Date()
    return toDate(new Date(d.getFullYear(), d.getMonth() + 1, 0))
}

function previousMonthStart(value) {
    const d = new Date(value)
    return toDate(new Date(d.getFullYear(), d.getMonth() - 1, 1))
}

module.exports = { now, toDate, startOfMonth, endOfMonth, previousMonthStart }
