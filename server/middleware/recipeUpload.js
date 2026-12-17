const multer = require("multer");
const path = require("path");

const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_EXT = [".jpg", ".jpeg", ".png", ".webp"];

const recipeUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024 // 5 MB
    },
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (ALLOWED_MIME.includes(file.mimetype) && ALLOWED_EXT.includes(ext)) {
            cb(null, true);
        } else {
            const err = new Error("Only JPG, JPEG, PNG and WEBP images are allowed");
            err.statusCode = 400;
            cb(err);
        }
    }
});

module.exports = recipeUpload;
