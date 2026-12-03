import 'dotenv/config';
import mongoose from 'mongoose';
import { initializeMistakeBookPlans } from '../src/services/mistakeBookBilling.service.js';

try {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms');
  // This rollout changes the old 5-entry trial to the requested 30-entry trial.
  // Repeat deploys preserve subsequent administrator changes.
  console.log(JSON.stringify({ initialized: await initializeMistakeBookPlans() }));
} finally { await mongoose.disconnect(); }
