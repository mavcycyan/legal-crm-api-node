const required = ['JWT_SECRET']

required.forEach(name => {
    if (!process.env[name]) {
        throw new Error(`${name} is not set. Copy .env.example to .env and fill it in.`)
    }
})

module.exports = {
    port: Number(process.env.PORT) || 8000,
    db_file: process.env.DB_FILE || './db/database.sqlite',
    jwt_secret: process.env.JWT_SECRET,
    jwt_expires_in: process.env.JWT_EXPIRES_IN || '12h',
    cors_origins: (process.env.CORS_ORIGINS || 'http://localhost:4200').split(',').map(o => o.trim()),
    uploads_dir: process.env.UPLOADS_DIR || './uploads',
    app_url: process.env.APP_URL || `http://localhost:${Number(process.env.PORT) || 8000}`
}
