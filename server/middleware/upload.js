const multer = require("multer");
const path = require("path");
const crypto = require("crypto");

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, "../uploads"));
    },

    filename: (req, file, cb) => {
        const name = crypto.randomUUID();
        cb(null, name + path.extname(file.originalname).toLowerCase());
    }
});

const upload = multer({
    storage,

    limits: {
        fileSize: 5 * 1024 * 1024
    },

    fileFilter: (req, file, cb) => {
        const allowed = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        const extensions = [".jpg", ".jpeg", ".png", ".webp"];

        if (
            allowed.includes(file.mimetype) &&
            extensions.includes(path.extname(file.originalname).toLowerCase())
        ) {
            cb(null, true);
        } else {
            cb(new Error("Only JPG, PNG and WEBP images are allowed"));
        }
    }
});

module.exports = upload;