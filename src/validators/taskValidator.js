const { z } = require('zod');
const mongoose = require('mongoose');

const objectId = (fieldName = 'id') =>
  z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: `Invalid ${fieldName}`,
  });

const STATUSES = ['open', 'in-progress', 'completed', 'archived'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const createTaskSchema = z.object({
  body: z.object({
    title: z.string().trim().min(1, 'Title is required').max(150),
    description: z.string().trim().max(5000).optional().default(''),
    dueDate: z.coerce.date().optional().nullable(),
    status: z.enum(STATUSES).optional(),
    priority: z.enum(PRIORITIES).optional(),
    team: objectId('team id').optional().nullable(),
    assignee: objectId('assignee id').optional().nullable(),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const updateTaskSchema = z.object({
  body: z
    .object({
      title: z.string().trim().min(1).max(150).optional(),
      description: z.string().trim().max(5000).optional(),
      dueDate: z.coerce.date().optional().nullable(),
      status: z.enum(STATUSES).optional(),
      priority: z.enum(PRIORITIES).optional(),
      assignee: objectId('assignee id').optional().nullable(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'At least one field must be provided' }),
  query: z.object({}).optional(),
  params: z.object({ id: objectId() }),
});

const assignTaskSchema = z.object({
  body: z.object({
    assignee: objectId('assignee id').nullable(),
  }),
  query: z.object({}).optional(),
  params: z.object({ id: objectId() }),
});

const updateStatusSchema = z.object({
  body: z.object({
    status: z.enum(STATUSES),
  }),
  query: z.object({}).optional(),
  params: z.object({ id: objectId() }),
});

const taskIdParamSchema = z.object({
  body: z.object({}).optional(),
  query: z.object({}).optional(),
  params: z.object({ id: objectId() }),
});

const listTasksQuerySchema = z.object({
  body: z.object({}).optional(),
  params: z.object({}).optional(),
  query: z.object({
    status: z.enum(STATUSES).optional(),
    priority: z.enum(PRIORITIES).optional(),
    team: objectId('team id').optional(),
    assignee: objectId('assignee id').optional(),
    search: z.string().trim().max(200).optional(),
    sortBy: z.enum(['dueDate', 'createdAt', 'priority', 'title', '-dueDate', '-createdAt', '-priority', '-title']).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
    dueBefore: z.coerce.date().optional(),
    dueAfter: z.coerce.date().optional(),
  }),
});

module.exports = {
  createTaskSchema,
  updateTaskSchema,
  assignTaskSchema,
  updateStatusSchema,
  taskIdParamSchema,
  listTasksQuerySchema,
};
