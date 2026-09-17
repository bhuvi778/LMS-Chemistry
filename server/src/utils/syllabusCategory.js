const normalize = (value) => String(value || '').trim().toLowerCase();
const escapeRegex = (value) => String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const syllabusCategoryAliases = (category) => {
  const full = String(category || '').trim();
  if (!full) return [];
  return [...new Set([
    full,
    ...full.split(/\s*(?:\+|\/|&)\s*/).map((part) => part.trim()).filter(Boolean),
  ])];
};

export const syllabusCategoryQuery = (category) => {
  const aliases = syllabusCategoryAliases(category);
  if (!aliases.length) return { _id: null };
  return {
    categories: {
      $in: aliases.map((alias) => new RegExp(`^${escapeRegex(alias)}$`, 'i')),
    },
  };
};

export const syllabusCategoryMatches = (subjectCategories, selectedCategory) => {
  const selected = normalize(selectedCategory);
  if (!selected) return false;
  const categories = (Array.isArray(subjectCategories) ? subjectCategories : [subjectCategories])
    .map((value) => String(value || '').trim())
    .filter(Boolean);
  if (categories.some((value) => normalize(value) === selected)) return true;
  const selectedParts = new Set(syllabusCategoryAliases(selectedCategory).slice(1).map(normalize));
  return categories.some((value) => !/[+/&]/.test(value) && selectedParts.has(normalize(value)));
};
