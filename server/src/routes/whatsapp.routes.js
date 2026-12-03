import crypto from 'node:crypto';
import { Router } from 'express';
import asyncHandler from 'express-async-handler';
import { enqueueWhatsapp } from '../services/whatsappAutomation.service.js';

const router = Router();
router.post('/lead', asyncHandler(async (req, res) => {
  const secret = process.env.WHATSAPP_BRIDGE_SECRET;
  const timestamp = req.get('x-whatsapp-timestamp') || '';
  const signature = req.get('x-whatsapp-signature') || '';
  if (!secret || !/^\d+$/.test(timestamp) || Math.abs(Date.now() - Number(timestamp)) > 5 * 60000 || !/^[a-f0-9]{64}$/.test(signature)) {
    return res.status(401).json({ message: 'Invalid notification signature' });
  }
  const payload = req.rawBody || Buffer.from(JSON.stringify(req.body));
  const expected = crypto.createHmac('sha256', secret).update(`${timestamp}.`).update(payload).digest();
  if (!crypto.timingSafeEqual(expected, Buffer.from(signature, 'hex'))) return res.status(401).json({ message: 'Invalid notification signature' });
  const { kind, recordId, phone, variables } = req.body;
  if (!['free_content', 'callback', 'admission', 'consent'].includes(kind) || !/^[a-f0-9]{24}$/.test(recordId || '')) return res.status(400).json({ message: 'Invalid notification event' });
  let event;
  try { event = await enqueueWhatsapp({ eventKey: `website:${kind}:${recordId}`, kind, phone, variables, metadata: { websiteRecordId: recordId } }); }
  catch { return res.status(400).json({ message: 'Invalid notification parameters' }); }
  if (!event) return res.status(503).json({ message: 'Notifications are not enabled' });
  res.status(202).json({ queued: true, id: event._id });
}));
export default router;
