import mongoose from 'mongoose';

const statusChannelSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  avatar: { type: String, default: '', maxlength: 2048 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.model('StatusChannel', statusChannelSchema);
