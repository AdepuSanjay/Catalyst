const express = require('express');
const router = express.Router();
const { verifyWebhookSignature } = require('../services/whatsappApi');
const { handleIncomingMessage } = require('../services/botEngine');

/**
 * GET /webhook — Meta WhatsApp Cloud API webhook verification
 */
router.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    console.log('[Webhook] Meta verification succeeded.');
    return res.status(200).send(challenge);
  }
  console.warn('[Webhook] Meta verification failed: token mismatch.');
  return res.sendStatus(403);
});

async function processWebhookPayload(body) {
  const entries = body?.entry || [];
  for (const entry of entries) {
    const changes = entry.changes || [];
    for (const change of changes) {
      const value = change.value || {};
      const messages = value.messages || [];
      const contacts = value.contacts || [];
      const contactMap = new Map(
        contacts.map((c) => [c.wa_id, c.profile?.name || ''])
      );

      for (const msg of messages) {
        const profileName = contactMap.get(msg.from) || '';
        await handleIncomingMessage(msg, profileName);
      }
    }
  }
}

/**
 * POST /webhook — Receive incoming WhatsApp messages & files.
 * On Vercel serverless, await processing before responding so the function isn't frozen mid-flight.
 */
router.post('/', async (req, res) => {
  const signature = req.headers['x-hub-signature-256'];
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));

  if (!verifyWebhookSignature(rawBody, signature)) {
    console.warn('[Webhook] Invalid X-Hub-Signature-256 header.');
    return res.sendStatus(403);
  }

  if (process.env.VERCEL) {
    try {
      await processWebhookPayload(req.body);
    } catch (err) {
      console.error('[Webhook] Serverless processing error:', err);
    }
    return res.sendStatus(200);
  }

  // On persistent servers, reply 200 immediately and process asynchronously
  res.sendStatus(200);
  setImmediate(() => {
    processWebhookPayload(req.body).catch((err) =>
      console.error('[Webhook] Async processing error:', err)
    );
  });
});

module.exports = router;
