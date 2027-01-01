const crypto = require('crypto');
const axios = require('axios');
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

/**
 * Diagnostic helper to test Cloudinary upload from the web and log exact raw
 * error details in Vercel logs without exposing secrets.
 */
async function runCloudinaryDiagnostics() {
  const rawCloudName = process.env.CLOUDINARY_CLOUD_NAME || '';
  const rawApiKey = process.env.CLOUDINARY_API_KEY || '';
  const rawApiSecret = process.env.CLOUDINARY_API_SECRET || '';

  const cloudName = rawCloudName.trim();
  const apiKey = rawApiKey.trim();
  const apiSecret = rawApiSecret.trim();

  configureCloudinary();

  const tinyPngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  const tinyPngBuffer = Buffer.from(tinyPngBase64, 'base64');

  const envCheck = {
    cloudName: cloudName || '(missing)',
    apiKeyPreview: apiKey ? `${apiKey.slice(0, 4)}...(${apiKey.length} chars)` : '(missing)',
    hasApiSecret: Boolean(apiSecret),
    apiSecretLength: apiSecret.length,
    hasCloudinaryUrlEnv: Boolean(process.env.CLOUDINARY_URL),
    hadWhitespace:
      rawCloudName !== cloudName || rawApiKey !== apiKey || rawApiSecret !== apiSecret,
  };

  async function testSdkUpload(deliveryType) {
    try {
      const uploaded = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: 'catalyst_debug_test',
            public_id: `diag_${deliveryType}_${Date.now()}`,
            resource_type: 'image',
            type: deliveryType,
          },
          (err, result) => {
            if (err) return reject(err);
            return resolve(result);
          }
        );
        stream.end(tinyPngBuffer);
      });

      // Clean up test asset immediately
      try {
        await cloudinary.uploader.destroy(uploaded.public_id, {
          resource_type: 'image',
          type: deliveryType,
        });
      } catch (_cleanupErr) {
        // Ignore cleanup errors
      }

      return { ok: true, publicId: uploaded.public_id, type: deliveryType };
    } catch (err) {
      return {
        ok: false,
        type: deliveryType,
        http_code: err.http_code || null,
        name: err.name || null,
        message: err.message || String(err),
      };
    }
  }

  async function testRawRestUpload() {
    if (!cloudName || !apiKey || !apiSecret) {
      return { ok: false, error: 'Missing CLOUDINARY_CLOUD_NAME, API_KEY, or API_SECRET' };
    }
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'catalyst_debug_test';
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

    const form = new URLSearchParams();
    form.append('file', `data:image/png;base64,${tinyPngBase64}`);
    form.append('api_key', apiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', folder);
    form.append('signature', signature);

    try {
      const resp = await axios.post(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
        form.toString(),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          validateStatus: () => true,
        }
      );

      if (resp.status >= 200 && resp.status < 300 && resp.data && resp.data.public_id) {
        try {
          await cloudinary.uploader.destroy(resp.data.public_id, {
            resource_type: 'image',
            type: 'upload',
          });
        } catch (_cleanupErr) {
          // Ignore cleanup errors
        }
        return { ok: true, status: resp.status, publicId: resp.data.public_id };
      }

      return {
        ok: false,
        status: resp.status,
        xCldError: resp.headers?.['x-cld-error'] || null,
        body: resp.data,
      };
    } catch (err) {
      return { ok: false, message: err.message };
    }
  }

  const [sdkAuthenticated, sdkUpload, rawRestUpload] = await Promise.all([
    testSdkUpload('authenticated'),
    testSdkUpload('upload'),
    testRawRestUpload(),
  ]);

  const report = {
    timestamp: new Date().toISOString(),
    envCheck,
    sdkAuthenticated,
    sdkUpload,
    rawRestUpload,
  };

  console.log('[CloudinaryTest]', JSON.stringify(report));
  return report;
}

module.exports = {
  cloudinary,
  configureCloudinary,
  uploadPrivateBuffer,
  getSignedEvidenceUrl,
  runCloudinaryDiagnostics,
};
