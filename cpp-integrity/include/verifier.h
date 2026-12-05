#ifndef SECUREBALLOT_VERIFIER_H
#define SECUREBALLOT_VERIFIER_H

#include <cstddef>
#include <cstdint>
#include <string>

namespace secureballot {

struct BallotRecord {
  std::string electionId;
  int64_t sequenceNumber;
  std::string candidateId;
  std::string previousHash;
  std::string recordHash;
  std::string hashVersion;
};

struct VerificationResult {
  bool valid;
  std::string electionId;
  std::size_t ballotsChecked;
  bool hasInvalidSequence;
  int64_t firstInvalidSequence;
  std::string reason;

  VerificationResult()
      : valid(false),
        ballotsChecked(0),
        hasInvalidSequence(false),
        firstInvalidSequence(0) {}
};

std::string getGenesisHash();
std::string getSupportedHashVersion();
bool isValidSha256Hex(const std::string& value);
std::string canonicalizeBallotJson(const BallotRecord& ballot);
std::string computeBallotHash(const BallotRecord& ballot);
VerificationResult verifyElectionChainJson(const std::string& jsonContent);

} // namespace secureballot

#endif

