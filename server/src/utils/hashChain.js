const crypto = require('crypto');

const GENESIS_HASH = '0'.repeat(64);
const HASH_VERSION = 'SHA256-v1';
const SHA256_HEX_REGEX = /^[0-9a-f]{64}$/;

/**
 * Produces the deterministic SHA256-v1 canonical JSON string for a ballot record.
 * Field order and types are fixed so Node.js and C++ produce identical UTF-8 bytes:
 * {"electionId":"...","sequenceNumber":1,"candidateId":"...","previousHash":"...","hashVersion":"SHA256-v1"}
 */
function buildCanonicalBallotPayload({
  electionId,
  sequenceNumber,
  candidateId,
  previousHash,
  hashVersion = HASH_VERSION,
}) {
  return JSON.stringify({
    electionId: String(electionId),
    sequenceNumber: Number(sequenceNumber),
    candidateId: String(candidateId),
    previousHash: String(previousHash),
    hashVersion: String(hashVersion),
  });
}

function computeBallotHash(fields) {
  const canonical = buildCanonicalBallotPayload(fields);
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

function isValidSha256Hex(value) {
  return typeof value === 'string' && SHA256_HEX_REGEX.test(value);
}

module.exports = {
  GENESIS_HASH,
  HASH_VERSION,
  buildCanonicalBallotPayload,
  computeBallotHash,
  isValidSha256Hex,
};

