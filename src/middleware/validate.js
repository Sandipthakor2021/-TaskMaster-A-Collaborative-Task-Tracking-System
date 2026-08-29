const ApiError = require('../utils/ApiError');

/**
 * Generic request validator. Pass a Zod schema shaped like
 * { body?, query?, params? } and this middleware validates the
 * matching parts of the request, replacing them with the parsed
 * (and type-coerced) values on success.
 */
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse({
    body: req.body,
    query: req.query,
    params: req.params,
  });

  if (!result.success) {
    const details = result.error.errors.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
    }));
    return next(ApiError.badRequest('Validation failed', details));
  }

  if (result.data.body) req.body = result.data.body;
  if (result.data.params) req.params = result.data.params;
  // req.query is a getter-only property on some Express versions; merge instead of reassigning
  if (result.data.query) Object.assign(req.query, result.data.query);

  next();
};

module.exports = validate;
