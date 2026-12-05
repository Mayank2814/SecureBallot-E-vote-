# SecureBallot Hash-Chain & Integrity Verification (`SHA256-v1`)

## 1. Shared `SHA256-v1` Specification

Both the Node.js backend (`server/src/utils/hashChain.js`) and the C++ verifier (`cpp-integrity/src/verifier.cpp`) implement the exact same `SHA256-v1` specification:

- **Hash Algorithm:** SHA-256 (UTF-8 input bytes, 64-character lowercase hexadecimal output).
- **Hash Version:** `"SHA256-v1"`
- **Genesis Hash (for `sequenceNumber === 1`):** `0000000000000000000000000000000000000000000000000000000000000000` (`64` zeros).
- **Sequence Numbering:** Integer starting at `1` per election, allocated atomically inside the voting transaction via `ElectionCounter`.
- **Canonical JSON Serialization:** Compact UTF-8 JSON object with **exact key order** and **no whitespace**:

```json
{"electionId":"<24-char-hex>","sequenceNumber":1,"candidateId":"<24-char-hex>","previousHash":"<64-char-lowercase-hex>","hashVersion":"SHA256-v1"}
```

### Example Test Vector

- **Canonical JSON:**
  `{"electionId":"65e000000000000000000010","sequenceNumber":1,"candidateId":"65f000000000000000000001","previousHash":"0000000000000000000000000000000000000000000000000000000000000000","hashVersion":"SHA256-v1"}`
- **SHA-256 Digest (`recordHash`):** Computed identically by Node.js `crypto.createHash('sha256')` and C++ `Sha256::hash(...)`.

## 2. Backend Export Endpoint

An authenticated admin can export ordered, anonymous ballot records for any election:

- **Endpoint:** `GET /api/elections/:id/export-ballots`
- **Authorization:** `authenticate`, `authorizeRoles('admin')`
- **Privacy:** Returns only `electionId`, `sequenceNumber`, `candidateId`, `previousHash`, `recordHash`, and `hashVersion`. Contains zero voter identity or PII.

## 3. Handling Legacy Placeholder Records (`PENDING-v0`)

Ballots created before Milestone 8 contain `previousHash: "PENDING_MILESTONE_8"`, `recordHash: "PENDING_MILESTONE_8"`, and `hashVersion: "PENDING-v0"`.

- **Never treated as valid:** Both the C++ verifier and Node.js `voteService` reject `PENDING-v0` records.
- **Preservation:** Historical records are never automatically deleted or overwritten.
- **Inspection Script:** Run `node src/scripts/checkLegacyBallots.js` from `SecureBallot/server/` to list any elections containing `PENDING-v0` records so an administrator can archive or reinitialize test elections explicitly.

## 4. Security Limitations

- A hash chain detects post-write tampering, missing records, duplicates, or reordering **relative to the genesis hash and any externally stored `IntegrityCheckpoint`**.
- If an attacker with full database write access rewrites an entire election chain from `sequenceNumber = 1` onward and no external checkpoint was saved, the rewritten chain would still be internally consistent. External/periodic `IntegrityCheckpoint` anchoring mitigates this risk.

