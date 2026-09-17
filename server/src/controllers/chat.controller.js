import asyncHandler from 'express-async-handler';
import ChatMessage from '../models/ChatMessage.js';
import User from '../models/User.js';
import { broadcastSupportMessage } from '../services/supportChat.service.js';

export const sendAdminBroadcast = asyncHandler(async (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text) {
    res.status(400);
    throw new Error('Broadcast message is required');
  }
  if (text.length > 2000) {
    res.status(400);
    throw new Error('Broadcast message cannot exceed 2000 characters');
  }
  const result = await broadcastSupportMessage({
    sender: req.user._id,
    senderName: req.user.name || 'Ace2Examz Support',
    text,
  });
  res.status(201).json({
    success: true,
    message: `Message sent to ${result.sentCount} student${result.sentCount === 1 ? '' : 's'}`,
    ...result,
  });
});

// @desc    Get logged-in user's chat history with support
// @route   GET /api/chats/history
// @access  Private (Student/Admin)
export const getChatHistory = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  // Retrieve all messages between this user and support
  const messages = await ChatMessage.find({
    $or: [
      { sender: userId, recipient: null },
      { recipient: userId }
    ]
  }).sort({ createdAt: 1 });

  // Mark all support messages to this student as read
  await ChatMessage.updateMany(
    { recipient: userId, read: false },
    { $set: { read: true } }
  );

  res.json(messages);
});

// @desc    Get all conversations list for admin
// @route   GET /api/chats/admin/conversations
// @access  Admin only
export const getAdminConversations = asyncHandler(async (req, res) => {
  // Fetch all students
  const students = await User.find({ role: 'student', isActive: { $ne: false } })
    .select('name email avatar studentId createdAt')
    .sort({ name: 1 })
    .lean();

  // One aggregation replaces two queries per student, keeping this page fast
  // after a broadcast creates a message in every conversation.
  const chatSummaries = await ChatMessage.aggregate([
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: { $ifNull: ['$recipient', '$sender'] },
        lastMessage: { $first: '$$ROOT' },
        unreadCount: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$recipient', null] }, { $eq: ['$read', false] }] },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);
  const summaryMap = new Map(chatSummaries.map((summary) => [String(summary._id), summary]));
  const populated = students.map((student) => {
    const summary = summaryMap.get(String(student._id));
    return {
      student,
      lastMessage: summary?.lastMessage || { text: 'No messages yet', createdAt: student.createdAt || new Date() },
      unreadCount: summary?.unreadCount || 0,
    };
  });

  // Sort: students with active chats first, then by last message time
  populated.sort((a, b) => {
    const aHasMsg = a.lastMessage._id ? 1 : 0;
    const bHasMsg = b.lastMessage._id ? 1 : 0;
    if (aHasMsg !== bHasMsg) {
      return bHasMsg - aHasMsg;
    }
    return new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt);
  });

  res.json(populated);
});

// @desc    Get chat history with a specific student (Admin view)
// @route   GET /api/chats/admin/history/:studentId
// @access  Admin only
export const getAdminChatHistory = asyncHandler(async (req, res) => {
  const { studentId } = req.params;

  const messages = await ChatMessage.find({
    $or: [
      { sender: studentId, recipient: null },
      { recipient: studentId }
    ]
  }).sort({ createdAt: 1 });

  // Mark student's messages as read by admin
  await ChatMessage.updateMany(
    { sender: studentId, recipient: null, read: false },
    { $set: { read: true } }
  );

  res.json(messages);
});

// @desc    Mark a student's messages to support as read
// @route   PUT /api/chats/admin/read/:studentId
// @access  Admin only
export const markAdminRead = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  await ChatMessage.updateMany(
    { sender: studentId, recipient: null, read: false },
    { $set: { read: true } }
  );
  res.json({ success: true });
});

// @desc    Clear logged-in user's chat history with support (Student)
// @route   DELETE /api/chats/clear
// @access  Private (Student)
export const clearChatHistory = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  await ChatMessage.deleteMany({
    $or: [
      { sender: userId, recipient: null },
      { recipient: userId }
    ]
  });
  res.json({ success: true, message: 'Chat history cleared' });
});

// @desc    Clear chat history with a specific student (Admin)
// @route   DELETE /api/chats/admin/clear/:studentId
// @access  Admin only
export const clearAdminChatHistory = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  await ChatMessage.deleteMany({
    $or: [
      { sender: studentId, recipient: null },
      { recipient: studentId }
    ]
  });
  res.json({ success: true, message: 'Chat history cleared by admin' });
});
