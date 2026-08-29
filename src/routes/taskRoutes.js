const express = require('express');
const {
  createTask,
  listTasks,
  getTask,
  updateTask,
  updateStatus,
  assignTask,
  deleteTask,
  addAttachments,
  deleteAttachment,
} = require('../controllers/taskController');
const { addComment, listComments } = require('../controllers/commentController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const upload = require('../middleware/upload');
const {
  createTaskSchema,
  updateTaskSchema,
  assignTaskSchema,
  updateStatusSchema,
  taskIdParamSchema,
  listTasksQuerySchema,
} = require('../validators/taskValidator');
const { createCommentSchema } = require('../validators/commentValidator');

const router = express.Router();

router.use(protect);

router.post('/', validate(createTaskSchema), createTask);
router.get('/', validate(listTasksQuerySchema), listTasks);
router.get('/:id', validate(taskIdParamSchema), getTask);
router.put('/:id', validate(updateTaskSchema), updateTask);
router.delete('/:id', validate(taskIdParamSchema), deleteTask);

router.patch('/:id/status', validate(updateStatusSchema), updateStatus);
router.patch('/:id/assign', validate(assignTaskSchema), assignTask);

router.post('/:id/attachments', validate(taskIdParamSchema), upload.array('files', 5), addAttachments);
router.delete('/:id/attachments/:attachmentId', deleteAttachment);

// Comments are nested under a task's URL for discoverability
router.post('/:id/comments', validate(createCommentSchema), upload.array('files', 5), addComment);
router.get('/:id/comments', validate(taskIdParamSchema), listComments);

module.exports = router;
