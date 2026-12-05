const { z } = require('zod');

const createCandidateSchema = z.object({
  name: z
    .string({ required_error: 'Candidate name is required' })
    .trim()
    .min(2, 'Candidate name must be at least 2 characters')
    .max(100, 'Candidate name cannot exceed 100 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'Candidate description cannot exceed 1000 characters')
    .optional()
    .default(''),
  partyOrAffiliation: z
    .string()
    .trim()
    .max(100, 'Party or affiliation cannot exceed 100 characters')
    .optional()
    .default('Independent'),
  profileImage: z
    .string()
    .trim()
    .max(500, 'Profile image URL cannot exceed 500 characters')
    .nullable()
    .optional()
    .default(null),
});

const updateCandidateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Candidate name must be at least 2 characters')
      .max(100, 'Candidate name cannot exceed 100 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, 'Candidate description cannot exceed 1000 characters')
      .optional(),
    partyOrAffiliation: z
      .string()
      .trim()
      .max(100, 'Party or affiliation cannot exceed 100 characters')
      .optional(),
    profileImage: z
      .string()
      .trim()
      .max(500, 'Profile image URL cannot exceed 500 characters')
      .nullable()
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one candidate field is required to update',
  });

module.exports = {
  createCandidateSchema,
  updateCandidateSchema,
};

