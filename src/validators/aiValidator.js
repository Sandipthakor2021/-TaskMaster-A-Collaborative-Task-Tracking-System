const { z } = require('zod');

const generateDescriptionSchema = z.object({
  body: z.object({
    prompt: z.string().trim().min(1, 'Prompt is required').max(300),
    context: z.string().trim().max(1000).optional(),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

module.exports = { generateDescriptionSchema };
