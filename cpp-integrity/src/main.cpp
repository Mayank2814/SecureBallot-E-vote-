#include "verifier.h"

#include <fstream>
#include <iostream>
#include <sstream>

namespace {

bool readFileContents(const std::string& path, std::string& outContent) {
  std::ifstream file(path.c_str(), std::ios::in | std::ios::binary);
  if (!file.is_open()) {
    return false;
  }
  std::ostringstream ss;
  ss << file.rdbuf();
  outContent = ss.str();
  return true;
}

} // namespace

int main(int argc, char* argv[]) {
  if (argc != 2) {
    std::cerr << "Usage: ballot-verifier <election-ballots.json>\n";
    return 2;
  }

  std::string filePath = argv[1];
  std::string content;
  if (!readFileContents(filePath, content)) {
    std::cerr << "Election ID: (unknown)\n";
    std::cerr << "Ballots Checked: 0\n";
    std::cerr << "Status: INVALID\n";
    std::cerr << "Reason: Could not open input file: " << filePath << "\n";
    return 1;
  }

  secureballot::VerificationResult result = secureballot::verifyElectionChainJson(content);

  std::cout << "Election ID: " << (result.electionId.empty() ? "(unknown)" : result.electionId) << "\n";
  std::cout << "Ballots Checked: " << result.ballotsChecked << "\n";
  std::cout << "Status: " << (result.valid ? "VALID" : "INVALID") << "\n";

  if (!result.valid) {
    if (result.hasInvalidSequence) {
      std::cout << "First Invalid Sequence: " << result.firstInvalidSequence << "\n";
    }
    std::cout << "Reason: " << result.reason << "\n";
    return 1;
  }

  std::cout << "Reason: " << result.reason << "\n";
  return 0;
}

