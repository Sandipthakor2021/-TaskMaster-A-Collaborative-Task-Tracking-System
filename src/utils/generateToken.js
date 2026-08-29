const jwt = require('jsonwebtoken');
const config = require('../config');

/**
 * Signs a JWT for the given user id.
 */
function generateToken(userId) {
  return jwt.sign({ id: userId }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
}

/**
 * Sets the JWT as an httpOnly cookie and also returns it in the JSON body,
 * so both cookie-based (web) and header-based (mobile/API) clients work.
 */
function sendTokenResponse(user, statusCode, res, message = 'Success') {
  const token = generateToken(user._id);

  const cookieOptions = {
    expires: new Date(Date.now() + config.jwt.cookieExpiresDays * 24 * 60 * 60 * 1000),
    httpOnly: true,
    secure: config.env === 'production',
    sameSite: 'lax',
  };

  res.cookie('token', token, cookieOptions);

  return res.status(statusCode).json({
    success: true,
    message,
    token,
    data: { user: user.toSafeObject ? user.toSafeObject() : user },
  });
}

module.exports = { generateToken, sendTokenResponse };
