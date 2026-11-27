const Files = require('../model/Files')
const { sendResponse, sendError } = require('../utils/response')

// :type is client_works, subscriber_works or advocates_works (taken from the URL)

module.exports.getFiles = async function(req, res) {
    sendResponse(res, Files.list(req.params.type, req.params.id), 'Files returned successfully')
}

module.exports.upload = async function(req, res) {
    if (!req.file) {
        return sendError(res, 'Validation Error.', { file: ['The file field is required.'] })
    }
    const cfg = Files.config(req.params.type)
    // multer gives latin1 names; restore UTF-8 for Cyrillic file names
    const originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8')
    Files.add(req.params.type, req.params.id, originalName, `${cfg.dir}/${req.file.filename}`)

    sendResponse(res, Files.list(req.params.type, req.params.id), `Файл ${originalName} додано успішно`)
}

module.exports.deleteFile = async function(req, res) {
    const file = Files.remove(req.params.type, req.params.fileId)
    if (!file) {
        return sendError(res, 'Файл не знайдено.')
    }
    sendResponse(res, Files.list(req.params.type, req.params.id), `Файл "${file.file_name}" видалено успішно.`)
}
