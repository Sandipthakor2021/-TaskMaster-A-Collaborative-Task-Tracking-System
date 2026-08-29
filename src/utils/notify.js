const Notification = require('../models/Notification');

/**
 * Creates a notification record and, if Socket.io is initialized,
 * pushes it in real time to the target user's private room.
 *
 * @param {import('express').Request} req - used to access req.app.get('io')
 * @param {Object} params
 * @param {string} params.user - recipient user id
 * @param {string} params.type - one of Notification.TYPES
 * @param {string} params.message
 * @param {string} [params.task]
 * @param {string} [params.team]
 * @param {string} [params.triggeredBy]
 */
async function notify(req, { user, type, message, task = null, team = null, triggeredBy = null }) {
  // Don't notify a user about their own action
  if (triggeredBy && user.toString() === triggeredBy.toString()) return null;

  const notification = await Notification.create({ user, type, message, task, team, triggeredBy });

  const io = req.app.get('io');
  if (io) {
    io.to(`user:${user.toString()}`).emit('notification', {
      _id: notification._id,
      type: notification.type,
      message: notification.message,
      task: notification.task,
      team: notification.team,
      read: notification.read,
      createdAt: notification.createdAt,
    });
  }

  return notification;
}

module.exports = notify;
