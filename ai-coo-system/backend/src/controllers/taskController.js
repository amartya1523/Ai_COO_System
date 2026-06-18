import Task from '../models/Task.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ApiError, sendResponse } from '../utils/apiResponse.js';
import { notifyTaskAssigned } from '../services/notificationService.js';

// @POST /api/tasks
export const createTask = asyncHandler(async (req, res) => {
  const {
    title, description, status, priority, assignedTo,
    dueDate, labels, source, sourceReference, estimatedHours,
  } = req.body;

  const task = await Task.create({
    title,
    description,
    status: status || 'todo',
    priority: priority || 'medium',
    assignedTo: assignedTo || [],
    createdBy: req.user._id,
    organization: req.user.organization._id,
    dueDate,
    labels: labels || [],
    source: source || 'manual',
    sourceReference,
    estimatedHours,
  });

  await task.populate('assignedTo', 'name email avatar');
  await task.populate('createdBy', 'name email avatar');

  // Notify assigned users
  if (assignedTo?.length) {
    for (const userId of assignedTo) {
      if (userId.toString() !== req.user._id.toString()) {
        await notifyTaskAssigned(
          userId,
          req.user.organization._id,
          title,
          task._id,
          req.user.name
        );
      }
    }
  }

  sendResponse(res, 201, task, 'Task created.');
});

// @GET /api/tasks
export const getTasks = asyncHandler(async (req, res) => {
  const {
    page = 1, limit = 50, status, priority, assignedTo,
    search, view = 'list', dueDate, source,
  } = req.query;

  const orgId = req.user.organization._id;
  const filter = { organization: orgId, isDeleted: false };

  if (status) filter.status = { $in: status.split(',') };
  if (priority) filter.priority = { $in: priority.split(',') };
  if (assignedTo) filter.assignedTo = assignedTo === 'me' ? req.user._id : assignedTo;
  if (source) filter.source = source;
  if (search) filter.$text = { $search: search };
  if (dueDate === 'overdue') {
    filter.dueDate = { $lt: new Date() };
    filter.status = { $ne: 'done' };
  }

  const sort = { priority: -1, createdAt: -1 };

  if (view === 'kanban') {
    // Group by status for kanban
    const statuses = ['todo', 'in_progress', 'review', 'done'];
    const kanbanData = {};

    for (const s of statuses) {
      kanbanData[s] = await Task.find({ ...filter, status: s })
        .populate('assignedTo', 'name email avatar')
        .populate('createdBy', 'name email')
        .sort({ position: 1 })
        .limit(100)
        .lean();
    }

    return sendResponse(res, 200, kanbanData);
  }

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate('assignedTo', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .sort(sort)
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit))
      .lean(),
    Task.countDocuments(filter),
  ]);

  sendResponse(res, 200, {
    tasks,
    pagination: { page: parseInt(page), limit: parseInt(limit), total },
  });
});

// @GET /api/tasks/:id
export const getTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({
    _id: req.params.id,
    organization: req.user.organization._id,
    isDeleted: false,
  })
    .populate('assignedTo', 'name email avatar')
    .populate('createdBy', 'name email avatar')
    .populate('comments.author', 'name email avatar');

  if (!task) throw new ApiError(404, 'Task not found.');
  sendResponse(res, 200, task);
});

// @PATCH /api/tasks/:id
export const updateTask = asyncHandler(async (req, res) => {
  const {
    title, description, status, priority, assignedTo,
    dueDate, labels, estimatedHours, actualHours, position,
  } = req.body;

  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, organization: req.user.organization._id, isDeleted: false },
    {
      $set: {
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(status !== undefined && { status }),
        ...(priority !== undefined && { priority }),
        ...(assignedTo !== undefined && { assignedTo }),
        ...(dueDate !== undefined && { dueDate }),
        ...(labels !== undefined && { labels }),
        ...(estimatedHours !== undefined && { estimatedHours }),
        ...(actualHours !== undefined && { actualHours }),
        ...(position !== undefined && { position }),
        ...(status === 'done' && { completedAt: new Date() }),
      },
    },
    { new: true, runValidators: true }
  )
    .populate('assignedTo', 'name email avatar')
    .populate('createdBy', 'name email avatar');

  if (!task) throw new ApiError(404, 'Task not found.');
  sendResponse(res, 200, task, 'Task updated.');
});

// @DELETE /api/tasks/:id
export const deleteTask = asyncHandler(async (req, res) => {
  await Task.findOneAndUpdate(
    { _id: req.params.id, organization: req.user.organization._id },
    { isDeleted: true }
  );
  sendResponse(res, 200, null, 'Task deleted.');
});

// @POST /api/tasks/:id/comments
export const addComment = asyncHandler(async (req, res) => {
  const { content } = req.body;

  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, organization: req.user.organization._id, isDeleted: false },
    {
      $push: {
        comments: {
          author: req.user._id,
          content,
        },
      },
    },
    { new: true }
  ).populate('comments.author', 'name email avatar');

  if (!task) throw new ApiError(404, 'Task not found.');
  sendResponse(res, 201, task.comments[task.comments.length - 1], 'Comment added.');
});

// @PATCH /api/tasks/bulk-update
export const bulkUpdateTasks = asyncHandler(async (req, res) => {
  const { taskIds, updates } = req.body;

  await Task.updateMany(
    { _id: { $in: taskIds }, organization: req.user.organization._id },
    { $set: updates }
  );

  sendResponse(res, 200, null, `${taskIds.length} tasks updated.`);
});
