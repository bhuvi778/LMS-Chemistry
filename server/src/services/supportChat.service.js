import ChatMessage from '../models/ChatMessage.js';
import Course from '../models/Course.js';
import User from '../models/User.js';

let realtimeEmitter = null;

export const registerSupportChatEmitter = (emitter) => {
  realtimeEmitter = typeof emitter === 'function' ? emitter : null;
};

const emitToStudent = (studentId, message) => {
  try {
    realtimeEmitter?.(String(studentId), message);
  } catch (error) {
    console.error('[Support Chat Realtime Error]:', error.message);
  }
};

export const broadcastSupportMessage = async ({ sender, senderName, text }) => {
  const students = await User.find({ role: 'student', isActive: { $ne: false } })
    .select('_id')
    .lean();
  if (!students.length) return { sentCount: 0, studentCount: 0 };

  const messages = await ChatMessage.insertMany(students.map((student) => ({
    sender,
    senderName,
    recipient: student._id,
    text,
    messageType: 'broadcast',
  })));
  messages.forEach((message) => emitToStudent(message.recipient, message));
  return { sentCount: messages.length, studentCount: students.length };
};

export const sendEnrollmentWelcome = async (enrollment) => {
  if (!enrollment?._id || enrollment.paymentStatus !== 'paid') return null;
  const syntheticPayment = String(enrollment.paymentId || '');
  if (/_COMBO|_INFINITY/.test(syntheticPayment)) return null;

  const [admin, student, course] = await Promise.all([
    User.findOne({ role: 'admin', isActive: { $ne: false } }).sort({ createdAt: 1 }).select('_id name').lean(),
    User.findById(enrollment.student).select('_id name').lean(),
    Course.findById(enrollment.course).select('title').lean(),
  ]);
  if (!admin || !student || !course) return null;

  const systemKey = `enrollment-welcome:${enrollment._id}`;
  const message = await ChatMessage.findOneAndUpdate(
    { systemKey },
    {
      $setOnInsert: {
        sender: admin._id,
        senderName: 'Ace2Examz Support',
        recipient: student._id,
        text: `Welcome ${student.name || 'Student'}! Your enrollment in “${course.title}” is confirmed. We are glad to have you with us. If you need any help, reply here anytime.`,
        messageType: 'welcome',
        systemKey,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  emitToStudent(student._id, message);
  return message;
};
