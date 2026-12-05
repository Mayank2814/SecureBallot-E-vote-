const { z } = require('zod');

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
  search: z.string().trim().max(100).optional().default(''),
  status: z.string().trim().max(30).optional().default('all'),
  sort: z.enum(['newest', 'oldest', 'asc', 'desc']).optional(),
});

module.exports = {
  listQuerySchema,
};

