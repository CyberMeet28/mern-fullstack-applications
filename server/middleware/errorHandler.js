const multer = require("multer");

// Centralized Express error-handling middleware
const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    // Multer upload errors (size limit or unexpected file)
    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({
                message: "Uploaded file exceeds the maximum allowed size"
            });
        }
        return res.status(400).json({
            message: err.message || "File upload failed"
        });
    }

    // Mongoose schema validation errors
    if (err.name === "ValidationError") {
        const errors = {};
        const messages = [];

        for (const [field, detail] of Object.entries(err.errors || {})) {
            errors[field] = detail.message;
            messages.push(detail.message);
        }

        return res.status(400).json({
            message: messages[0] || "Validation failed",
            errors
        });
    }

    // Invalid MongoDB ObjectId format
    if (err.name === "CastError") {
        return res.status(400).json({
            message: `Invalid ${err.path || "identifier"} format`
        });
    }

    // Duplicate key error
    if (err.code === 11000) {
        const duplicateField = Object.keys(err.keyPattern || err.keyValue || {})[0] || "record";
        const friendly =
            duplicateField === "email"
                ? "A record with this email already exists"
                : duplicateField === "rollNumber"
                  ? "Roll number already exists"
                  : `Duplicate value for ${duplicateField}`;

        return res.status(409).json({
            message: friendly
        });
    }

    const statusCode = err.statusCode || err.status || 500;
    const message = err.message || "Internal server error";

    return res.status(statusCode).json({
        message,
        ...(err.errors ? { errors: err.errors } : {})
    });
};

module.exports = errorHandler;
