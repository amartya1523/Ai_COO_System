import Notification from '../models/Notification.js';
import logger from '../utils/logger.js';

let ioInstance = null;

export const setSocketIO = (io) => {
  ioInstance = io;
};

export const createNotification = async ({
  recipient,
  organization,
  type,
  title,
  message,
  data = {},
  link = null,
  priority = 'medium',
}) => {
  try {
    const notification = await Notification.create({
      recipient,
      organization,
      type,
      title,
      message,
      data,
      link,
      priority,
    });

    // Emit real-time notification via Socket.IO
    if (ioInstance) {
      ioInstance
        .to(`user:${recipient.toString()}`)
        .emit('notification', notification.toObject());
    }

    return notification;
  } catch (error) {
    logger.error(`Failed to create notification: ${error.message}`);
    throw error;
  }
};

export const notifyDocumentProcessed = async (userId, orgId, documentName, docId) => {
  return createNotification({
    recipient: userId,
    organization: orgId,
    type: 'document_processed',
    title: 'Document Ready',
    message: `"${documentName}" has been processed and is ready for AI chat.`,
    data: { documentId: docId },
    link: `/documents/${docId}`,
    priority: 'medium',
  });
};

export const notifyTaskAssigned = async (userId, orgId, taskTitle, taskId, assignerName) => {
  return createNotification({
    recipient: userId,
    organization: orgId,
    type: 'task_assigned',
    title: 'Task Assigned',
    message: `${assignerName} assigned you a task: "${taskTitle}"`,
    data: { taskId },
    link: `/tasks/${taskId}`,
    priority: 'high',
  });
};

export const notifyReportGenerated = async (userId, orgId, reportTitle, reportId) => {
  return createNotification({
    recipient: userId,
    organization: orgId,
    type: 'ai_report_generated',
    title: 'Report Generated',
    message: `Your AI report "${reportTitle}" is ready.`,
    data: { reportId },
    link: `/reports/${reportId}`,
    priority: 'medium',
  });
};
