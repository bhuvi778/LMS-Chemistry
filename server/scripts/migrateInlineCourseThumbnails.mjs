import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Course from '../src/models/Course.js';

dotenv.config({ path: path.resolve('.env') });

const MIME_EXTENSIONS = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
]);

const parseDataImage = (value) => {
  const match = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i.exec(value || '');
  if (!match) return null;
  return { mime: match[1].toLowerCase(), buffer: Buffer.from(match[2].replace(/\s/g, ''), 'base64') };
};

await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chemprep_lms');

try {
  const outputDir = path.resolve('uploads', 'images', 'course-thumbnails');
  await fs.mkdir(outputDir, { recursive: true });
  const courses = await Course.find({ thumbnail: /^data:image\//i }).select('_id title thumbnail');
  let migrated = 0;

  for (const course of courses) {
    const image = parseDataImage(course.thumbnail);
    if (!image?.buffer.length) continue;
    const extension = MIME_EXTENSIONS.get(image.mime);
    const filename = `${course._id}.${extension}`;
    await fs.writeFile(path.join(outputDir, filename), image.buffer, { mode: 0o644 });
    course.thumbnail = `/uploads/images/course-thumbnails/${filename}`;
    await course.save();
    migrated += 1;
    console.log(`Migrated thumbnail: ${course.title}`);
  }

  console.log(`Done. ${migrated} inline course thumbnail(s) migrated.`);
} finally {
  await mongoose.disconnect();
}
