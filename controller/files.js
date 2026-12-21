const filesService = require('../service/files')
const { sendResponse } = require('../utils/response')

// :type is client_works, subscriber_works or advocates_works (taken from the URL)

module.exports.getFiles = async function(req, res) {
    sendResponse(res, filesService.getFiles(req.params.type, req.params.id), 'Files returned successfully')
}

module.exports.upload = async function(req, res) {
    const { fileName, files } = filesService.addFile(req.params.type, req.params.id, req.file)
    sendResponse(res, files, `Файл ${fileName} додано успішно`)
}

module.exports.deleteFile = async function(req, res) {
    const { fileName, files } = filesService.deleteFile(req.params.type, req.params.id, req.params.fileId)
    sendResponse(res, files, `Файл "${fileName}" видалено успішно.`)
}
