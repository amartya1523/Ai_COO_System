import Notification from '../models/Notification.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/apiResponse.js';

// @GET /api/notifications
export const getNotifications = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, unreadOnly = 'false' } = req.query;

  const filter = { recipient: req.user._id };
  if (unreadOnly === 'true') filter.isRead = false;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit))
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: req.user._id, isRead: false }),
  ]);

  sendResponse(res, 200, { notifications, total, unreadCount });
});

// @PATCH /api/notifications/mark-read
export const markAsRead = asyncHandler(async (req, res) => {
  const { ids, all = false } = req.body;

  if (all) {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
  } else if (ids?.length) {
    await Notification.updateMany(
      { _id: { $in: ids }, recipient: req.user._id },
      { $set: { isRead: true, readAt: new Date() } }
    );
  }

  sendResponse(res, 200, null, 'Notifications marked as read.');
});

// @DELETE /api/notifications/:id
export const deleteNotification = asyncHandler(async (req, res) => {
  await Notification.findOneAndDelete({
    _id: req.params.id,
    recipient: req.user._id,
  });
  sendResponse(res, 200, null, 'Notification deleted.');
});
