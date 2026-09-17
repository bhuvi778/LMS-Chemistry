import mongoose from 'mongoose';

const mediaSchema = new mongoose.Schema({
  type: { type: String, enum: ['image', 'video'], required: true },
  url: { type: String, required: true, trim: true, maxlength: 2048 },
  caption: { type: String, default: '', trim: true, maxlength: 300 },
  order: { type: Number, default: 0, min: 0 },
}, { _id: true });

const formulaSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  expression: { type: String, required: true, trim: true, maxlength: 500 },
  descriptionHtml: { type: String, default: '', maxlength: 30000 },
  order: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true },
}, { _id: true });

const exampleSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 180 },
  summary: { type: String, default: '', trim: true, maxlength: 500 },
  contentHtml: { type: String, default: '', maxlength: 60000 },
  media: { type: [mediaSchema], default: [] },
  order: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true },
}, { _id: true });

const faqSchema = new mongoose.Schema({
  question: { type: String, required: true, trim: true, maxlength: 300 },
  answerHtml: { type: String, required: true, maxlength: 30000 },
  order: { type: Number, default: 0, min: 0 },
  isActive: { type: Boolean, default: true },
}, { _id: true });

const toolContentSchema = new mongoose.Schema({
  tool: {
    type: String,
    enum: ['temperature', 'mole-calculators'],
    required: true,
    unique: true,
    index: true,
  },
  formulas: { type: [formulaSchema], default: [] },
  examples: { type: [exampleSchema], default: [] },
  faqs: { type: [faqSchema], default: [] },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

export default mongoose.model('ToolContent', toolContentSchema);
