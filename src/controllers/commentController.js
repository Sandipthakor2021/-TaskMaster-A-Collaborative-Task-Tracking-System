const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const Comment = require('../models/Comment');
const Task = require('../models/Task');
const notify = require('../utils/notify');
const { assertTaskAccess } = require('./taskController');

/**
 * @route   POST /api/tasks/:id/comments
 * @desc    Add a comment to a task
 * @access  Private
 */
const addComment = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw ApiError.notFound('Task not found');
  await assertTaskAccess(task, req.user._id);

  const attachments = (req.files || []).map((file) => ({
    filename: file.filename,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
    url: `/uploads/${file.filename}`,
  }));

  const comment = await Comment.create({
    task: task._id,
    author: req.user._id,
    text: req.body.text,
    attachments,
  });

  const populated = await comment.populate('author', 'name email avatar');

  // Notify the other interested party (assignee or creator, whichever isn't the commenter)
  const recipients = new Set(
    [task.assignee?.toString(), task.createdBy.toString()].filter(Boolean)
  );
  recipients.delete(req.user._id.toString());

  await Promise.all(
    [...recipients].map((recipientId) =>
      notify(req, {
        user: recipientId,
        type: 'comment_added',
        message: `${req.user.name} commented on "${task.title}"`,
        task: task._id,
        team: task.team,
        triggeredBy: req.user._id,
      })
    )
  );

  new ApiResponse(201, { comment: populated }, 'Comment added successfully').send(res);
});

/**
 * @route   GET /api/tasks/:id/comments
 * @desc    List comments for a task (paginated, oldest first)
 * @access  Private
 */
const listComments = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw ApiError.notFound('Task not found');
  await assertTaskAccess(task, req.user._id);

  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);

  const [comments, total] = await Promise.all([
    Comment.find({ task: task._id })
      .populate('author', 'name email avatar')
      .sort('createdAt')
      .skip((page - 1) * limit)
      .limit(limit),
    Comment.countDocuments({ task: task._id }),
  ]);

  new ApiResponse(200, { comments }, 'Success', {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  }).send(res);
});

/**
 * @route   PUT /api/comments/:commentId
 * @desc    Edit a comment (author only)
 * @access  Private
 */
const updateComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findById(req.params.commentId);
  if (!comment) throw ApiError.notFound('Comment not found');

  if (comment.author.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden('You can only edit your own comments');
  }

  comment.text = req.body.text;
  comment.editedAt = new Date();
  await comment.save();

  new ApiResponse(200, { comment }, 'Comment updated successfully').send(res);
});

/**
 * @route   DELETE /api/comments/:commentId
 * @desc    Delete a comment (author only)
 * @access  Private
 */
const deleteComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findById(req.params.commentId);
  if (!comment) throw ApiError.notFound('Comment not found');

  if (comment.author.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden('You can only delete your own comments');
  }

  await comment.deleteOne();
  new ApiResponse(200, null, 'Comment deleted successfully').send(res);
});

module.exports = { addComment, listComments, updateComment, deleteComment };
