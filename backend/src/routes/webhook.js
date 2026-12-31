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

/**
 * POST /webhook — Receive incoming WhatsApp messages & files.
 * Section 8: Verify X-Hub-Signature-256, reply 200 quickly, process asynchronously.
 */
router.post('/', (req, res) => {
  const signature = req.headers['x-hub-signature-256'];
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));

  if (!verifyWebhookSignature(rawBody, signature)) {
    console.warn('[Webhook] Invalid X-Hub-Signature-256 header.');
    return res.sendStatus(403);
  }

  // Reply 200 immediately so Meta does not retry due to timeout
  res.sendStatus(200);

  // Process webhook payload asynchronously
  setImmediate(async () => {
    try {
      const entries = req.body?.entry || [];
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
    } catch (err) {
      console.error('[Webhook] Async processing error:', err);
    }
  });
});

module.exports = router;
