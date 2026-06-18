import Report from '../models/Report.js';
import Task from '../models/Task.js';
import Document from '../models/Document.js';
import ChatSession from '../models/ChatSession.js';
import Organization from '../models/Organization.js';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ApiError, sendResponse } from '../utils/apiResponse.js';
import { generateRAGResponse } from '../services/ragService.js';
import { notifyReportGenerated } from '../services/notificationService.js';
import logger from '../utils/logger.js';

// @POST /api/reports/generate
export const generateReport = asyncHandler(async (req, res) => {
  const { type, period, title, customQuery } = req.body;

  const orgId = req.user.organization._id;
  const now = new Date();

  let periodStart, periodEnd;
  switch (period || type) {
    case 'weekly':
      periodStart = new Date(now - 7 * 24 * 60 * 60 * 1000);
      periodEnd = now;
      break;
    case 'monthly':
      periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
      periodEnd = now;
      break;
    default:
      periodStart = new Date(now - 30 * 24 * 60 * 60 * 1000);
      periodEnd = now;
  }

  // Create placeholder report
  const report = await Report.create({
    title: title || `${type?.charAt(0).toUpperCase() + type?.slice(1)} Report - ${now.toLocaleDateString()}`,
    type: type || 'monthly',
    organization: orgId,
    generatedBy: req.user._id,
    status: 'generating',
    period: { start: periodStart, end: periodEnd },
  });

  sendResponse(res, 202, { reportId: report._id }, 'Report generation started.');

  // Generate report asynchronously
  generateReportAsync(report._id, orgId, req.user._id, type, periodStart, periodEnd, customQuery);
});

const generateReportAsync = async (reportId, orgId, userId, type, periodStart, periodEnd, customQuery) => {
  try {
    const [taskStats, docStats, org] = await Promise.all([
      Task.aggregate([
        { $match: { organization: orgId, isDeleted: false, createdAt: { $gte: periodStart, $lte: periodEnd } } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            avgCompletionTime: {
              $avg: {
                $cond: [
                  { $and: [{ $ne: ['$completedAt', null] }, { $ne: ['$createdAt', null] }] },
                  { $subtract: ['$completedAt', '$createdAt'] },
                  null,
                ],
              },
            },
          },
        },
      ]),
      Document.aggregate([
        { $match: { organization: orgId, isDeleted: false, createdAt: { $gte: periodStart, $lte: periodEnd } } },
        {
          $group: {
            _id: '$mimeType',
            count: { $sum: 1 },
            totalSize: { $sum: '$size' },
          },
        },
      ]),
      Organization.findById(orgId),
    ]);

    const metricsPrompt = customQuery || `Generate a comprehensive ${type} business report for ${org.name} covering ${periodStart.toLocaleDateString()} to ${periodEnd.toLocaleDateString()}.

Business Metrics:
Tasks: ${JSON.stringify(taskStats)}
Documents Uploaded: ${JSON.stringify(docStats)}
AI Token Usage: ${org.aiTokensUsed}
Storage Used: ${(org.storageUsed / 1024 / 1024).toFixed(2)} MB

Include:
1. Executive Summary
2. Key Performance Indicators
3. Notable Achievements
4. Areas Needing Attention
5. Recommendations for Next Period
6. Action Items

Be specific, data-driven, and actionable.`;

    const aiResponse = await generateRAGResponse({
      query: metricsPrompt,
      context: [],
      agentType: 'operations',
    });

    await Report.findByIdAndUpdate(reportId, {
      status: 'ready',
      'content.summary': aiResponse.content,
      'content.insights': [aiResponse.content.substring(0, 500)],
      'content.metrics': { taskStats, docStats },
      tokensUsed: aiResponse.tokensUsed,
    });

    await User.findByIdAndUpdate(userId, {
      $inc: { aiTokensUsed: aiResponse.tokensUsed || 0 },
    });

    await notifyReportGenerated(userId, orgId, `${type} Report`, reportId);

    logger.info(`Report ${reportId} generated successfully`);
  } catch (error) {
    logger.error(`Report generation failed for ${reportId}: ${error.message}`);
    await Report.findByIdAndUpdate(reportId, { status: 'failed' });
  }
};

// @GET /api/reports
export const getReports = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, type } = req.query;
  const orgId = req.user.organization._id;

  const filter = { organization: orgId, isArchived: false };
  if (type) filter.type = type;

  const [reports, total] = await Promise.all([
    Report.find(filter)
      .populate('generatedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit))
      .lean(),
    Report.countDocuments(filter),
  ]);

  sendResponse(res, 200, { reports, pagination: { page: parseInt(page), total } });
});

// @GET /api/reports/:id
export const getReport = asyncHandler(async (req, res) => {
  const report = await Report.findOne({
    _id: req.params.id,
    organization: req.user.organization._id,
  }).populate('generatedBy', 'name email');

  if (!report) throw new ApiError(404, 'Report not found.');
  sendResponse(res, 200, report);
});

// @DELETE /api/reports/:id
export const deleteReport = asyncHandler(async (req, res) => {
  await Report.findOneAndUpdate(
    { _id: req.params.id, organization: req.user.organization._id },
    { isArchived: true }
  );
  sendResponse(res, 200, null, 'Report archived.');
});
