#include "verifier.h"
#include "json_parser.h"
#include "sha256.h"

#include <sstream>
#include <stdexcept>

namespace secureballot {

namespace {

std::string escapeJsonString(const std::string& input) {
  std::string out;
  out.reserve(input.size() + 8);
  for (std::size_t i = 0; i < input.size(); ++i) {
    unsigned char c = static_cast<unsigned char>(input[i]);
    switch (c) {
      case '"': out += "\\\""; break;
      case '\\': out += "\\\\"; break;
      case '\b': out += "\\b"; break;
      case '\f': out += "\\f"; break;
      case '\n': out += "\\n"; break;
      case '\r': out += "\\r"; break;
      case '\t': out += "\\t"; break;
      default:
        out.push_back(static_cast<char>(c));
        break;
    }
  }
  return out;
}

} // namespace

std::string getGenesisHash() {
  return std::string(64, '0');
}

std::string getSupportedHashVersion() {
  return "SHA256-v1";
}

bool isValidSha256Hex(const std::string& value) {
  if (value.size() != 64) return false;
  for (std::size_t i = 0; i < value.size(); ++i) {
    char c = value[i];
    bool isDigit = (c >= '0' && c <= '9');
    bool isLowerHex = (c >= 'a' && c <= 'f');
    if (!isDigit && !isLowerHex) return false;
  }
  return true;
}

std::string canonicalizeBallotJson(const BallotRecord& ballot) {
  std::ostringstream oss;
  oss << "{\"electionId\":\"" << escapeJsonString(ballot.electionId) << "\""
      << ",\"sequenceNumber\":" << ballot.sequenceNumber
      << ",\"candidateId\":\"" << escapeJsonString(ballot.candidateId) << "\""
      << ",\"previousHash\":\"" << escapeJsonString(ballot.previousHash) << "\""
      << ",\"hashVersion\":\"" << escapeJsonString(ballot.hashVersion) << "\"}";
  return oss.str();
}

std::string computeBallotHash(const BallotRecord& ballot) {
  return Sha256::hash(canonicalizeBallotJson(ballot));
}

VerificationResult verifyElectionChainJson(const std::string& jsonContent) {
  VerificationResult result;

  JsonValue root;
  try {
    root = parseJson(jsonContent);
  } catch (const std::exception& ex) {
    result.reason = std::string("Malformed JSON: ") + ex.what();
    return result;
  }

  if (!root.isObject()) {
    result.reason = "Root JSON value must be an object";
    return result;
  }

  const JsonValue* rootElectionIdVal = root.get("electionId");
  if (!rootElectionIdVal || !rootElectionIdVal->isString() || rootElectionIdVal->strVal.empty()) {
    result.reason = "Missing or invalid root field: electionId";
    return result;
  }
  result.electionId = rootElectionIdVal->strVal;

  const JsonValue* ballotsVal = root.get("ballots");
  if (!ballotsVal || !ballotsVal->isArray()) {
    result.reason = "Missing or invalid root field: ballots array";
    return result;
  }

  if (ballotsVal->arrayVal.empty()) {
    result.reason = "Ballot list is empty; nothing to verify";
    return result;
  }

  std::string expectedPreviousHash = getGenesisHash();
  const std::string supportedVersion = getSupportedHashVersion();

  for (std::size_t i = 0; i < ballotsVal->arrayVal.size(); ++i) {
    const JsonValue& item = ballotsVal->arrayVal[i];
    int64_t expectedSequence = static_cast<int64_t>(i) + 1;

    if (!item.isObject()) {
      result.hasInvalidSequence = true;
      result.firstInvalidSequence = expectedSequence;
      result.reason = "Ballot entry is not a JSON object";
      return result;
    }

    const JsonValue* bElectionId = item.get("electionId");
    const JsonValue* bSeq = item.get("sequenceNumber");
    const JsonValue* bCandidateId = item.get("candidateId");
    const JsonValue* bPrevHash = item.get("previousHash");
    const JsonValue* bRecordHash = item.get("recordHash");
    const JsonValue* bHashVersion = item.get("hashVersion");

    if (!bSeq || !bSeq->isInt()) {
      result.hasInvalidSequence = true;
      result.firstInvalidSequence = expectedSequence;
      result.reason = "Missing or non-integer sequenceNumber";
      return result;
    }

    int64_t actualSeq = bSeq->intVal;
    result.ballotsChecked = i + 1;

    if (!bElectionId || !bElectionId->isString() || bElectionId->strVal.empty() ||
        !bCandidateId || !bCandidateId->isString() || bCandidateId->strVal.empty() ||
        !bPrevHash || !bPrevHash->isString() ||
        !bRecordHash || !bRecordHash->isString() ||
        !bHashVersion || !bHashVersion->isString()) {
      result.hasInvalidSequence = true;
      result.firstInvalidSequence = actualSeq;
      result.reason = "Missing required ballot field(s)";
      return result;
    }

    if (bElectionId->strVal != result.electionId) {
      result.hasInvalidSequence = true;
      result.firstInvalidSequence = actualSeq;
      result.reason = "Ballot electionId does not match root electionId";
      return result;
    }

    if (actualSeq != expectedSequence) {
      result.hasInvalidSequence = true;
      result.firstInvalidSequence = actualSeq;
      std::ostringstream msg;
      if (actualSeq < expectedSequence) {
        msg << "Duplicate or out-of-order sequenceNumber " << actualSeq
            << " (expected " << expectedSequence << ")";
      } else {
        msg << "Missing or out-of-order sequenceNumber: expected " << expectedSequence
            << " but found " << actualSeq;
      }
      result.reason = msg.str();
      return result;
    }

    if (bHashVersion->strVal != supportedVersion) {
      result.hasInvalidSequence = true;
      result.firstInvalidSequence = actualSeq;
      result.reason = "Unsupported or placeholder hashVersion: " + bHashVersion->strVal;
      return result;
    }

    if (!isValidSha256Hex(bPrevHash->strVal)) {
      result.hasInvalidSequence = true;
      result.firstInvalidSequence = actualSeq;
      result.reason = "Invalid previousHash format (expected 64 lowercase hex chars)";
      return result;
    }

    if (!isValidSha256Hex(bRecordHash->strVal)) {
      result.hasInvalidSequence = true;
      result.firstInvalidSequence = actualSeq;
      result.reason = "Invalid recordHash format (expected 64 lowercase hex chars)";
      return result;
    }

    if (bPrevHash->strVal != expectedPreviousHash) {
      result.hasInvalidSequence = true;
      result.firstInvalidSequence = actualSeq;
      result.reason = (i == 0)
                          ? "First ballot previousHash does not match genesis hash"
                          : "previousHash does not match preceding ballot recordHash";
      return result;
    }

    BallotRecord record;
    record.electionId = bElectionId->strVal;
    record.sequenceNumber = actualSeq;
    record.candidateId = bCandidateId->strVal;
    record.previousHash = bPrevHash->strVal;
    record.recordHash = bRecordHash->strVal;
    record.hashVersion = bHashVersion->strVal;

    std::string recalculated = computeBallotHash(record);
    if (recalculated != record.recordHash) {
      result.hasInvalidSequence = true;
      result.firstInvalidSequence = actualSeq;
      result.reason = "recordHash mismatch: ballot contents or hash may have been tampered";
      return result;
    }

    expectedPreviousHash = recalculated;
  }

  result.valid = true;
  result.reason = "All ballots verified successfully";
  return result;
}

} // namespace secureballot

