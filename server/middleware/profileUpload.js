const multer = require("multer");
const path = require("path");
const crypto = require("crypto");

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, "../uploads"));
    },
    filename: (req, file, cb) => {
        const name = crypto.randomUUID();
        cb(null, `avatar-${name}${path.extname(file.originalname).toLowerCase()}`);
    }
});

const profileUpload = multer({
    storage,
    limits: {
        fileSize: 2 * 1024 * 1024 // 2 MB limit
    },
    fileFilter: (req, file, cb) => {
        const allowedMimeTypes = ["image/jpeg", "image/jpg", "image/png"];
        const allowedExtensions = [".jpg", ".jpeg", ".png"];
        const ext = path.extname(file.originalname).toLowerCase();

        if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(ext)) {
            cb(null, true);
        } else {
            const err = new Error("Only JPG, JPEG, and PNG images are allowed");
            err.statusCode = 400;
            cb(err);
        }
    }
});

module.exports = profileUpload;
