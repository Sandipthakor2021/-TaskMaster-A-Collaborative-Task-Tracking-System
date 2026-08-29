const { z } = require('zod');
const mongoose = require('mongoose');

const objectId = (fieldName = 'id') =>
  z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: `Invalid ${fieldName}`,
  });

const createTeamSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Team name must be at least 2 characters').max(100),
    description: z.string().trim().max(500).optional().default(''),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const updateTeamSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      description: z.string().trim().max(500).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, { message: 'At least one field must be provided' }),
  query: z.object({}).optional(),
  params: z.object({ id: objectId() }),
});

const inviteMemberSchema = z.object({
  body: z.object({
    email: z.string().trim().email('Invalid email address'),
  }),
  query: z.object({}).optional(),
  params: z.object({ id: objectId() }),
});

const acceptInviteSchema = z.object({
  body: z.object({
    token: z.string().min(1, 'Invite token is required'),
  }),
  query: z.object({}).optional(),
  params: z.object({ id: objectId() }),
});

const teamIdParamSchema = z.object({
  body: z.object({}).optional(),
  query: z.object({}).optional(),
  params: z.object({ id: objectId() }),
});

const removeMemberParamSchema = z.object({
  body: z.object({}).optional(),
  query: z.object({}).optional(),
  params: z.object({ id: objectId(), userId: objectId('user id') }),
});

module.exports = {
  createTeamSchema,
  updateTeamSchema,
  inviteMemberSchema,
  acceptInviteSchema,
  teamIdParamSchema,
  removeMemberParamSchema,
};
