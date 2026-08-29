const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const Notification = require('../models/Notification');

/**
 * @route   GET /api/notifications
 * @desc    List the logged-in user's notifications (most recent first)
 * @access  Private
 */
const listNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
  const unreadOnly = req.query.unread === 'true';

  const filter = { user: req.user._id };
  if (unreadOnly) filter.read = false;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort('-createdAt')
      .skip((page - 1) * limit)
      .limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);

  new ApiResponse(200, { notifications, unreadCount }, 'Success', {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  }).send(res);
});

/**
 * @route   PATCH /api/notifications/:id/read
 * @access  Private
 */
const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOne({ _id: req.params.id, user: req.user._id });
  if (!notification) throw ApiError.notFound('Notification not found');

  notification.read = true;
  await notification.save();

  new ApiResponse(200, { notification }, 'Notification marked as read').send(res);
});

/**
 * @route   PATCH /api/notifications/read-all
 * @access  Private
 */
const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  new ApiResponse(200, null, 'All notifications marked as read').send(res);
});

module.exports = { listNotifications, markAsRead, markAllAsRead };
