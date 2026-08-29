const path = require('path');
const fs = require('fs');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const Task = require('../models/Task');
const Team = require('../models/Team');
const Comment = require('../models/Comment');
const notify = require('../utils/notify');

/**
 * Ensures the requesting user may access a given task:
 * - creator, or
 * - assignee, or
 * - member of the task's team (if any)
 */
async function assertTaskAccess(task, userId) {
  if (task.createdBy.toString() === userId.toString()) return true;
  if (task.assignee && task.assignee.toString() === userId.toString()) return true;
  if (task.team) {
    const team = await Team.findById(task.team);
    if (team && team.isMember(userId)) return true;
  }
  throw ApiError.forbidden('You do not have access to this task');
}

/**
 * @route   POST /api/tasks
 * @desc    Create a new task, optionally within a team and/or assigned to a user
 * @access  Private
 */
const createTask = asyncHandler(async (req, res) => {
  const { title, description, dueDate, status, priority, team, assignee } = req.body;

  if (team) {
    const teamDoc = await Team.findById(team);
    if (!teamDoc) throw ApiError.notFound('Team not found');
    if (!teamDoc.isMember(req.user._id)) {
      throw ApiError.forbidden('You must be a team member to create tasks for this team');
    }
    if (assignee && !teamDoc.isMember(assignee)) {
      throw ApiError.badRequest('Assignee must be a member of the team');
    }
  }

  const task = await Task.create({
    title,
    description,
    dueDate,
    status,
    priority,
    team: team || null,
    assignee: assignee || null,
    createdBy: req.user._id,
  });

  if (assignee && assignee !== req.user._id.toString()) {
    await notify(req, {
      user: assignee,
      type: 'task_assigned',
      message: `${req.user.name} assigned you a task: "${task.title}"`,
      task: task._id,
      team: task.team,
      triggeredBy: req.user._id,
    });
  }

  const populated = await task.populate([
    { path: 'assignee', select: 'name email avatar' },
    { path: 'createdBy', select: 'name email avatar' },
    { path: 'team', select: 'name' },
  ]);

  new ApiResponse(201, { task: populated }, 'Task created successfully').send(res);
});

/**
 * @route   GET /api/tasks
 * @desc    List tasks visible to the user, with filtering, search, sorting & pagination
 *          Query params: status, priority, team, assignee, search, sortBy, page, limit, dueBefore, dueAfter
 *          Without a team filter, returns tasks the user created or is assigned to.
 * @access  Private
 */
const listTasks = asyncHandler(async (req, res) => {
  const {
    status,
    priority,
    team,
    assignee,
    search,
    sortBy = '-createdAt',
    page = 1,
    limit = 20,
    dueBefore,
    dueAfter,
  } = req.query;

  const filter = {};

  if (team) {
    const teamDoc = await Team.findById(team);
    if (!teamDoc || !teamDoc.isMember(req.user._id)) {
      throw ApiError.forbidden('You are not a member of this team');
    }
    filter.team = team;
  } else {
    // Default scope: tasks the user created or is assigned to (across all their teams + personal tasks)
    filter.$or = [{ createdBy: req.user._id }, { assignee: req.user._id }];
  }

  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (assignee) filter.assignee = assignee;
  if (dueBefore || dueAfter) {
    filter.dueDate = {};
    if (dueBefore) filter.dueDate.$lte = new Date(dueBefore);
    if (dueAfter) filter.dueDate.$gte = new Date(dueAfter);
  }
  if (search) {
    filter.$text = { $search: search };
  }

  const skip = (page - 1) * limit;

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate('assignee', 'name email avatar')
      .populate('createdBy', 'name email avatar')
      .populate('team', 'name')
      .sort(sortBy)
      .skip(skip)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  new ApiResponse(200, { tasks }, 'Success', {
    total,
    page: Number(page),
    limit: Number(limit),
    totalPages: Math.ceil(total / limit),
  }).send(res);
});

/**
 * @route   GET /api/tasks/:id
 * @access  Private
 */
const getTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id)
    .populate('assignee', 'name email avatar')
    .populate('createdBy', 'name email avatar')
    .populate('team', 'name members');

  if (!task) throw ApiError.notFound('Task not found');
  await assertTaskAccess(task, req.user._id);

  const commentCount = await Comment.countDocuments({ task: task._id });

  new ApiResponse(200, { task, commentCount }).send(res);
});

/**
 * @route   PUT /api/tasks/:id
 * @desc    Update task fields (title, description, dueDate, status, priority, assignee)
 * @access  Private
 */
const updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw ApiError.notFound('Task not found');
  await assertTaskAccess(task, req.user._id);

  const previousAssignee = task.assignee ? task.assignee.toString() : null;

  Object.assign(task, req.body);
  await task.save();

  const newAssignee = task.assignee ? task.assignee.toString() : null;
  if (newAssignee && newAssignee !== previousAssignee) {
    await notify(req, {
      user: newAssignee,
      type: 'task_assigned',
      message: `${req.user.name} assigned you a task: "${task.title}"`,
      task: task._id,
      team: task.team,
      triggeredBy: req.user._id,
    });
  } else if (previousAssignee) {
    await notify(req, {
      user: previousAssignee,
      type: task.status === 'completed' ? 'task_completed' : 'task_updated',
      message: `${req.user.name} updated task: "${task.title}"`,
      task: task._id,
      team: task.team,
      triggeredBy: req.user._id,
    });
  }

  const populated = await task.populate([
    { path: 'assignee', select: 'name email avatar' },
    { path: 'createdBy', select: 'name email avatar' },
    { path: 'team', select: 'name' },
  ]);

  new ApiResponse(200, { task: populated }, 'Task updated successfully').send(res);
});

/**
 * @route   PATCH /api/tasks/:id/status
 * @desc    Convenience endpoint to update just the status (e.g., mark completed)
 * @access  Private
 */
const updateStatus = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw ApiError.notFound('Task not found');
  await assertTaskAccess(task, req.user._id);

  task.status = req.body.status;
  await task.save();

  if (task.assignee && task.assignee.toString() !== req.user._id.toString()) {
    await notify(req, {
      user: task.assignee,
      type: task.status === 'completed' ? 'task_completed' : 'task_updated',
      message: `"${task.title}" status changed to ${task.status}`,
      task: task._id,
      team: task.team,
      triggeredBy: req.user._id,
    });
  }

  new ApiResponse(200, { task }, 'Task status updated').send(res);
});

/**
 * @route   PATCH /api/tasks/:id/assign
 * @desc    Assign (or unassign, with null) a task to a team member
 * @access  Private
 */
const assignTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw ApiError.notFound('Task not found');
  await assertTaskAccess(task, req.user._id);

  const { assignee } = req.body;

  if (assignee && task.team) {
    const team = await Team.findById(task.team);
    if (!team.isMember(assignee)) {
      throw ApiError.badRequest('Assignee must be a member of the task team');
    }
  }

  task.assignee = assignee || null;
  await task.save();

  if (assignee && assignee !== req.user._id.toString()) {
    await notify(req, {
      user: assignee,
      type: 'task_assigned',
      message: `${req.user.name} assigned you a task: "${task.title}"`,
      task: task._id,
      team: task.team,
      triggeredBy: req.user._id,
    });
  }

  const populated = await task.populate('assignee', 'name email avatar');
  new ApiResponse(200, { task: populated }, 'Task assignment updated').send(res);
});

/**
 * @route   DELETE /api/tasks/:id
 * @access  Private (creator only)
 */
const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw ApiError.notFound('Task not found');

  if (task.createdBy.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden('Only the task creator can delete this task');
  }

  // Clean up any uploaded attachment files from disk
  task.attachments.forEach((att) => {
    const filePath = path.join(process.cwd(), 'uploads', att.filename);
    fs.unlink(filePath, () => {}); // best-effort cleanup, ignore errors
  });

  await Comment.deleteMany({ task: task._id });
  await task.deleteOne();

  new ApiResponse(200, null, 'Task deleted successfully').send(res);
});

/**
 * @route   POST /api/tasks/:id/attachments
 * @desc    Upload one or more file attachments to a task
 * @access  Private
 */
const addAttachments = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw ApiError.notFound('Task not found');
  await assertTaskAccess(task, req.user._id);

  if (!req.files || req.files.length === 0) {
    throw ApiError.badRequest('No files were uploaded');
  }

  const newAttachments = req.files.map((file) => ({
    filename: file.filename,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
    url: `/uploads/${file.filename}`,
    uploadedBy: req.user._id,
  }));

  task.attachments.push(...newAttachments);
  await task.save();

  new ApiResponse(201, { attachments: task.attachments }, 'Attachments uploaded successfully').send(res);
});

/**
 * @route   DELETE /api/tasks/:id/attachments/:attachmentId
 * @access  Private
 */
const deleteAttachment = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw ApiError.notFound('Task not found');
  await assertTaskAccess(task, req.user._id);

  const attachment = task.attachments.id(req.params.attachmentId);
  if (!attachment) throw ApiError.notFound('Attachment not found');

  const filePath = path.join(process.cwd(), 'uploads', attachment.filename);
  fs.unlink(filePath, () => {});

  attachment.deleteOne();
  await task.save();

  new ApiResponse(200, null, 'Attachment removed successfully').send(res);
});

module.exports = {
  createTask,
  listTasks,
  getTask,
  updateTask,
  updateStatus,
  assignTask,
  deleteTask,
  addAttachments,
  deleteAttachment,
  assertTaskAccess,
};
