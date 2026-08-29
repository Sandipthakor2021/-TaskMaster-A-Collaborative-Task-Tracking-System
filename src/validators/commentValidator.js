const { z } = require('zod');
const mongoose = require('mongoose');

const objectId = (fieldName = 'id') =>
  z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: `Invalid ${fieldName}`,
  });

const createCommentSchema = z.object({
  body: z.object({
    text: z.string().trim().min(1, 'Comment text is required').max(2000),
  }),
  query: z.object({}).optional(),
  params: z.object({ id: objectId('task id') }),
});

const updateCommentSchema = z.object({
  body: z.object({
    text: z.string().trim().min(1, 'Comment text is required').max(2000),
  }),
  query: z.object({}).optional(),
  params: z.object({ commentId: objectId('comment id') }),
});

const commentIdParamSchema = z.object({
  body: z.object({}).optional(),
  query: z.object({}).optional(),
  params: z.object({ commentId: objectId('comment id') }),
});

module.exports = { createCommentSchema, updateCommentSchema, commentIdParamSchema };
