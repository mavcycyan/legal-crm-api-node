// API smoke tests on a throwaway SQLite file. Run: npm test
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'legal-crm-'))
process.env.DB_FILE = path.join(tmp, 'test.sqlite')
process.env.UPLOADS_DIR = path.join(tmp, 'uploads')
process.env.JWT_SECRET = 'test-secret'
process.env.ADMIN_EMAIL = 'root@test.local'
process.env.ADMIN_PASSWORD = 'secret123'

let server
let base
let rootToken

async function api(method, url, { token, body } = {}) {
    const res = await fetch(base + url, {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: body ? JSON.stringify(body) : undefined
    })
    return { status: res.status, body: await res.json() }
}

async function login(email, password) {
    return api('POST', '/api/login', { body: { email, password } })
}

before(async () => {
    const log = console.log
    console.log = () => {}
    require('../db/init')
    console.log = log

    const app = require('../index')
    server = app.listen(0)
    base = `http://localhost:${server.address().port}`
    rootToken = (await login('root@test.local', 'secret123')).body.token
})

after(() => {
    server.close()
    require('../db/connection').close()
    fs.rmSync(tmp, { recursive: true, force: true })
})

test('login returns a token, wrong password does not', async () => {
    assert.ok(rootToken)
    const wrong = await login('root@test.local', 'nope')
    assert.equal(wrong.status, 401)
})

test('protected routes need a token', async () => {
    const res = await api('GET', '/api/clients')
    assert.equal(res.status, 401)
})

test('client CRUD keeps the original response format', async () => {
    const created = await api('POST', '/api/clients', { token: rootToken, body: { full_name: 'Test Client', phone: '123' } })
    assert.equal(created.body.success, true)
    const id = created.body.data.id

    const list = await api('GET', '/api/clients?pag_size=10&pag_offset=0', { token: rootToken })
    assert.equal(list.body.success, true)
    assert.equal(list.body.all_items, 1)

    const updated = await api('PUT', `/api/clients/${id}`, { token: rootToken, body: { full_name: 'Renamed' } })
    assert.equal(updated.body.data.full_name, 'Renamed')

    const removed = await api('DELETE', `/api/clients/${id}`, { token: rootToken })
    assert.equal(removed.body.success, true)
})

test('validation errors use HTTP 200 with success: false (frontend compatibility)', async () => {
    const res = await api('POST', '/api/clients', { token: rootToken, body: {} })
    assert.equal(res.status, 200)
    assert.equal(res.body.success, false)
})

test('unknown sort/filter columns are ignored, not put into SQL', async () => {
    const res = await api('GET', '/api/clients?sort_field=id;DROP TABLE clients&filt_password=1', { token: rootToken })
    assert.equal(res.status, 200)
    assert.equal(res.body.success, true)
})

test('roles limit access', async () => {
    await api('POST', '/api/register', {
        token: rootToken,
        body: { name: 'Advocate', email: 'adv@test.local', password: 'secret123', role_id: 4 }
    })
    const advToken = (await login('adv@test.local', 'secret123')).body.token
    const res = await api('GET', '/api/users', { token: advToken })
    assert.equal(res.status, 403)
})

test('password reset logs the user out, inactive users cannot log in', async () => {
    const reg = await api('POST', '/api/register', {
        token: rootToken,
        body: { name: 'Lawyer', email: 'lawyer@test.local', password: 'secret123', role_id: 3 }
    })
    const id = reg.body.data.id
    const oldToken = (await login('lawyer@test.local', 'secret123')).body.token

    await api('POST', `/api/password_reset/${id}`, { token: rootToken, body: { password: 'newpass1', check_password: 'newpass1' } })
    const withOld = await api('GET', '/api/clients', { token: oldToken })
    assert.equal(withOld.status, 401)

    await api('PUT', `/api/users/activity/${id}`, { token: rootToken, body: { inactive: 1 } })
    const blocked = await login('lawyer@test.local', 'newpass1')
    assert.equal(blocked.status, 401)
})

test('fees are available to the same roles as their records', async () => {
    const tokens = {}
    for (const [name, roleId] of [['lawyer', 3], ['advocate', 4]]) {
        const email = `fin-${name}@test.local`
        await api('POST', '/api/register', { token: rootToken, body: { name, email, password: 'secret123', role_id: roleId } })
        tokens[name] = (await login(email, 'secret123')).body.token
    }
    const status = async (name, type) => (await api('GET', `/api/fin/${type}/prices`, { token: tokens[name] })).status

    for (const type of ['clientworks', 'subscribers', 'subscriberworks']) {
        assert.equal(await status('lawyer', type), 200)
        assert.equal(await status('advocate', type), 403)
    }
    assert.equal(await status('lawyer', 'advocatecases'), 403)
    assert.equal(await status('advocate', 'advocatecases'), 200)

    const write = await api('PUT', '/api/fin/subscribers/prices_bulk_update', { token: tokens.advocate, body: { parent_id: 1, prices: [] } })
    assert.equal(write.status, 403)
    assert.equal((await api('GET', '/api/fin/unknown/prices', { token: rootToken })).status, 404)
})

test('a taken email is a validation error on user update', async () => {
    const body = { name: 'Same email', email: 'same@test.local', password: 'secret123', role_id: 3 }
    const { id } = (await api('POST', '/api/register', { token: rootToken, body })).body.data

    const taken = await api('PUT', `/api/users/${id}`, { token: rootToken, body: { ...body, email: 'root@test.local' } })
    assert.equal(taken.status, 200)
    assert.equal(taken.body.success, false)
    assert.ok(taken.body.data.email)

    const own = await api('PUT', `/api/users/${id}`, { token: rootToken, body: { ...body, name: 'Renamed' } })
    assert.equal(own.body.data.name, 'Renamed')
})

test('deleting a client removes files of its works from disk', async () => {
    const client = (await api('POST', '/api/clients', { token: rootToken, body: { full_name: 'With files' } })).body.data
    const work = (await api('POST', '/api/client_works', {
        token: rootToken, body: { visit_date: '2026-01-01', visit_purpose: 'test', client_id: client.id }
    })).body.data

    const form = new FormData()
    form.append('file', new Blob(['hello']), 'a.txt')
    const uploaded = await fetch(`${base}/api/client_works/${work.id}/files`, {
        method: 'POST', headers: { Authorization: `Bearer ${rootToken}` }, body: form
    })
    assert.equal((await uploaded.json()).success, true)
    const dir = path.join(tmp, 'uploads', 'client_work_files')
    assert.equal(fs.readdirSync(dir).length, 1)

    await api('DELETE', `/api/clients/${client.id}`, { token: rootToken })
    // files are removed asynchronously
    for (let i = 0; i < 50 && fs.readdirSync(dir).length; i++) {
        await new Promise(resolve => setTimeout(resolve, 20))
    }
    assert.equal(fs.readdirSync(dir).length, 0)
})
