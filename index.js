const path = require('path')
const express = require('express')
const cors = require('cors')
const keys = require('./config/keys')
const { notFound, errorHandler } = require('./middleware/errors')

const app = express()

app.use(require('morgan')('dev'))
app.use(cors({ origin: keys.cors_origins }))
app.use(express.json({ limit: '1mb' }))

// uploaded files, same URL shape as Laravel's public storage
app.use('/storage', express.static(path.resolve(keys.uploads_dir)))

app.use('/api', require('./routes/auth'))
app.use('/api', require('./routes/users'))
app.use('/api', require('./routes/clients'))
app.use('/api', require('./routes/subscribers'))
app.use('/api', require('./routes/advocates'))
app.use('/api', require('./routes/finances'))
app.use('/api', require('./routes/calculations'))

app.get('/health', (req, res) => res.json({ status: 'ok' }))

app.use(notFound)
app.use(errorHandler)

if (require.main === module) {
    app.listen(keys.port, () => {
        console.log(`Working on http://localhost:${keys.port}`)
    })
}

module.exports = app
