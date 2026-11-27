const fs = require('fs')
const path = require('path')
const db = require('../db/connection')
const keys = require('../config/keys')
const { now } = require('../utils/dates')

// Files attached to client works, subscriber works and advocate works
const types = {
    client_works: { table: 'files_client_works', fk: 'client_work_id', dir: 'client_work_files' },
    subscriber_works: { table: 'files_subscriber_works', fk: 'subscriber_work_id', dir: 'subscriber_work_files' },
    advocates_works: { table: 'files_advocate_works', fk: 'advocate_work_id', dir: 'advocate_work_files' }
}

function config(type) {
    return types[type]
}

function publicView(file) {
    return {
        id: file.id,
        file_name: file.file_name,
        file_url: `${keys.app_url}/storage/${file.file_path}`
    }
}

function list(type, workId) {
    const cfg = config(type)
    return db.prepare(`SELECT * FROM ${cfg.table} WHERE ${cfg.fk} = ? ORDER BY id`).all(workId).map(publicView)
}

function add(type, workId, fileName, filePath) {
    const cfg = config(type)
    db.prepare(`INSERT INTO ${cfg.table} (file_name, file_path, ${cfg.fk}, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`)
        .run(fileName, filePath, workId, now(), now())
}

function find(type, id) {
    return db.prepare(`SELECT * FROM ${config(type).table} WHERE id = ?`).get(id)
}

function removeFromDisk(file) {
    const full = path.resolve(keys.uploads_dir, file.file_path)
    fs.rm(full, { force: true }, () => {})
}

function remove(type, id) {
    const file = find(type, id)
    if (file) {
        db.prepare(`DELETE FROM ${config(type).table} WHERE id = ?`).run(id)
        removeFromDisk(file)
    }
    return file
}

function removeForWork(type, workId) {
    const cfg = config(type)
    db.prepare(`SELECT * FROM ${cfg.table} WHERE ${cfg.fk} = ?`).all(workId).forEach(file => {
        db.prepare(`DELETE FROM ${cfg.table} WHERE id = ?`).run(file.id)
        removeFromDisk(file)
    })
}

module.exports = { types, config, list, add, find, remove, removeForWork }
