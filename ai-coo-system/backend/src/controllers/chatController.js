import ChatSession from '../models/ChatSession.js';
import Document from '../models/Document.js';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ApiError, sendResponse } from '../utils/apiResponse.js';
import { retrieveRelevantChunks, generateRAGResponse } from '../services/ragService.js';
import logger from '../utils/logger.js';

// @POST /api/chat/sessions
export const createSession = asyncHandler(async (req, res) => {
  const { title, documentIds, agentType = 'general' } = req.body;

  const session = await ChatSession.create({
    title: title || 'New Chat',
    user: req.user._id,
    organization: req.user.organization._id,
    documents: documentIds || [],
    agentType,
  });

  sendResponse(res, 201, session, 'Chat session created.');
});

// @GET /api/chat/sessions
export const getSessions = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, agentType } = req.query;

  const filter = {
    user: req.user._id,
    organization: req.user.organization._id,
    isArchived: false,
  };

  if (agentType) filter.agentType = agentType;

  const [sessions, total] = await Promise.all([
    ChatSession.find(filter)
      .select('-messages.citations')
      .sort({ lastMessageAt: -1, createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit))
      .lean(),
    ChatSession.countDocuments(filter),
  ]);

  sendResponse(res, 200, {
    sessions,
    pagination: { page: parseInt(page), limit: parseInt(limit), total },
  });
});

// @GET /api/chat/sessions/:id
export const getSession = asyncHandler(async (req, res) => {
  const session = await ChatSession.findOne({
    _id: req.params.id,
    user: req.user._id,
    organization: req.user.organization._id,
  }).populate('documents', 'originalName mimeType extension status');

  if (!session) throw new ApiError(404, 'Chat session not found.');
  sendResponse(res, 200, session);
});

// @POST /api/chat/sessions/:id/messages
export const sendMessage = asyncHandler(async (req, res) => {
  const { message, documentIds } = req.body;

  if (!message?.trim()) throw new ApiError(400, 'Message cannot be empty.');

  const session = await ChatSession.findOne({
    _id: req.params.id,
    user: req.user._id,
    organization: req.user.organization._id,
  });

  if (!session) throw new ApiError(404, 'Chat session not found.');

  const orgId = req.user.organization._id;
  const startTime = Date.now();

  // Determine which documents to search
  const searchDocIds = documentIds || session.documents.map((d) => d.toString());

  // Retrieve relevant context
  let context = [];
  if (searchDocIds.length > 0 || session.agentType !== 'general') {
    context = await retrieveRelevantChunks(
      message,
      orgId,
      searchDocIds.length ? searchDocIds : null,
      5
    );
  }

  // Get conversation history (last 10 messages)
  const conversationHistory = session.messages.slice(-10).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  // Generate AI response
  const aiResponse = await generateRAGResponse({
    query: message,
    context,
    conversationHistory,
    agentType: session.agentType,
  });

  const processingTime = Date.now() - startTime;

  // Add messages to session
  session.messages.push({
    role: 'user',
    content: message,
  });

  session.messages.push({
    role: 'assistant',
    content: aiResponse.content,
    citations: aiResponse.citations,
    tokensUsed: aiResponse.tokensUsed,
    model: aiResponse.model,
    processingTime,
  });

  session.lastMessageAt = new Date();
  session.totalTokensUsed += aiResponse.tokensUsed || 0;

  // Auto-title session from first message
  if (session.messages.length <= 3 && session.title === 'New Chat') {
    session.title = message.substring(0, 60) + (message.length > 60 ? '...' : '');
  }

  await session.save();

  // Track token usage
  await User.findByIdAndUpdate(req.user._id, {
    $inc: { aiTokensUsed: aiResponse.tokensUsed || 0 },
  });
  await Organization.findByIdAndUpdate(orgId, {
    $inc: { aiTokensUsed: aiResponse.tokensUsed || 0 },
  });

  const lastMessage = session.messages[session.messages.length - 1];

  sendResponse(res, 200, {
    message: lastMessage,
    sessionId: session._id,
    tokensUsed: aiResponse.tokensUsed,
    processingTime,
  });
});

// @DELETE /api/chat/sessions/:id
export const deleteSession = asyncHandler(async (req, res) => {
  await ChatSession.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { isArchived: true }
  );
  sendResponse(res, 200, null, 'Session archived.');
});

// @PATCH /api/chat/sessions/:id
export const updateSession = asyncHandler(async (req, res) => {
  const { title, isPinned } = req.body;

  const session = await ChatSession.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { title, isPinned } },
    { new: true }
  );

  if (!session) throw new ApiError(404, 'Session not found.');
  sendResponse(res, 200, session);
});
