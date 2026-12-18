const cloudinary = require("cloudinary").v2;

const isCloudinaryConfigured = () => {
    return Boolean(
        process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
    );
};

if (isCloudinaryConfigured()) {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
    });
}

const uploadBufferToCloudinary = (buffer, folder = "mern-recipes") => {
    if (!isCloudinaryConfigured()) {
        const err = new Error(
            "Cloudinary credentials are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env."
        );
        err.statusCode = 503;
        return Promise.reject(err);
    }

    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { folder, resource_type: "image" },
            (error, result) => {
                if (error) return reject(error);
                resolve({
                    url: result.secure_url,
                    publicId: result.public_id
                });
            }
        );
        stream.end(buffer);
    });
};

const deleteFromCloudinary = async (publicId, resourceType = "image") => {
    if (!publicId || !isCloudinaryConfigured()) return;
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
};

const uploadPrivateResumeToCloudinary = (buffer, originalName) => {
    if (!isCloudinaryConfigured()) {
        const err = new Error(
            "Cloudinary credentials are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env."
        );
        err.statusCode = 503;
        return Promise.reject(err);
    }

    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "mern-resumes",
                resource_type: "raw",
                type: "authenticated",
                use_filename: true,
                unique_filename: true,
                filename_override: originalName
            },
            (error, result) => {
                if (error) return reject(error);
                resolve({
                    url: result.secure_url,
                    publicId: result.public_id
                });
            }
        );
        stream.end(buffer);
    });
};

const getSignedPrivateUrl = (publicId) => {
    if (!publicId || !isCloudinaryConfigured()) return null;
    const expiresAt = Math.floor(Date.now() / 1000) + 300; // 5 minutes
    return cloudinary.url(publicId, {
        resource_type: "raw",
        type: "authenticated",
        sign_url: true,
        expires_at: expiresAt
    });
};

module.exports = {
    isCloudinaryConfigured,
    uploadBufferToCloudinary,
    deleteFromCloudinary,
    uploadPrivateResumeToCloudinary,
    getSignedPrivateUrl
};
