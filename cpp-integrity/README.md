# SecureBallot C++ Integrity Verifier (`cpp-integrity`)

Standalone C++11 command-line verifier that independently recomputes and validates `SHA256-v1` ballot hash chains exported from SecureBallot.

## Prerequisites & Compiler Compatibility

- **Compiler:** MinGW G++ GCC 6.3.0 (`g++.exe (MinGW.org GCC-6.3.0-1) 6.3.0`)
- **Language Standard:** `-std=c++11` (avoids C++17-only features)
- **External Dependencies:** **None.** Uses a self-contained FIPS 180-4 SHA-256 implementation and recursive-descent JSON parser; OpenSSL is not required.

## Build Commands (Windows PowerShell)

From `SecureBallot/cpp-integrity/`:

```powershell
New-Item -ItemType Directory -Force -Path "build" | Out-Null

# Build CLI executable
g++ -std=c++11 -Wall -Wextra -O2 -Iinclude src\sha256.cpp src\json_parser.cpp src\verifier.cpp src\main.cpp -o build\ballot-verifier.exe

# Build test runner
g++ -std=c++11 -Wall -Wextra -O2 -Iinclude src\sha256.cpp src\json_parser.cpp src\verifier.cpp tests\test_verifier.cpp -o build\test_verifier.exe
```

## Running the Verifier

```powershell
.\build\ballot-verifier.exe path\to\election-ballots.json
```

- Exit code `0`: All ballots in the chain are valid.
- Exit code `1`: Verification failed or invalid/malformed input file.
- Exit code `2`: Invalid CLI arguments.

## Input JSON Structure

```json
{
  "electionId": "65e000000000000000000010",
  "hashVersion": "SHA256-v1",
  "genesisHash": "0000000000000000000000000000000000000000000000000000000000000000",
  "ballotCount": 1,
  "ballots": [
    {
      "electionId": "65e000000000000000000010",
      "sequenceNumber": 1,
      "candidateId": "65f000000000000000000001",
      "previousHash": "0000000000000000000000000000000000000000000000000000000000000000",
      "recordHash": "<64-char-lowercase-sha256-hex>",
      "hashVersion": "SHA256-v1"
    }
  ]
}
```

## Verification Process

1. Parses and validates the JSON structure and rejects empty `ballots` arrays.
2. Verifies `sequenceNumber` starts at `1` and increments strictly by `1` without gaps or duplicates.
3. Rejects placeholder (`PENDING-v0`) or unsupported `hashVersion` values.
4. Verifies `ballot.previousHash` equals `0000...0000` for ballot #1, and equals the preceding ballot's verified `recordHash` thereafter.
5. Recomputes the canonical `SHA256-v1` JSON string and SHA-256 digest and compares it against `ballot.recordHash`.

## Running C++ Tests

```powershell
.\build\test_verifier.exe
```

