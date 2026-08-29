const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const User = require('../models/User');

/**
 * @route   GET /api/users/profile
 * @desc    Get the logged-in user's profile
 * @access  Private
 */
const getProfile = asyncHandler(async (req, res) => {
  new ApiResponse(200, { user: req.user.toSafeObject() }).send(res);
});

/**
 * @route   PUT /api/users/profile
 * @desc    Update the logged-in user's profile (name, bio, avatar)
 * @access  Private
 */
const updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = ['name', 'bio', 'avatar'];
  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const user = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  });

  new ApiResponse(200, { user: user.toSafeObject() }, 'Profile updated successfully').send(res);
});

/**
 * @route   PUT /api/users/change-password
 * @desc    Change the logged-in user's password
 * @access  Private
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.unauthorized('Current password is incorrect');
  }

  user.password = newPassword;
  await user.save();

  new ApiResponse(200, null, 'Password changed successfully. Please log in again.').send(res);
});

/**
 * @route   GET /api/users?search=
 * @desc    Search users by name/email (used to find teammates to invite/assign)
 * @access  Private
 */
const searchUsers = asyncHandler(async (req, res) => {
  const { search = '', limit = 10 } = req.query;

  const filter = search
    ? {
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
        ],
      }
    : {};

  const users = await User.find(filter)
    .select('name email avatar')
    .limit(Math.min(parseInt(limit, 10) || 10, 50));

  new ApiResponse(200, { users }).send(res);
});

module.exports = { getProfile, updateProfile, changePassword, searchUsers };
