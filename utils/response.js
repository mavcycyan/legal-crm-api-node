// Same response format the Angular app already expects from the Laravel API

function sendResponse(res, data, message, allItems = null, extras = null) {
    const body = { success: true, data, message }
    if (allItems !== null) {
        body.all_items = allItems
    }
    if (extras) {
        body.response_extras = extras
    }
    return res.json(body)
}

function sendError(res, message, errors = null, status = 200) {
    const body = { success: false, message }
    if (errors) {
        body.data = errors
    }
    return res.status(status).json(body)
}

module.exports = { sendResponse, sendError }
