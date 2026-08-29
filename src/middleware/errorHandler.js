const ApiError = require('../utils/ApiError');
const config = require('../config');

/**
 * 404 handler for unmatched routes. Placed after all routes in app.js.
 */
function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Converts known Mongoose/JWT errors into consistent ApiError instances,
 * then formats and sends a JSON error response.
 * Must be registered LAST in the middleware chain (4 args = Express error middleware).
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let error = err;

  if (!(error instanceof ApiError)) {
    // Mongoose bad ObjectId
    if (error.name === 'CastError') {
      error = ApiError.badRequest(`Invalid ${error.path}: ${error.value}`);
    }
    // Mongoose duplicate key
    else if (error.code === 11000) {
      const field = Object.keys(error.keyValue || {})[0] || 'field';
      error = ApiError.conflict(`Duplicate value for ${field}. Please use another value.`);
    }
    // Mongoose validation error
    else if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((e) => e.message);
      error = ApiError.badRequest('Validation failed', messages);
    }
    // Multer file upload errors
    else if (error.name === 'MulterError') {
      error = ApiError.badRequest(`File upload error: ${error.message}`);
    }
    // JWT errors not already caught in auth middleware
    else if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      error = ApiError.unauthorized('Invalid or expired token');
    } else {
      error = ApiError.internal(config.env === 'production' ? 'Something went wrong' : error.message);
    }
  }

  const response = {
    success: false,
    message: error.message,
  };

  if (error.details) response.details = error.details;
  if (config.env !== 'production') response.stack = err.stack;

  // Log unexpected (non-operational) errors for observability
  if (!error.isOperational) {
    // eslint-disable-next-line no-console
    console.error('[UNEXPECTED ERROR]', err);
  }

  res.status(error.statusCode || 500).json(response);
}

module.exports = { notFound, errorHandler };
