const { z } = require('zod');
const { isValidObjectId } = require('../utils/objectId');

const objectIdString = (label) =>
  z
    .string({ required_error: `${label} is required` })
    .trim()
    .refine((val) => isValidObjectId(val), {
      message: `Invalid ${label} format`,
    });

const submitVoteSchema = z.object({
  electionId: objectIdString('electionId'),
  candidateId: objectIdString('candidateId'),
});

module.exports = {
  submitVoteSchema,
};

