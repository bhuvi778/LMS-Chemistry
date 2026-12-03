import mongoose from 'mongoose';
import Enrollment from '../models/Enrollment.js';
import TestSeriesEnrollment from '../models/TestSeriesEnrollment.js';
import SkillSectionEnrollment from '../models/SkillSectionEnrollment.js';
import SkillModuleEnrollment from '../models/SkillModuleEnrollment.js';
import LmsMembership from '../models/LmsMembership.js';
import Course from '../models/Course.js';
import { enqueueWhatsapp, normalizeWhatsappPhone, processNextWhatsapp } from './whatsappAutomation.service.js';

export function expiryReminderWindow(now = new Date()) {
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const start = new Date(`${date}T00:00:00+05:30`).getTime() + 15 * 86400000;
  return { start: new Date(start), end: new Date(start + 86400000) };
}

export async function queueExpiryReminders(now = new Date()) {
  if (process.env.WHATSAPP_AUTOMATION_ENABLED !== 'true') return 0;
  const { start, end } = expiryReminderWindow(now);
  const sources = [
    [Enrollment, 'validUntil', { paymentStatus: 'paid', isPaused: { $ne: true }, paymentId: { $not: /_COMBO/ } }],
    [TestSeriesEnrollment, 'validUntil', { paymentStatus: 'paid', paymentId: { $not: /_COMBO/ } }],
    [SkillSectionEnrollment, 'validUntil', { accessGranted: true }],
    [SkillModuleEnrollment, 'validUntil', { accessGranted: true }],
    [LmsMembership, 'paidUntil', {}],
  ];
  let queued = 0;
  const queue = async (record, model, field, student, enrollmentId) => {
    const user = await mongoose.model('User').findById(student).lean();
    if (!user || user.isActive === false || !user.isWhatsappVerified || !user.communicationConsent || !normalizeWhatsappPhone(user.phone)) return;
    const expiryAt = new Date(record[field]).toISOString();
    await enqueueWhatsapp({
      eventKey: `expiry:${model.modelName}:${record._id}:${user._id}:${expiryAt}`, kind: 'expiry',
      phone: user.phone, variables: [user.name], user: user._id, requireConsent: true,
      metadata: { expiryModel: model.modelName, expiryId: String(record._id), expiryField: field, expiryAt, ...(enrollmentId && { enrollmentId: String(enrollmentId) }) },
    });
    queued += 1;
  };
  for (const [model, field, filter] of sources) {
    for await (const record of model.find({ ...filter, [field]: { $gte: start, $lt: end } }).lean().cursor()) {
      await queue(record, model, field, record.student);
    }
  }
  // Power batches can use their batch end date instead of per-enrollment validity.
  for await (const course of Course.find({ isPowerCourse: true, endDate: { $gte: start, $lt: end } }).lean().cursor()) {
    for await (const enrollment of Enrollment.find({ course: course._id, validUntil: null, paymentStatus: 'paid', isPaused: { $ne: true }, paymentId: { $not: /_COMBO/ } }).lean().cursor()) {
      await queue(course, Course, 'endDate', enrollment.student, enrollment._id);
    }
  }
  return queued;
}

export function startWhatsappScheduler() {
  if (process.env.WHATSAPP_AUTOMATION_ENABLED !== 'true') return;
  let busy = false;
  const deliver = async () => {
    if (busy) return;
    busy = true;
    try { await processNextWhatsapp(); } catch { console.error('[WhatsApp automation] Queue worker failed'); }
    finally { busy = false; }
  };
  const remind = () => queueExpiryReminders().catch(() => console.error('[WhatsApp automation] Expiry scan failed'));
  // 15 dispatches/minute leaves room below BotBiz's 20/minute messaging limit.
  const sender = setInterval(deliver, 4000);
  const initial = setTimeout(remind, 30000);
  const reminders = setInterval(remind, 60 * 60000);
  sender.unref?.(); initial.unref?.(); reminders.unref?.();
  return () => { clearInterval(sender); clearTimeout(initial); clearInterval(reminders); };
}
