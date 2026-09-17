import mongoose from 'mongoose';

const dictionaryMediaSchema = new mongoose.Schema({
  type: { type: String, enum: ['image', 'video'], required: true },
  url: { type: String, required: true, trim: true, maxlength: 2048 },
  caption: { type: String, default: '', trim: true, maxlength: 300 },
}, { _id: true });

const dictionaryFaqSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true, maxlength: 500 },
  answerHtml: { type: String, required: true, maxlength: 30000 },
}, { _id: true });

const dictionaryReferenceSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 300 },
  url: { type: String, required: true, trim: true, maxlength: 2048 },
}, { _id: true });

const dictionaryTermSchema = new mongoose.Schema({
  term: { type: String, required: true, trim: true, maxlength: 160 },
  normalizedTerm: {
    type: String,
    required: true,
    unique: true,
    index: true,
    lowercase: true,
    trim: true,
    default: function normalizedTermDefault() { return String(this?.term || '').trim().toLocaleLowerCase('en'); },
  },
  pronunciation: { type: String, default: '', trim: true, maxlength: 200 },
  category: { type: String, default: 'General Chemistry', trim: true, maxlength: 100, index: true },
  definitionHtml: { type: String, required: true, maxlength: 60000 },
  exampleHtml: { type: String, default: '', maxlength: 60000 },
  formula: { type: String, default: '', trim: true, maxlength: 500 },
  videoUrl: { type: String, default: '', trim: true, maxlength: 2048 },
  aliases: [{ type: String, trim: true, maxlength: 120 }],
  relatedTerms: [{ type: String, trim: true, maxlength: 160 }],
  tags: [{ type: String, trim: true, maxlength: 60 }],
  keyFacts: [{ type: String, trim: true, maxlength: 500 }],
  faqs: { type: [dictionaryFaqSchema], default: [] },
  references: { type: [dictionaryReferenceSchema], default: [] },
  media: { type: [dictionaryMediaSchema], default: [] },
  isActive: { type: Boolean, default: true, index: true },
  isVerified: { type: Boolean, default: false, index: true },
  verifiedAt: { type: Date, default: null },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

dictionaryTermSchema.pre('validate', function normalizeTerm() {
  this.normalizedTerm = String(this.term || '').trim().toLocaleLowerCase('en');
});

export default mongoose.model('DictionaryTerm', dictionaryTermSchema);
