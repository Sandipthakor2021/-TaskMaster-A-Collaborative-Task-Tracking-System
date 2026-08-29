const express = require('express');
const { updateComment, deleteComment } = require('../controllers/commentController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { updateCommentSchema, commentIdParamSchema } = require('../validators/commentValidator');

const router = express.Router();

router.use(protect);

router.put('/:commentId', validate(updateCommentSchema), updateComment);
router.delete('/:commentId', validate(commentIdParamSchema), deleteComment);

module.exports = router;
