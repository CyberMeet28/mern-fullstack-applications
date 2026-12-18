const multer = require("multer");
const path = require("path");

const ALLOWED_MIME = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
];
const ALLOWED_EXT = [".pdf", ".doc", ".docx"];

const resumeUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024 // 5 MB
    },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (ALLOWED_MIME.includes(file.mimetype) && ALLOWED_EXT.includes(ext)) {
            cb(null, true);
        } else {
            const err = new Error("Only PDF, DOC and DOCX resume files are allowed");
            err.statusCode = 400;
            cb(err);
        }
    }
});

module.exports = resumeUpload;
