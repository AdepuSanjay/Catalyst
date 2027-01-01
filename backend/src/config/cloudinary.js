const { v2: cloudinary } = require('cloudinary');

function configureCloudinary() {
  cloudinary.config({
    cloud_name: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
    api_key: (process.env.CLOUDINARY_API_KEY || '').trim(),
    api_secret: (process.env.CLOUDINARY_API_SECRET || '').trim(),
    secure: true,
  });
}

/**
 * Upload a Buffer to Cloudinary using private/authenticated delivery under
 * <academicYear>/<department>/<activityId>/
 */
function uploadPrivateBuffer({ buffer, folder, fileName, mimeType }) {
  return new Promise((resolve, reject) => {
    const resourceType = mimeType && mimeType.startsWith('image/') ? 'image' : 'raw';
    const sanitizedName = (fileName || 'evidence')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 80);

    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: `${Date.now()}_${sanitizedName}`,
        resource_type: resourceType,
        type: 'authenticated',
        overwrite: false,
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          cloudinaryId: result.public_id,
          resourceType: result.resource_type,
          format: result.format || '',
          bytes: result.bytes || buffer.length,
        });
      }
    );

    stream.end(buffer);
  });
}

/**
 * Generate a short-lived signed URL for authenticated Cloudinary assets.
 */
function getSignedEvidenceUrl({ cloudinaryId, resourceType = 'image', format }) {
  const ttlSeconds = parseInt(process.env.CLOUDINARY_SIGNED_URL_TTL_SECONDS || '900', 10);
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;

  const options = {
    resource_type: resourceType,
    type: 'authenticated',
    sign_url: true,
    secure: true,
    expires_at: expiresAt,
  };
  if (format && resourceType === 'image') {
    options.format = format;
  }
  return cloudinary.url(cloudinaryId, options);
}

module.exports = {
  cloudinary,
  configureCloudinary,
  uploadPrivateBuffer,
  getSignedEvidenceUrl,
};
