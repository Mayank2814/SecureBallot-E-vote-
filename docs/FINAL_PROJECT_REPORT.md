# SecureBallot — Final Project Report

## 1. Project Overview & Architecture

SecureBallot is a three-tier academic electronic voting platform designed to demonstrate secure authentication, atomic one-vote enforcement, privacy-aware ballot storage, cryptographic tamper detection, and verifiable results publication.

- **Frontend (`client/`):** React 19, Vite 8, Tailwind CSS 4, React Router, Axios (`withCredentials: true`), Lucide React.
- **Backend (`server/`):** Node.js, Express 5, MongoDB 9.0.8 (`rs0` replica set) + Mongoose 9, `bcrypt`, `jsonwebtoken`, `zod`, `helmet`, `express-rate-limit`.
- **Integrity Module (`cpp-integrity/`):** Standalone C++11 CLI (`ballot-verifier.exe`) compiled with MinGW G++ 6.3.0 using a self-contained FIPS 180-4 SHA-256 implementation and recursive-descent JSON parser.

## 2. Core Features & Workflows

1. **Authentication & RBAC:** Public registration creates `voter` accounts only; development admin accounts are seeded via CLI (`npm run seed:admin`). JWTs are stored in `HttpOnly` cookies.
2. **Election Lifecycle:** `draft` &rarr; `scheduled` &rarr; `active` &rarr; `completed` (or `cancelled`). Candidate rosters lock automatically once an election leaves `draft`/`scheduled`.
3. **Atomic Voting & Duplicate Prevention:** `POST /api/votes/submit` executes inside a MongoDB transaction, enforcing eligibility, time-window bounds, candidate ownership, unique `(electionId, voterId)` participation, and atomic `ElectionCounter` sequence allocation.
4. **Ballot Privacy:** `VoterParticipation` never stores `candidateId` or `ballotId`; `Ballot` never stores `voterId`, email, or JWTs; voting receipts contain only `receiptRef` and `submittedAt`.
5. **SHA256-v1 Hash-Chain Verification:** Each ballot computes `SHA256` over canonical UTF-8 JSON (`electionId`, `sequenceNumber`, `candidateId`, `previousHash`, `hashVersion`), starting from a 64-zero genesis hash.
6. **Results Finalization & Dashboard (`/results`):** Completed elections must pass `SHA256-v1` integrity verification before results are published. Active/unpublished elections never leak provisional vote counts. Handles ties cleanly.

## 3. Limitations & Future Scope

- **Limitations:** Separate collections do not prevent timestamp or oplog correlation by a privileged DBA; rate limiting uses in-memory storage; `ballot-verifier.exe` verifies exported JSON offline.
- **Future Scope:** Zero-knowledge proofs or blind signatures for cryptographic receipt-freeness, Redis-backed rate limiting, and automated external checkpoint anchoring.

---

## 4. Academic Viva Questions & Answers

**Q1. How does SecureBallot prevent a voter from voting twice, even under simultaneous requests?**  
**A:** Every submission runs inside a MongoDB multi-document transaction and inserts/updates `VoterParticipation` protected by a unique compound index on `{ electionId: 1, voterId: 1 }`. Concurrent requests trigger a write conflict or duplicate-key (`11000`) error, aborting the second transaction and returning HTTP `409`.

**Q2. How are ballot choices kept separate from voter identities?**  
**A:** `VoterParticipation` records *that* a voter participated (`electionId`, `voterId`, `hasVoted`, `submittedAt`) with no `candidateId` or `ballotId`. `Ballot` records *which candidate* was chosen (`electionId`, `candidateId`, `sequenceNumber`, hashes) with no `voterId`.

**Q3. Why does SecureBallot use `ElectionCounter` instead of counting `Ballot` documents in memory?**  
**A:** An in-memory counter fails under concurrency or multiple server instances. `ElectionCounter.findOneAndUpdate(..., { $inc: { lastSequence: 1 } })` inside the transaction guarantees strictly sequential, gap-free sequence numbers per election.

**Q4. Why is there an independent C++ verifier if Node.js already computes SHA-256?**  
**A:** Independent verification in a separate compiled C++11 binary ensures that even if the Node.js runtime or database is questioned, exported anonymous ballots can be audited offline against the exact `SHA256-v1` specification.

**Q5. Why are results hidden while an election is `active`?**  
**A:** Releasing provisional tallies mid-election can influence undecided voters. SecureBallot blocks `/api/results/:electionId` tallies until the election is `completed`, integrity-verified, and explicitly finalized by an admin.

