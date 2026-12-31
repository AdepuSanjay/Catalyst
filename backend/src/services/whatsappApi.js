const crypto = require('crypto');
const axios = require('axios');

function getGraphBaseUrl() {
  const version = process.env.WHATSAPP_API_VERSION || 'v21.0';
  const base = (process.env.WHATSAPP_API_BASE_URL || 'https://graph.facebook.com').replace(/\/$/, '');
  return `${base}/${version}`;
}

function getAuthHeaders() {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  if (!token) {
    throw new Error('WHATSAPP_ACCESS_TOKEN is not configured.');
  }
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

/**
 * Verify Meta X-Hub-Signature-256 HMAC header against raw request body Buffer.
 */
function verifyWebhookSignature(rawBodyBuffer, signatureHeader) {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    console.warn('[WhatsApp] WHATSAPP_APP_SECRET not set — rejecting unsigned webhook in production.');
    return process.env.NODE_ENV !== 'production';
  }
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }

  const receivedSig = signatureHeader.slice(7);
  const expectedSig = crypto
    .createHmac('sha256', appSecret)
    .update(rawBodyBuffer)
    .digest('hex');

  const receivedBuf = Buffer.from(receivedSig, 'hex');
  const expectedBuf = Buffer.from(expectedSig, 'hex');
  if (receivedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(receivedBuf, expectedBuf);
}

async function sendPayload(payload) {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!phoneNumberId) {
    throw new Error('WHATSAPP_PHONE_NUMBER_ID is not configured.');
  }
  const url = `${getGraphBaseUrl()}/${phoneNumberId}/messages`;
  const response = await axios.post(url, payload, {
    headers: getAuthHeaders(),
    timeout: 15000,
  });
  return response.data;
}

async function sendText(to, body) {
  return sendPayload({
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'text',
    text: { preview_url: false, body: String(body).slice(0, 4096) },
  });
}

/**
 * WhatsApp interactive reply buttons (max 3 buttons, max 20 chars per title).
 */
async function sendReplyButtons(to, bodyText, buttons) {
  const safeButtons = buttons.slice(0, 3).map((b) => ({
    type: 'reply',
    reply: {
      id: String(b.id).slice(0, 256),
      title: String(b.title).slice(0, 20),
    },
  }));

  return sendPayload({
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: String(bodyText).slice(0, 1024) },
      action: { buttons: safeButtons },
    },
  });
}

/**
 * WhatsApp interactive list menu (max 10 rows total per WhatsApp Cloud API rules).
 */
async function sendListMenu(to, bodyText, buttonLabel, sectionTitle, rows) {
  const safeRows = rows.slice(0, 10).map((r) => ({
    id: String(r.id).slice(0, 200),
    title: String(r.title).slice(0, 24),
    description: r.description ? String(r.description).slice(0, 72) : undefined,
  }));

  return sendPayload({
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: String(bodyText).slice(0, 1024) },
      action: {
        button: String(buttonLabel || 'Select').slice(0, 20),
        sections: [
          {
            title: String(sectionTitle || 'Options').slice(0, 24),
            rows: safeRows,
          },
        ],
      },
    },
  });
}

/**
 * Send a Meta-approved template message (required outside the 24-hour customer service window).
 */
async function sendTemplateMessage(to, templateName, bodyParams = []) {
  const name = templateName || process.env.WHATSAPP_TEMPLATE_REMINDER;
  const languageCode = process.env.WHATSAPP_TEMPLATE_LANG || 'en';

  const components =
    bodyParams.length > 0
      ? [
          {
            type: 'body',
            parameters: bodyParams.map((text) => ({
              type: 'text',
              text: String(text),
            })),
          },
        ]
      : [];

  return sendPayload({
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name,
      language: { code: languageCode },
      components,
    },
  });
}

/**
 * Two-step Meta Cloud API media download:
 * 1. Fetch temporary download URL using mediaId
 * 2. Download binary buffer with Bearer access token
 */
async function downloadMedia(mediaId) {
  const metaRes = await axios.get(`${getGraphBaseUrl()}/${mediaId}`, {
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}` },
    timeout: 15000,
  });

  const { url, mime_type: mimeType, file_size: fileSize } = metaRes.data;
  const maxMb = parseInt(process.env.WHATSAPP_MAX_FILE_MB || '16', 10);
  if (fileSize && fileSize > maxMb * 1024 * 1024) {
    throw new Error(`File exceeds ${maxMb}MB size limit.`);
  }

  const binRes = await axios.get(url, {
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}` },
    responseType: 'arraybuffer',
    timeout: 30000,
  });

  return {
    buffer: Buffer.from(binRes.data),
    mimeType: mimeType || 'application/octet-stream',
    fileSize: fileSize || binRes.data.byteLength,
  };
}

module.exports = {
  verifyWebhookSignature,
  sendText,
  sendReplyButtons,
  sendListMenu,
  sendTemplateMessage,
  downloadMedia,
};
