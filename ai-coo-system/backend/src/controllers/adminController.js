import User from '../models/User.js';
import Organization from '../models/Organization.js';
import AuditLog from '../models/AuditLog.js';
import Document from '../models/Document.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ApiError, sendResponse } from '../utils/apiResponse.js';

// @GET /api/admin/users
export const getUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search, role, isActive } = req.query;
  const orgId = req.user.organization._id;

  const filter = { organization: orgId };
  if (search) filter.$or = [
    { name: { $regex: search, $options: 'i' } },
    { email: { $regex: search, $options: 'i' } },
  ];
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === 'true';

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('-password -refreshTokens -emailVerificationToken -passwordResetToken')
      .sort({ createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit))
      .lean(),
    User.countDocuments(filter),
  ]);

  sendResponse(res, 200, { users, pagination: { page: parseInt(page), total } });
});

// @PATCH /api/admin/users/:id
export const updateUser = asyncHandler(async (req, res) => {
  const { role, isActive } = req.body;

  if (req.params.id === req.user._id.toString()) {
    throw new ApiError(400, 'You cannot modify your own admin status.');
  }

  const user = await User.findOneAndUpdate(
    { _id: req.params.id, organization: req.user.organization._id },
    { $set: { ...(role && { role }), ...(isActive !== undefined && { isActive }) } },
    { new: true }
  ).select('-password -refreshTokens');

  if (!user) throw new ApiError(404, 'User not found.');
  sendResponse(res, 200, user, 'User updated.');
});

// @DELETE /api/admin/users/:id
export const removeUser = asyncHandler(async (req, res) => {
  if (req.params.id === req.user._id.toString()) {
    throw new ApiError(400, 'You cannot remove yourself.');
  }

  await User.findOneAndUpdate(
    { _id: req.params.id, organization: req.user.organization._id },
    { isActive: false, organization: null }
  );

  sendResponse(res, 200, null, 'User removed from organization.');
});

// @GET /api/admin/organization
export const getOrganization = asyncHandler(async (req, res) => {
  const org = await Organization.findById(req.user.organization._id)
    .populate('owner', 'name email')
    .populate('members.user', 'name email role');

  sendResponse(res, 200, org);
});

// @PATCH /api/admin/organization
export const updateOrganization = asyncHandler(async (req, res) => {
  const { name, industry, size, settings } = req.body;

  const org = await Organization.findByIdAndUpdate(
    req.user.organization._id,
    { $set: { name, industry, size, settings } },
    { new: true, runValidators: true }
  );

  sendResponse(res, 200, org, 'Organization updated.');
});

// @GET /api/admin/audit-logs
export const getAuditLogs = asyncHandler(async (req, res) => {
  const { page = 1, limit = 50, action, userId, startDate, endDate } = req.query;
  const orgId = req.user.organization._id;

  const filter = { organization: orgId };
  if (action) filter.action = { $regex: action, $options: 'i' };
  if (userId) filter.user = userId;
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit))
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  sendResponse(res, 200, { logs, pagination: { page: parseInt(page), total } });
});

// @GET /api/admin/usage-stats
export const getUsageStats = asyncHandler(async (req, res) => {
  const orgId = req.user.organization._id;

  const [org, userStats, docStats] = await Promise.all([
    Organization.findById(orgId).select('storageUsed aiTokensUsed subscription'),
    User.aggregate([
      { $match: { organization: orgId } },
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 },
          totalTokens: { $sum: '$aiTokensUsed' },
          totalStorage: { $sum: '$storageUsed' },
        },
      },
    ]),
    Document.aggregate([
      { $match: { organization: orgId, isDeleted: false } },
      {
        $group: {
          _id: null,
          totalDocs: { $sum: 1 },
          totalSize: { $sum: '$size' },
          readyDocs: { $sum: { $cond: [{ $eq: ['$status', 'ready'] }, 1, 0] } },
        },
      },
    ]),
  ]);

  sendResponse(res, 200, {
    organization: {
      storageUsed: org.storageUsed,
      storageLimit: org.subscription.storageLimit,
      aiTokensUsed: org.aiTokensUsed,
      aiTokenLimit: org.subscription.aiTokenLimit,
      plan: org.subscription.plan,
    },
    users: userStats,
    documents: docStats[0] || {},
  });
});

// @POST /api/admin/invite
export const inviteUser = asyncHandler(async (req, res) => {
  const { email, role = 'employee' } = req.body;

  // Check if user already in org
  const existingUser = await User.findOne({
    email,
    organization: req.user.organization._id,
  });

  if (existingUser) {
    throw new ApiError(409, 'User is already a member of this organization.');
  }

  const { generateSecureToken, hashToken } = await import('../services/tokenService.js');
  const inviteToken = generateSecureToken();

  const { sendEmail } = await import('../utils/email.js');
  await sendEmail({
    to: email,
    type: 'teamInvitation',
    data: {
      token: inviteToken,
      inviterName: req.user.name,
      orgName: req.user.organization.name,
    },
  });

  sendResponse(res, 200, null, `Invitation sent to ${email}.`);
});
