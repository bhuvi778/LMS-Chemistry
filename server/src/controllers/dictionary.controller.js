import asyncHandler from 'express-async-handler';
import sanitizeHtml from 'sanitize-html';
import DictionaryTerm from '../models/DictionaryTerm.js';

const htmlOptions = {
  allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'ul', 'ol', 'li', 'blockquote', 'code', 'pre', 'h2', 'h3', 'h4', 'a', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
  allowedAttributes: { a: ['href', 'target', 'rel'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: { a: (_tagName, attributes) => ({ tagName: 'a', attribs: { ...attributes, target: '_blank', rel: 'noopener noreferrer' } }) },
};

const cleanHtml = (value = '') => sanitizeHtml(String(value), htmlOptions);
const cleanText = (value = '', max = 500) => sanitizeHtml(String(value), { allowedTags: [], allowedAttributes: {} }).trim().slice(0, max);
const cleanList = (value, maxItems = 20, maxLength = 160) => (Array.isArray(value) ? value : [])
  .map((item) => cleanText(item, maxLength))
  .filter(Boolean)
  .slice(0, maxItems);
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

const cleanExternalUrl = (value = '') => {
  const raw = String(value).trim().slice(0, 2048);
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
};

const cleanYouTubeUrl = (value = '') => {
  const raw = String(value).trim().slice(0, 2048);
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    let videoId = '';
    if (host === 'youtu.be') videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      videoId = parsed.searchParams.get('v') || parsed.pathname.match(/^\/(?:embed|shorts)\/([\w-]{11})/)?.[1] || '';
    }
    return /^[\w-]{11}$/.test(videoId) ? `https://www.youtube.com/watch?v=${videoId}` : '';
  } catch {
    return '';
  }
};

const uniqueList = (items) => [...new Map(items.map((item) => [item.toLocaleLowerCase('en'), item])).values()];

const normalizePayload = (body = {}) => ({
  term: cleanText(body.term, 160),
  pronunciation: cleanText(body.pronunciation, 200),
  category: cleanText(body.category, 100) || 'General Chemistry',
  definitionHtml: cleanHtml(body.definitionHtml),
  exampleHtml: cleanHtml(body.exampleHtml),
  formula: cleanText(body.formula, 500),
  videoUrl: cleanYouTubeUrl(body.videoUrl),
  aliases: uniqueList(cleanList(body.aliases, 20, 120)),
  relatedTerms: uniqueList(cleanList(body.relatedTerms, 20, 160)),
  tags: uniqueList(cleanList(body.tags, 30, 60)),
  keyFacts: uniqueList(cleanList(body.keyFacts, 20, 500)),
  faqs: (Array.isArray(body.faqs) ? body.faqs : []).slice(0, 20).map((faq) => ({
    question: cleanText(faq.question, 500),
    answerHtml: cleanHtml(faq.answerHtml),
  })).filter((faq) => faq.question && faq.answerHtml),
  references: (Array.isArray(body.references) ? body.references : []).slice(0, 15).map((reference) => ({
    title: cleanText(reference.title, 300),
    url: cleanExternalUrl(reference.url),
  })).filter((reference) => reference.title && reference.url),
  media: (Array.isArray(body.media) ? body.media : []).slice(0, 10).map((media) => ({
    type: media.type === 'video' ? 'video' : 'image',
    url: cleanMediaUrl(media.url),
    caption: cleanText(media.caption, 300),
  })).filter((media) => media.url),
  isActive: body.isActive !== false,
  isVerified: body.isVerified === true,
});

const validateStructuredPayload = (body, payload) => {
  if (String(body.videoUrl || '').trim() && !payload.videoUrl) return 'Enter a valid YouTube video link';
  const incompleteFaq = (Array.isArray(body.faqs) ? body.faqs : []).find((faq) => !cleanText(faq.question, 500) || !cleanHtml(faq.answerHtml));
  if (incompleteFaq) return 'Every FAQ needs both a question and an answer';
  const invalidReference = (Array.isArray(body.references) ? body.references : []).find((reference) => !cleanText(reference.title, 300) || !cleanExternalUrl(reference.url));
  if (invalidReference) return 'Every reference needs a title and a secure HTTPS URL';
  return '';
};

const DEFAULT_TERMS = [
  ['Acid', 'A substance that donates H⁺ ions or accepts an electron pair.', 'Acids & Bases'],
  ['Activation energy', 'The minimum energy required for a chemical reaction to begin.', 'Chemical Reactions'],
  ['Anion', 'A negatively charged ion formed by gaining electrons.', 'Atomic Structure'],
  ['Atom', 'The smallest unit of an element that retains its chemical properties.', 'Atomic Structure'],
  ['Avogadro constant', 'The number of particles in one mole: 6.02214076 × 10²³.', 'Stoichiometry'],
  ['Base', 'A substance that accepts H⁺ ions or donates an electron pair.', 'Acids & Bases'],
  ['Buffer', 'A solution that resists a change in pH when small amounts of acid or base are added.', 'Solutions'],
  ['Catalyst', 'A substance that increases reaction rate without being permanently consumed.', 'Chemical Reactions'],
  ['Cation', 'A positively charged ion formed by losing electrons.', 'Atomic Structure'],
  ['Chemical bond', 'The attractive force that holds atoms or ions together.', 'Chemical Bonding'],
  ['Concentration', 'The amount of solute present in a given amount of solution.', 'Solutions'],
  ['Covalent bond', 'A chemical bond formed when atoms share electron pairs.', 'Chemical Bonding'],
  ['Electrolyte', 'A substance that produces mobile ions when dissolved or molten and conducts electricity.', 'Solutions'],
  ['Electron', 'A negatively charged subatomic particle found outside the atomic nucleus.', 'Atomic Structure'],
  ['Electronegativity', 'An atom’s tendency to attract shared electrons in a chemical bond.', 'Chemical Bonding'],
  ['Element', 'A pure substance made of atoms with the same atomic number.', 'Fundamentals'],
  ['Empirical formula', 'The simplest whole-number ratio of atoms in a compound.', 'Stoichiometry'],
  ['Endothermic reaction', 'A reaction that absorbs heat from its surroundings.', 'Thermochemistry'],
  ['Enthalpy', 'A thermodynamic quantity equal to the total heat content of a system at constant pressure.', 'Thermochemistry'],
  ['Equilibrium', 'A dynamic state in which forward and reverse reaction rates are equal.', 'Chemical Reactions'],
  ['Exothermic reaction', 'A reaction that releases heat to its surroundings.', 'Thermochemistry'],
  ['Half-life', 'The time required for half of a reactant or radioactive sample to be consumed or decay.', 'Nuclear Chemistry'],
  ['Ion', 'An atom or molecule with a net electric charge.', 'Atomic Structure'],
  ['Ionic bond', 'Electrostatic attraction between oppositely charged ions.', 'Chemical Bonding'],
  ['Isotope', 'Atoms of the same element with different numbers of neutrons.', 'Atomic Structure'],
  ['Limiting reagent', 'The reactant consumed first, which limits the amount of product formed.', 'Stoichiometry'],
  ['Molar mass', 'The mass of one mole of a substance, usually expressed in g/mol.', 'Stoichiometry'],
  ['Molarity', 'Moles of solute per litre of solution.', 'Solutions'],
  ['Mole', 'The amount of substance containing exactly 6.02214076 × 10²³ entities.', 'Stoichiometry'],
  ['Molecule', 'Two or more atoms chemically bonded as a discrete unit.', 'Chemical Bonding'],
  ['Neutron', 'An electrically neutral subatomic particle in the atomic nucleus.', 'Atomic Structure'],
  ['Oxidation', 'Loss of electrons or an increase in oxidation number.', 'Redox Chemistry'],
  ['pH', 'A logarithmic measure of hydrogen ion activity in a solution.', 'Acids & Bases'],
  ['Precipitate', 'An insoluble solid formed from a solution during a chemical reaction.', 'Chemical Reactions'],
  ['Proton', 'A positively charged subatomic particle in the atomic nucleus.', 'Atomic Structure'],
  ['Reduction', 'Gain of electrons or a decrease in oxidation number.', 'Redox Chemistry'],
  ['Solute', 'The substance dissolved in a solvent to form a solution.', 'Solutions'],
  ['Solvent', 'The component of a solution that dissolves the solute.', 'Solutions'],
  ['Stoichiometry', 'The quantitative relationship between reactants and products in a chemical reaction.', 'Stoichiometry'],
  ['Valence electron', 'An electron in the outermost shell that participates in chemical bonding.', 'Atomic Structure'],
];

const TERM_EXTRAS = {
  'Avogadro constant': { formula: 'Nₐ = 6.02214076 × 10²³ mol⁻¹', aliases: ['Avogadro number'], relatedTerms: ['Mole', 'Molar mass'] },
  Molarity: { formula: 'M = n ÷ V', aliases: ['Molar concentration'], relatedTerms: ['Mole', 'Concentration', 'Solute', 'Solvent'] },
  pH: { formula: 'pH = −log₁₀[H⁺]', relatedTerms: ['Acid', 'Base', 'Buffer'] },
  Mole: { formula: 'n = N ÷ Nₐ', relatedTerms: ['Avogadro constant', 'Molar mass', 'Stoichiometry'] },
  'Molar mass': { formula: 'M = m ÷ n', relatedTerms: ['Mole', 'Stoichiometry'] },
  Oxidation: { aliases: ['Oxidisation'], relatedTerms: ['Reduction'] },
  Reduction: { relatedTerms: ['Oxidation'] },
};

export const seedDictionaryTerms = async () => {
  const operations = DEFAULT_TERMS.map(([term, definition, category]) => ({
    updateOne: {
      filter: { normalizedTerm: term.toLocaleLowerCase('en') },
      update: { $setOnInsert: { term, normalizedTerm: term.toLocaleLowerCase('en'), category, definitionHtml: `<p>${definition}</p>`, isActive: true, ...(TERM_EXTRAS[term] || {}) } },
      upsert: true,
    },
  }));
  return DictionaryTerm.bulkWrite(operations, { ordered: false });
};

export const listDictionaryTerms = asyncHandler(async (_req, res) => {
  const terms = await DictionaryTerm.find({ isActive: true }).select('-updatedBy -verifiedBy').sort({ normalizedTerm: 1, _id: 1 }).lean();
  res.json(terms);
});

export const listAdminDictionaryTerms = asyncHandler(async (_req, res) => {
  const terms = await DictionaryTerm.find({}).sort({ normalizedTerm: 1, _id: 1 }).lean();
  res.json(terms);
});

export const createDictionaryTerm = asyncHandler(async (req, res) => {
  const payload = normalizePayload(req.body);
  if (!payload.term || !payload.definitionHtml) return res.status(400).json({ message: 'Term and definition are required' });
  const structuredError = validateStructuredPayload(req.body, payload);
  if (structuredError) return res.status(400).json({ message: structuredError });
  const exists = await DictionaryTerm.findOne({ normalizedTerm: payload.term.toLocaleLowerCase('en') });
  if (exists) return res.status(409).json({ message: 'This dictionary term already exists' });
  const term = await DictionaryTerm.create({
    ...payload,
    normalizedTerm: payload.term.toLocaleLowerCase('en'),
    updatedBy: req.user._id,
    verifiedBy: payload.isVerified ? req.user._id : null,
    verifiedAt: payload.isVerified ? new Date() : null,
  });
  res.status(201).json(term);
});

export const updateDictionaryTerm = asyncHandler(async (req, res) => {
  const payload = normalizePayload(req.body);
  if (!payload.term || !payload.definitionHtml) return res.status(400).json({ message: 'Term and definition are required' });
  const structuredError = validateStructuredPayload(req.body, payload);
  if (structuredError) return res.status(400).json({ message: structuredError });
  const duplicate = await DictionaryTerm.findOne({ normalizedTerm: payload.term.toLocaleLowerCase('en'), _id: { $ne: req.params.id } });
  if (duplicate) return res.status(409).json({ message: 'This dictionary term already exists' });
  const term = await DictionaryTerm.findByIdAndUpdate(req.params.id, {
    ...payload,
    normalizedTerm: payload.term.toLocaleLowerCase('en'),
    updatedBy: req.user._id,
    verifiedBy: payload.isVerified ? req.user._id : null,
    verifiedAt: payload.isVerified ? new Date() : null,
  }, { new: true, runValidators: true });
  if (!term) return res.status(404).json({ message: 'Dictionary term not found' });
  res.json(term);
});

export const deleteDictionaryTerm = asyncHandler(async (req, res) => {
  const term = await DictionaryTerm.findByIdAndDelete(req.params.id);
  if (!term) return res.status(404).json({ message: 'Dictionary term not found' });
  res.json({ message: 'Dictionary term deleted' });
});
