// Creates tables, roles and the first super admin.
// Usage: npm run db:init  (ADMIN_EMAIL / ADMIN_PASSWORD from .env)
const fs = require('fs')
const path = require('path')
const bcrypt = require('bcryptjs')
const db = require('./connection')
const { now } = require('../utils/dates')

db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'))

const roles = [
    ['root', 'Суперадмін'],
    ['director', 'Керівник'],
    ['lawyer', 'Юрист'],
    ['advocate', 'Адвокат']
]
const insertRole = db.prepare('INSERT OR IGNORE INTO roles (name, title, created_at, updated_at) VALUES (?, ?, ?, ?)')
roles.forEach(([name, title]) => insertRole.run(name, title, now(), now()))

const email = process.env.ADMIN_EMAIL
const password = process.env.ADMIN_PASSWORD

if (email && password) {
    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email)
    if (!exists) {
        const rootRole = db.prepare("SELECT id FROM roles WHERE name = 'root'").get()
        db.prepare(`INSERT INTO users (name, email, password, role_id, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?)`)
            .run('Admin', email, bcrypt.hashSync(password, 10), rootRole.id, now(), now())
        console.log(`Super admin ${email} created`)
    }
} else {
    console.log('ADMIN_EMAIL / ADMIN_PASSWORD not set: no admin user created')
}

console.log('Database is ready')
