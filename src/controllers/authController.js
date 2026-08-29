const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const User = require('../models/User');
const { sendTokenResponse } = require('../utils/generateToken');

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user account
 * @access  Public
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const user = await User.create({ name, email, password });
  sendTokenResponse(user, 201, res, 'Account created successfully');
});

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate a user and return a JWT
 * @access  Public
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  sendTokenResponse(user, 200, res, 'Logged in successfully');
});

/**
 * @route   POST /api/auth/logout
 * @desc    Clear the auth cookie (stateless JWT: client should also discard its token)
 * @access  Private
 */
const logout = asyncHandler(async (req, res) => {
  res.cookie('token', '', {
    expires: new Date(0),
    httpOnly: true,
  });
  new ApiResponse(200, null, 'Logged out successfully').send(res);
});

/**
 * @route   GET /api/auth/me
 * @desc    Get the currently authenticated user
 * @access  Private
 */
const getMe = asyncHandler(async (req, res) => {
  new ApiResponse(200, { user: req.user.toSafeObject() }).send(res);
});

module.exports = { register, login, logout, getMe };
