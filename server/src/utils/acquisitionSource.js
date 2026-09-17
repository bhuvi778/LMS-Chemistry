export const ACQUISITION_SOURCE_OPTIONS = Object.freeze([
  { value: 'youtube', label: 'YouTube' },
  { value: 'google_search', label: 'Google Search' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'reddit', label: 'Reddit' },
  { value: 'friend', label: 'From a friend' },
  { value: 'other', label: 'Other' },
]);

export const ACQUISITION_SOURCE_VALUES = ACQUISITION_SOURCE_OPTIONS.map((option) => option.value);

const labelsByValue = new Map(ACQUISITION_SOURCE_OPTIONS.map((option) => [option.value, option.label]));

export const acquisitionSourceLabel = (source, other = '') => {
  if (source === 'other' && String(other || '').trim()) return String(other).trim();
  return labelsByValue.get(source) || '';
};

export const normalizeAcquisitionSource = ({ source, other = '' } = {}) => {
  const normalizedSource = String(source || '').trim().toLowerCase();
  if (!ACQUISITION_SOURCE_VALUES.includes(normalizedSource)) {
    throw new Error('Please select how you heard about Ace2Examz');
  }

  const normalizedOther = String(other || '').trim().replace(/\s+/g, ' ');
  if (normalizedSource === 'other' && normalizedOther.length < 2) {
    throw new Error('Please tell us where you heard about Ace2Examz');
  }
  if (normalizedOther.length > 120) {
    throw new Error('Other source must be 120 characters or fewer');
  }

  return {
    source: normalizedSource,
    other: normalizedSource === 'other' ? normalizedOther : '',
  };
};
