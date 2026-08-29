const express = require('express');
const {
  getProfile,
  updateProfile,
  changePassword,
  searchUsers,
} = require('../controllers/userController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { updateProfileSchema, changePasswordSchema } = require('../validators/authValidator');

const router = express.Router();

router.use(protect); // all user routes require authentication

router.get('/', searchUsers);
router.get('/profile', getProfile);
router.put('/profile', validate(updateProfileSchema), updateProfile);
router.put('/change-password', validate(changePasswordSchema), changePassword);

module.exports = router;
