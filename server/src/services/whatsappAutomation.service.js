import mongoose from 'mongoose';
import WhatsappNotification from '../models/WhatsappNotification.js';

export const TEMPLATE_CONFIG = {
  signup: { name: 'account_setup_new', count: 1 },
  consent: { name: 'consent_confirms', count: 1 },
  purchase: { name: 'purchase_confirmed', count: 1 },
  failure: { name: 'payment_unsucessful', count: 1 },
  expiry: { name: 'expiry_reminder', count: 1 },
  free_content: { name: 'free_content_request', count: 3 },
  callback: { name: 'request_call_back', count: 2 },
  admission: { name: 'admission_enquiry', count: 2 },
};

export const normalizeWhatsappPhone = value => {
  let phone = String(value || '').replace(/[\s()+-]/g, '');
  if (!/^[1-9]\d{8,14}$/.test(phone)) return '';
  if (phone.length === 10) phone = `91${phone}`;
  return phone;
};
export const cleanTemplateVariable = value => String(value ?? '').replace(/[\r\n\t,]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 512);
const enabled = () => process.env.WHATSAPP_AUTOMATION_ENABLED === 'true';
const templateName = kind => process.env[`BOTBIZ_TEMPLATE_${kind.toUpperCase()}`]?.trim() || TEMPLATE_CONFIG[kind]?.name;

export async function enqueueWhatsapp({ eventKey, kind, phone, variables, user = null, requireConsent = false, metadata = {} }) {
  if (!enabled()) return null;
  const config = TEMPLATE_CONFIG[kind];
  const recipient = normalizeWhatsappPhone(phone);
  const values = (variables || []).map(cleanTemplateVariable);
  if (!config || !recipient || values.length !== config.count || values.some(value => !value) || !eventKey) {
    throw new Error('Invalid WhatsApp notification parameters');
  }
  await WhatsappNotification.init();
  try {
    return await WhatsappNotification.findOneAndUpdate({ eventKey }, { $setOnInsert: {
      eventKey, template: templateName(kind), phone: recipient, variables: values,
      user, requireConsent, metadata: { ...metadata, kind },
    } }, { upsert: true, new: true });
  } catch (error) {
    if (error.code === 11000) return WhatsappNotification.findOne({ eventKey });
    throw error;
  }
}

export async function notifyAccountSetup(user) {
  if (!enabled() || user.role !== 'student' || !normalizeWhatsappPhone(user.phone)) return;
  const startsAt = Date.parse(process.env.WHATSAPP_AUTOMATION_START_AT || '');
  if (Number.isFinite(startsAt) && user.createdAt && new Date(user.createdAt).getTime() < startsAt) return;
  return enqueueWhatsapp({ eventKey: `signup:${user._id}`, kind: 'signup', phone: user.phone, variables: [user.name], user: user._id });
}

export async function notifyConsent(user) {
  if (!enabled() || !user.communicationConsent || !normalizeWhatsappPhone(user.phone)) return;
  return enqueueWhatsapp({
    eventKey: `consent:${user._id}:${new Date(user.communicationConsentUpdatedAt || user.updatedAt).toISOString()}`,
    kind: 'consent', phone: user.phone, variables: [user.name], user: user._id, requireConsent: true,
  });
}

export async function notifyPurchase(record, modelName = 'Payment') {
  if (!enabled() || !record?.student) return;
  const user = await mongoose.model('User').findById(record.student);
  if (!user?.isWhatsappVerified || !user.communicationConsent || !normalizeWhatsappPhone(user.phone)) return;
  const reference = record.razorpayPaymentId || record.paymentId || record.razorpayOrderId || record.checkoutGroupId || `${modelName}:${record._id}`;
  return enqueueWhatsapp({
    eventKey: `purchase:${reference}`, kind: 'purchase', phone: user.phone,
    variables: [user.name], user: user._id, requireConsent: true,
    metadata: { model: modelName, recordId: String(record._id) },
  });
}

export async function safelyNotify(operation) {
  if (!enabled()) return;
  try { await operation(); } catch {
    console.error('[WhatsApp automation] Could not save notification; the business action was retained');
  }
}

let templateCache = { expiresAt: 0, templates: [] };
export function resetWhatsappTemplateCache() { templateCache = { expiresAt: 0, templates: [] }; }
async function approvedTemplates(now) {
  if (templateCache.expiresAt > now.getTime()) return templateCache.templates;
  const base = new URL(process.env.BOTBIZ_API_URL || 'https://app.botbiz.io/api/workspace/v1/whatsapp/templates/send');
  const url = new URL('/api/workspace/v1/whatsapp/templates/list', base.origin);
  if (process.env.BOTBIZ_CHANNEL_ID) url.searchParams.set('channelId', process.env.BOTBIZ_CHANNEL_ID);
  const response = await fetch(url, { headers: { 'X-API-Key': process.env.BOTBIZ_API_KEY || '' }, redirect: 'error', signal: AbortSignal.timeout(15000) });
  const body = await response.json();
  if (!response.ok || body.success !== true || !Array.isArray(body.data)) throw new Error('template_lookup_failed');
  templateCache = { expiresAt: now.getTime() + 5 * 60000, templates: body.data };
  return body.data;
}

async function stillEligible(notification) {
  if (notification.user) {
    const user = await mongoose.model('User').findById(notification.user).lean();
    if (!user || user.isActive === false || normalizeWhatsappPhone(user.phone) !== notification.phone) return false;
    if (notification.requireConsent && (!user.communicationConsent || !user.isWhatsappVerified)) return false;
  }
  const { expiryModel, expiryId, expiryField, expiryAt } = notification.metadata || {};
  if (notification.metadata?.enrollmentId) {
    const enrollment = await mongoose.model('Enrollment').findById(notification.metadata.enrollmentId).lean();
    if (!enrollment || enrollment.isPaused || enrollment.paymentStatus !== 'paid' || String(enrollment.student) !== String(notification.user)) return false;
  }
  if (notification.metadata?.kind === 'failure' && notification.metadata.paymentOrderId) {
    const order = notification.metadata.paymentOrderId;
    for (const [model, filter] of [
      ['Payment', { status: 'paid' }], ['StoreOrder', { paymentStatus: { $in: ['paid', 'cod_collected'] } }],
      ['CoinPurchaseRequest', { status: 'approved' }],
    ]) {
      if (mongoose.models[model] && await mongoose.model(model).exists({ razorpayOrderId: order, ...filter })) return false;
    }
  }
  if (expiryModel) {
    const record = await mongoose.model(expiryModel).findById(expiryId).lean();
    if (!record || !record[expiryField] || new Date(record[expiryField]).toISOString() !== expiryAt || new Date(expiryAt) <= new Date()) return false;
    if (record.isPaused || record.accessGranted === false || (record.paymentStatus && !['paid', 'free', 'admin'].includes(record.paymentStatus))) return false;
  }
  return true;
}

export async function processNextWhatsapp(now = new Date()) {
  if (!enabled()) return null;
  await WhatsappNotification.updateMany({ status: 'sending', lockedAt: { $lt: new Date(now.getTime() - 5 * 60000) } }, { $set: { status: 'pending', lockedAt: null } });
  const item = await WhatsappNotification.findOneAndUpdate({ status: { $in: ['pending', 'blocked'] }, availableAt: { $lte: now } }, {
    $set: { status: 'sending', lockedAt: now },
  }, { sort: { availableAt: 1, createdAt: 1 }, new: true });
  if (!item) return null;
  try {
    if (!(await stillEligible(item))) {
      item.status = 'cancelled'; item.lastError = 'recipient_or_access_changed';
    } else {
      const templates = await approvedTemplates(now);
      const template = templates.find(row => row.name === item.template && row.status === 'APPROVED' && row.language === (process.env.BOTBIZ_TEMPLATE_LANGUAGE || 'en'));
      if (!template) {
        item.status = 'blocked'; item.lastError = 'template_not_approved'; item.availableAt = new Date(now.getTime() + 60 * 60000);
      } else {
        const variables = [...String(template.body || '').matchAll(/\{\{(\d+)\}\}/g)].map(match => Number(match[1]));
        if (Math.max(0, ...variables) !== item.variables.length) throw new Error('template_variable_mismatch');
        const response = await fetch(process.env.BOTBIZ_API_URL || 'https://app.botbiz.io/api/workspace/v1/whatsapp/templates/send', {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
          headers: { 'Content-Type': 'application/json', 'X-API-Key': process.env.BOTBIZ_API_KEY || '' },
          body: JSON.stringify({ channelId: process.env.BOTBIZ_CHANNEL_ID, to: item.phone, templateName: item.template, languageCode: template.language, variables: item.variables.join(',') }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || result?.success !== true || !result.data?.messages?.[0]?.id) {
          const error = new Error(`provider_http_${response.status}`);
          error.retryAfter = Number(response.headers.get('retry-after')) || 0;
          throw error;
        }
        item.status = 'sent'; item.messageId = result.data.messages[0].id; item.sentAt = now; item.lastError = '';
      }
    }
  } catch (error) {
    item.attempts += 1;
    item.lastError = /^(template_lookup_failed|template_variable_mismatch|provider_http_\d+)$/.test(error.message) ? error.message : 'provider_unavailable';
    item.status = item.attempts >= 8 ? 'failed' : 'pending';
    item.availableAt = new Date(now.getTime() + Math.max(error.retryAfter || 0, Math.min(3600, 30 * 2 ** item.attempts)) * 1000);
  }
  item.lockedAt = null;
  await item.save();
  return item;
}
