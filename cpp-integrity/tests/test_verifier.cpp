#include "sha256.h"
#include "verifier.h"

#include <cassert>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

using namespace secureballot;

namespace {

std::string buildTestExportJson(const std::string& electionId, const std::vector<BallotRecord>& ballots) {
  std::ostringstream oss;
  oss << "{\"electionId\":\"" << electionId << "\",\"ballots\":[";
  for (std::size_t i = 0; i < ballots.size(); ++i) {
    if (i > 0) oss << ",";
    oss << "{\"electionId\":\"" << ballots[i].electionId << "\""
        << ",\"sequenceNumber\":" << ballots[i].sequenceNumber
        << ",\"candidateId\":\"" << ballots[i].candidateId << "\""
        << ",\"previousHash\":\"" << ballots[i].previousHash << "\""
        << ",\"recordHash\":\"" << ballots[i].recordHash << "\""
        << ",\"hashVersion\":\"" << ballots[i].hashVersion << "\"}";
  }
  oss << "]}";
  return oss.str();
}

std::vector<BallotRecord> makeValidChain(const std::string& electionId) {
  std::vector<BallotRecord> chain;
  std::string prev = getGenesisHash();
  const char* cands[3] = {
    "65f000000000000000000001",
    "65f000000000000000000002",
    "65f000000000000000000001"
  };

  for (int i = 0; i < 3; ++i) {
    BallotRecord b;
    b.electionId = electionId;
    b.sequenceNumber = i + 1;
    b.candidateId = cands[i];
    b.previousHash = prev;
    b.hashVersion = getSupportedHashVersion();
    b.recordHash = computeBallotHash(b);
    prev = b.recordHash;
    chain.push_back(b);
  }
  return chain;
}

} // namespace

int main() {
  // 1. Official NIST SHA-256 test vectors
  assert(Sha256::hash("") == "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  assert(Sha256::hash("abc") == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");

  const std::string electionId = "65e000000000000000000010";

  // 2. Valid ballot chain
  {
    std::vector<BallotRecord> chain = makeValidChain(electionId);
    VerificationResult res = verifyElectionChainJson(buildTestExportJson(electionId, chain));
    assert(res.valid);
    assert(res.ballotsChecked == 3);
  }

  // 3. Modified candidate selection
  {
    std::vector<BallotRecord> chain = makeValidChain(electionId);
    chain[1].candidateId = "65f000000000000000000099";
    VerificationResult res = verifyElectionChainJson(buildTestExportJson(electionId, chain));
    assert(!res.valid);
    assert(res.hasInvalidSequence && res.firstInvalidSequence == 2);
  }

  // 4. Modified record hash
  {
    std::vector<BallotRecord> chain = makeValidChain(electionId);
    chain[0].recordHash[0] = (chain[0].recordHash[0] == 'a') ? 'b' : 'a';
    VerificationResult res = verifyElectionChainJson(buildTestExportJson(electionId, chain));
    assert(!res.valid);
    assert(res.hasInvalidSequence && res.firstInvalidSequence == 1);
  }

  // 5. Incorrect previous hash
  {
    std::vector<BallotRecord> chain = makeValidChain(electionId);
    chain[1].previousHash = std::string(64, 'f');
    VerificationResult res = verifyElectionChainJson(buildTestExportJson(electionId, chain));
    assert(!res.valid);
    assert(res.hasInvalidSequence && res.firstInvalidSequence == 2);
  }

  // 6. Missing sequence number (1, 3)
  {
    std::vector<BallotRecord> chain = makeValidChain(electionId);
    chain.erase(chain.begin() + 1);
    VerificationResult res = verifyElectionChainJson(buildTestExportJson(electionId, chain));
    assert(!res.valid);
    assert(res.hasInvalidSequence && res.firstInvalidSequence == 3);
  }

  // 7. Duplicate sequence numbers (1, 1, 3)
  {
    std::vector<BallotRecord> chain = makeValidChain(electionId);
    chain[1].sequenceNumber = 1;
    VerificationResult res = verifyElectionChainJson(buildTestExportJson(electionId, chain));
    assert(!res.valid);
    assert(res.hasInvalidSequence && res.firstInvalidSequence == 1);
  }

  // 8. Reordered records (2, 1, 3)
  {
    std::vector<BallotRecord> chain = makeValidChain(electionId);
    BallotRecord tmp = chain[0];
    chain[0] = chain[1];
    chain[1] = tmp;
    VerificationResult res = verifyElectionChainJson(buildTestExportJson(electionId, chain));
    assert(!res.valid);
    assert(res.hasInvalidSequence && res.firstInvalidSequence == 2);
  }

  // 9. Missing required fields
  {
    std::string missingFieldJson =
        "{\"electionId\":\"65e000000000000000000010\",\"ballots\":[{\"electionId\":\"65e000000000000000000010\",\"sequenceNumber\":1}]}";
    VerificationResult res = verifyElectionChainJson(missingFieldJson);
    assert(!res.valid);
  }

  // 10. Malformed JSON
  {
    VerificationResult res = verifyElectionChainJson("{bad json");
    assert(!res.valid);
  }

  // 11. Empty ballot list
  {
    VerificationResult res = verifyElectionChainJson("{\"electionId\":\"65e000000000000000000010\",\"ballots\":[]}");
    assert(!res.valid);
  }

  // 12. Placeholder PENDING-v0 record rejected
  {
    std::string placeholderJson =
        "{\"electionId\":\"65e000000000000000000010\",\"ballots\":[{\"electionId\":\"65e000000000000000000010\",\"sequenceNumber\":1,\"candidateId\":\"65f000000000000000000001\",\"previousHash\":\"PENDING_MILESTONE_8\",\"recordHash\":\"PENDING_MILESTONE_8\",\"hashVersion\":\"PENDING-v0\"}]}";
    VerificationResult res = verifyElectionChainJson(placeholderJson);
    assert(!res.valid);
  }

  std::cout << "All 12 C++ verifier test cases passed!\n";
  return 0;
}

