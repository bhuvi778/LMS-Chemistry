import asyncHandler from 'express-async-handler';
import sanitizeHtml from 'sanitize-html';
import PeriodicElementContent from '../models/PeriodicElementContent.js';

const htmlOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'h2', 'h3', 'h4', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
  allowedAttributes: { a: ['href', 'target', 'rel'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: {
    a: (_tagName, attributes) => ({ tagName: 'a', attribs: { ...attributes, target: '_blank', rel: 'noopener noreferrer' } }),
  },
};

const cleanHtml = (value = '') => sanitizeHtml(String(value), htmlOptions);
const cleanText = (value = '', max = 500) => sanitizeHtml(String(value), { allowedTags: [], allowedAttributes: {} }).trim().slice(0, max);
const cleanImageUrl = (value = '') => {
  const raw = String(value).trim().slice(0, 2048);
  if (/^\/uploads\/images\/[a-zA-Z0-9._-]+$/.test(raw)) return raw;
  try {
    const parsed = new URL(raw);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : '';
  } catch {
    return '';
  }
};

const getAtomicNumber = (req, res) => {
  const atomicNumber = Number(req.params.atomicNumber);
  if (Number.isInteger(atomicNumber) && atomicNumber >= 1 && atomicNumber <= 118) return atomicNumber;
  res.status(400).json({ message: 'Atomic number must be between 1 and 118' });
  return null;
};

const normalizePayload = (body = {}) => ({
  examNotesHtml: cleanHtml(body.examNotesHtml),
  chemicals: (Array.isArray(body.chemicals) ? body.chemicals : []).slice(0, 60).map((item, index) => ({
    chemicalName: cleanText(item.chemicalName, 180),
    formula: cleanText(item.formula, 300),
    imageUrl: cleanImageUrl(item.imageUrl),
    examNoteHtml: cleanHtml(item.examNoteHtml),
    order: index,
    isActive: item.isActive !== false,
  })),
});

export const getPeriodicElementContent = asyncHandler(async (req, res) => {
  const atomicNumber = getAtomicNumber(req, res);
  if (!atomicNumber) return;
  const stored = await PeriodicElementContent.findOne({ atomicNumber }).select('-updatedBy').lean();
  if (!stored) return res.json({ atomicNumber, examNotesHtml: '', chemicals: [] });
  res.json({
    ...stored,
    chemicals: (stored.chemicals || []).filter((item) => item.isActive !== false).sort((a, b) => a.order - b.order),
  });
});

export const getAdminPeriodicElementContent = asyncHandler(async (req, res) => {
  const atomicNumber = getAtomicNumber(req, res);
  if (!atomicNumber) return;
  const stored = await PeriodicElementContent.findOne({ atomicNumber }).lean();
  res.json(stored || { atomicNumber, examNotesHtml: '', chemicals: [] });
});

export const savePeriodicElementContent = asyncHandler(async (req, res) => {
  const atomicNumber = getAtomicNumber(req, res);
  if (!atomicNumber) return;
  const normalized = normalizePayload(req.body);
  const incomplete = normalized.chemicals.find((item) => !item.chemicalName || !item.imageUrl);
  if (incomplete) return res.status(400).json({ message: 'Every chemical needs a name and a valid photo' });

  const saved = await PeriodicElementContent.findOneAndUpdate(
    { atomicNumber },
    { $set: { ...normalized, updatedBy: req.user._id } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json(saved);
});
