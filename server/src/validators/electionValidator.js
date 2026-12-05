const { z } = require('zod');

const ELECTION_STATUSES = ['draft', 'scheduled', 'active', 'completed', 'cancelled'];

const dateField = (label) =>
  z.preprocess(
    (val) => (val instanceof Date || typeof val === 'string' || typeof val === 'number' ? new Date(val) : val),
    z.date({ invalid_type_error: `${label} must be a valid date` }).refine((d) => !Number.isNaN(d.getTime()), {
      message: `${label} must be a valid date`,
    })
  );

const createElectionSchema = z
  .object({
    title: z
      .string({ required_error: 'Election title is required' })
      .trim()
      .min(3, 'Election title must be at least 3 characters')
      .max(150, 'Election title cannot exceed 150 characters'),
    description: z
      .string({ required_error: 'Election description is required' })
      .trim()
      .min(1, 'Election description is required')
      .max(2000, 'Election description cannot exceed 2000 characters'),
    startDate: dateField('Start date'),
    endDate: dateField('End date'),
  })
  .refine((data) => data.endDate > data.startDate, {
    message: 'End date must be strictly after start date',
    path: ['endDate'],
  });

const updateElectionSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Election title must be at least 3 characters')
      .max(150, 'Election title cannot exceed 150 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .min(1, 'Election description is required')
      .max(2000, 'Election description cannot exceed 2000 characters')
      .optional(),
    startDate: dateField('Start date').optional(),
    endDate: dateField('End date').optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field is required',
  });

const transitionStatusSchema = z.object({
  status: z.enum(ELECTION_STATUSES, {
    errorMap: () => ({ message: 'Invalid target election status' }),
  }),
});

module.exports = {
  ELECTION_STATUSES,
  createElectionSchema,
  updateElectionSchema,
  transitionStatusSchema,
};

