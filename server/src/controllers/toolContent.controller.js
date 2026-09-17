import asyncHandler from 'express-async-handler';
import sanitizeHtml from 'sanitize-html';
import ToolContent from '../models/ToolContent.js';

const TOOL_KEYS = new Set(['temperature', 'mole-calculators']);

const DEFAULT_CONTENT = {
  temperature: {
    formulas: [
      { title: 'Celsius to Fahrenheit', expression: '°F = (°C × 9/5) + 32', descriptionHtml: '<p>Multiply the Celsius value by <strong>9/5</strong>, then add <strong>32</strong>.</p>' },
      { title: 'Fahrenheit to Celsius', expression: '°C = (°F − 32) × 5/9', descriptionHtml: '<p>Subtract <strong>32</strong> from the Fahrenheit value, then multiply by <strong>5/9</strong>.</p>' },
    ],
    examples: [
      { title: 'Convert room temperature', summary: 'Convert 25 °C into Fahrenheit.', contentHtml: '<p><strong>Step 1:</strong> 25 × 9/5 = 45</p><p><strong>Step 2:</strong> 45 + 32 = 77</p><p>Therefore, <strong>25 °C = 77 °F</strong>.</p>', media: [] },
      { title: 'Convert body temperature', summary: 'Convert 98.6 °F into Celsius.', contentHtml: '<p><strong>Step 1:</strong> 98.6 − 32 = 66.6</p><p><strong>Step 2:</strong> 66.6 × 5/9 = 37</p><p>Therefore, <strong>98.6 °F = 37 °C</strong>.</p>', media: [] },
    ],
    faqs: [
      { question: 'At what temperature are Celsius and Fahrenheit equal?', answerHtml: '<p>Both scales show the same numerical value at <strong>−40 degrees</strong>: −40 °C = −40 °F.</p>' },
      { question: 'Why is 32 added in the Celsius to Fahrenheit formula?', answerHtml: '<p>The Fahrenheit scale sets water’s freezing point at 32 °F, while the Celsius scale sets it at 0 °C. The offset aligns the two scales.</p>' },
      { question: 'Can I enter negative temperatures?', answerHtml: '<p>Yes. The converter supports positive, negative, and decimal temperature values in either field.</p>' },
    ],
  },
  'mole-calculators': {
    formulas: [
      { title: 'Mass to moles', expression: 'n = m ÷ M', descriptionHtml: '<p>Divide the sample mass <strong>m</strong> by its molar mass <strong>M</strong>.</p>' },
      { title: 'Moles to mass', expression: 'm = n × M', descriptionHtml: '<p>Multiply the amount in moles <strong>n</strong> by molar mass <strong>M</strong>.</p>' },
      { title: 'Particles to moles', expression: 'n = N ÷ Nₐ', descriptionHtml: '<p>Divide the number of particles <strong>N</strong> by Avogadro’s constant <strong>Nₐ = 6.02214076 × 10²³ mol⁻¹</strong>.</p>' },
      { title: 'Molarity', expression: 'M = n ÷ V', descriptionHtml: '<p>Divide moles of solute <strong>n</strong> by solution volume <strong>V</strong> in litres.</p>' },
    ],
    examples: [
      { title: 'Water: mass to moles', summary: 'Find the moles in 18 g of water.', contentHtml: '<p>Molar mass of H₂O = 18.015 g/mol.</p><p>n = 18 ÷ 18.015 = <strong>0.999 mol</strong> (approximately 1 mol).</p>', media: [] },
      { title: 'Sodium chloride: moles to mass', summary: 'Find the mass of 2 mol NaCl.', contentHtml: '<p>Molar mass of NaCl = 58.44 g/mol.</p><p>m = 2 × 58.44 = <strong>116.88 g</strong>.</p>', media: [] },
      { title: 'Calculate molarity', summary: '0.5 mol solute dissolved to make 2 L solution.', contentHtml: '<p>M = 0.5 ÷ 2 = <strong>0.25 mol/L</strong>.</p>', media: [] },
    ],
    faqs: [
      { question: 'What is one mole?', answerHtml: '<p>One mole contains exactly <strong>6.02214076 × 10²³</strong> specified elementary entities.</p>' },
      { question: 'What units should molar mass use?', answerHtml: '<p>Enter molar mass in <strong>grams per mole (g/mol)</strong>.</p>' },
      { question: 'Which volume unit is used for molarity?', answerHtml: '<p>Use <strong>litres (L)</strong>. Convert millilitres to litres by dividing by 1000 before calculating.</p>' },
      { question: 'Can zero be used as molar mass or volume?', answerHtml: '<p>No. Division by zero is undefined, so molar mass and solution volume must be greater than zero.</p>' },
    ],
  },
};

const htmlOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'h2', 'h3', 'h4', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
  allowedAttributes: { a: ['href', 'target', 'rel'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: {
    a: (_tagName, attribs) => ({ tagName: 'a', attribs: { ...attribs, target: '_blank', rel: 'noopener noreferrer' } }),
  },
};

const cleanHtml = (value = '') => sanitizeHtml(String(value), htmlOptions);
const cleanText = (value = '', max = 500) => sanitizeHtml(String(value), { allowedTags: [], allowedAttributes: {} }).trim().slice(0, max);
const cleanMediaUrl = (value = '') => {
  const raw = String(value).trim().slice(0, 2048);
  if (/^\/uploads\/(images|videos)\/[a-zA-Z0-9._-]+$/.test(raw)) return raw;
  try {
    const parsed = new URL(raw);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : '';
  } catch {
    return '';
  }
};

const normalizeContent = (body = {}) => ({
  formulas: (Array.isArray(body.formulas) ? body.formulas : []).slice(0, 50).map((item, index) => ({
    title: cleanText(item.title, 160),
    expression: cleanText(item.expression, 500),
    descriptionHtml: cleanHtml(item.descriptionHtml),
    order: index,
    isActive: item.isActive !== false,
  })),
  examples: (Array.isArray(body.examples) ? body.examples : []).slice(0, 50).map((item, index) => ({
    title: cleanText(item.title, 180),
    summary: cleanText(item.summary, 500),
    contentHtml: cleanHtml(item.contentHtml),
    media: (Array.isArray(item.media) ? item.media : []).slice(0, 20).map((media, mediaIndex) => ({
      type: media.type === 'video' ? 'video' : 'image',
      url: cleanMediaUrl(media.url),
      caption: cleanText(media.caption, 300),
      order: mediaIndex,
    })).filter((media) => media.url),
    order: index,
    isActive: item.isActive !== false,
  })),
  faqs: (Array.isArray(body.faqs) ? body.faqs : []).slice(0, 100).map((item, index) => ({
    question: cleanText(item.question, 300),
    answerHtml: cleanHtml(item.answerHtml),
    order: index,
    isActive: item.isActive !== false,
  })),
});

const defaultsFor = (tool) => ({
  tool,
  formulas: (DEFAULT_CONTENT[tool]?.formulas || []).map((item, order) => ({ ...item, order, isActive: true })),
  examples: (DEFAULT_CONTENT[tool]?.examples || []).map((item, order) => ({ ...item, order, isActive: true })),
  faqs: (DEFAULT_CONTENT[tool]?.faqs || []).map((item, order) => ({ ...item, order, isActive: true })),
});

const assertTool = (req, res) => {
  if (TOOL_KEYS.has(req.params.tool)) return true;
  res.status(404).json({ message: 'Tool content not found' });
  return false;
};

export const getToolContent = asyncHandler(async (req, res) => {
  if (!assertTool(req, res)) return;
  const stored = await ToolContent.findOne({ tool: req.params.tool }).lean();
  const content = stored || defaultsFor(req.params.tool);
  res.json({
    ...content,
    formulas: (content.formulas || []).filter((item) => item.isActive !== false).sort((a, b) => a.order - b.order),
    examples: (content.examples || []).filter((item) => item.isActive !== false).sort((a, b) => a.order - b.order),
    faqs: (content.faqs || []).filter((item) => item.isActive !== false).sort((a, b) => a.order - b.order),
  });
});

export const getAdminToolContent = asyncHandler(async (req, res) => {
  if (!assertTool(req, res)) return;
  const stored = await ToolContent.findOne({ tool: req.params.tool }).lean();
  res.json(stored || defaultsFor(req.params.tool));
});

export const saveToolContent = asyncHandler(async (req, res) => {
  if (!assertTool(req, res)) return;
  const normalized = normalizeContent(req.body);
  const saved = await ToolContent.findOneAndUpdate(
    { tool: req.params.tool },
    { $set: { ...normalized, updatedBy: req.user._id } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json(saved);
});
