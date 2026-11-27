const path = require('path')
const fs = require('fs')
const Database = require('better-sqlite3')
const keys = require('../config/keys')

const file = path.resolve(keys.db_file)
fs.mkdirSync(path.dirname(file), { recursive: true })

const db = new Database(file)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

module.exports = db
