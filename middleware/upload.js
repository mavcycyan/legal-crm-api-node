const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const multer = require('multer')
const keys = require('../config/keys')
const Files = require('../model/Files')

// Saves the uploaded file to uploads/<type dir>/ under a random name (20 MB max, like the original API)
const storage = multer.diskStorage({
    destination(req, file, cb) {
        const cfg = Files.config(req.params.type)
        const dir = path.resolve(keys.uploads_dir, cfg.dir)
        fs.mkdirSync(dir, { recursive: true })
        cb(null, dir)
    },
    filename(req, file, cb) {
        cb(null, crypto.randomBytes(16).toString('hex') + path.extname(file.originalname).toLowerCase())
    }
})

module.exports = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } }).single('file')
