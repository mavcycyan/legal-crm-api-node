const Files = require('../model/Files')
const { ServiceError, ValidationError } = require('../utils/errors')

// type is client_works, subscriber_works or advocates_works

function getFiles(type, workId) {
    return Files.list(type, workId)
}

// `file` is already saved to disk by middleware/upload.js
function addFile(type, workId, file) {
    if (!file) {
        throw new ValidationError({ file: ['The file field is required.'] })
    }
    // multer gives latin1 names; restore UTF-8 for Cyrillic file names
    const fileName = Buffer.from(file.originalname, 'latin1').toString('utf8')
    Files.add(type, workId, fileName, `${Files.config(type).dir}/${file.filename}`)

    return { fileName, files: Files.list(type, workId) }
}

function deleteFile(type, workId, fileId) {
    const file = Files.remove(type, fileId)
    if (!file) {
        throw new ServiceError('Файл не знайдено.')
    }
    return { fileName: file.file_name, files: Files.list(type, workId) }
}

module.exports = { getFiles, addFile, deleteFile }
