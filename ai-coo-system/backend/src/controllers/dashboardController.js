import Task from '../models/Task.js';
import Document from '../models/Document.js';
import Notification from '../models/Notification.js';
import Report from '../models/Report.js';
import ChatSession from '../models/ChatSession.js';
import Organization from '../models/Organization.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/apiResponse.js';
import { generateRAGResponse } from '../services/ragService.js';

// @GET /api/dashboard
export const getDashboardData = asyncHandler(async (req, res) => {
  const orgId = req.user.organization._id;
  const userId = req.user._id;
  const now = new Date();
  const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);

  const [
    taskStats,
    docStats,
    recentActivity,
    unreadNotifications,
    org,
    recentTasks,
    recentDocs,
  ] = await Promise.all([
    // Task statistics
    Task.aggregate([
      { $match: { organization: orgId, isDeleted: false } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),

    // Document statistics
    Document.aggregate([
      { $match: { organization: orgId, isDeleted: false } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          ready: { $sum: { $cond: [{ $eq: ['$status', 'ready'] }, 1, 0] } },
          processing: { $sum: { $cond: [{ $eq: ['$status', 'processing'] }, 1, 0] } },
          totalSize: { $sum: '$size' },
          thisMonth: {
            $sum: {
              $cond: [{ $gte: ['$createdAt', thirtyDaysAgo] }, 1, 0],
            },
          },
        },
      },
    ]),

    // Recent activity (combined)
    Document.find({ organization: orgId, isDeleted: false })
      .select('originalName status createdAt uploader')
      .populate('uploader', 'name')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),

    // Unread notifications
    Notification.countDocuments({ recipient: userId, isRead: false }),

    // Organization data
    Organization.findById(orgId).select('subscription storageUsed aiTokensUsed'),

    // Recent tasks
    Task.find({ organization: orgId, isDeleted: false, assignedTo: userId })
      .select('title status priority dueDate')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),

    // Recent documents
    Document.find({ organization: orgId, isDeleted: false, status: 'ready' })
      .select('originalName mimeType extension size createdAt')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  // Process task stats
  const taskStatusMap = {};
  taskStats.forEach((t) => { taskStatusMap[t._id] = t.count; });

  const totalTasks = Object.values(taskStatusMap).reduce((a, b) => a + b, 0);
  const completedTasks = taskStatusMap.done || 0;
  const pendingTasks = (taskStatusMap.todo || 0) + (taskStatusMap.in_progress || 0);

  // Calculate business health score (0-100)
  const docScore = Math.min(30, (docStats[0]?.ready || 0) * 2);
  const taskScore = totalTasks > 0 ? Math.min(40, (completedTasks / totalTasks) * 40) : 20;
  const aiScore = Math.min(30, Math.floor((org?.aiTokensUsed || 0) / 1000));
  const healthScore = Math.round(docScore + taskScore + aiScore);

  // Storage usage percentage
  const storageLimit = org?.subscription?.storageLimit || 5368709120;
  const storageUsed = org?.storageUsed || 0;
  const storagePercentage = Math.round((storageUsed / storageLimit) * 100);

  // AI tokens usage percentage
  const tokenLimit = org?.subscription?.aiTokenLimit || 100000;
  const tokensUsed = org?.aiTokensUsed || 0;
  const tokenPercentage = Math.round((tokensUsed / tokenLimit) * 100);

  sendResponse(res, 200, {
    stats: {
      tasks: {
        total: totalTasks,
        pending: pendingTasks,
        completed: completedTasks,
        inProgress: taskStatusMap.in_progress || 0,
        review: taskStatusMap.review || 0,
        todo: taskStatusMap.todo || 0,
      },
      documents: {
        total: docStats[0]?.total || 0,
        ready: docStats[0]?.ready || 0,
        processing: docStats[0]?.processing || 0,
        totalSize: docStats[0]?.totalSize || 0,
        thisMonth: docStats[0]?.thisMonth || 0,
      },
      storage: {
        used: storageUsed,
        limit: storageLimit,
        percentage: storagePercentage,
      },
      aiTokens: {
        used: tokensUsed,
        limit: tokenLimit,
        percentage: tokenPercentage,
      },
    },
    healthScore,
    unreadNotifications,
    recentTasks,
    recentDocuments: recentDocs,
    recentActivity: recentActivity.map((doc) => ({
      type: 'document',
      title: `${doc.uploader?.name || 'Someone'} uploaded "${doc.originalName}"`,
      timestamp: doc.createdAt,
      status: doc.status,
    })),
  });
});

// @GET /api/dashboard/insights
export const getAIInsights = asyncHandler(async (req, res) => {
  const orgId = req.user.organization._id;

  // Gather metrics for AI to analyze
  const [taskStats, docCount, recentActivity] = await Promise.all([
    Task.aggregate([
      { $match: { organization: orgId, isDeleted: false } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Document.countDocuments({ organization: orgId, isDeleted: false, status: 'ready' }),
    ChatSession.countDocuments({ organization: orgId }),
  ]);

  const metricsContext = `
Business metrics:
- Total documents: ${docCount}
- Task breakdown: ${JSON.stringify(taskStats)}
- AI chat sessions: ${recentActivity}
- Organization: ${req.user.organization?.name}
  `.trim();

  const response = await generateRAGResponse({
    query: `Based on the following business metrics, provide 3-4 specific, actionable insights and recommendations for improving business performance:\n\n${metricsContext}`,
    context: [],
    agentType: 'operations',
  });

  sendResponse(res, 200, {
    insights: response.content,
    generatedAt: new Date(),
  });
});
