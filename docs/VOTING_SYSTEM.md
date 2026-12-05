# SecureBallot Voting & Ballot Submission (Milestone 7)

## 1. MongoDB Replica-Set Requirement

Multi-document ACID transactions in MongoDB require a replica set. SecureBallot connects via:

```text
MONGODB_URI=mongodb://localhost:27017/secureballot?replicaSet=rs0
```

with MongoDB Server 9.0.8 configured as single-node replica set `rs0` (`PRIMARY`).

## 2. Voting Endpoint (`POST /api/votes/submit`)

- **Authentication & Role:** Protected by `authenticate` and `authorizeRoles('voter')`.
- **Voter Identity:** Derived strictly from `req.user.id` in the verified JWT; `voterId` in the request body is never trusted.
- **Request Payload:** `{ electionId, candidateId }` validated via Zod (`submitVoteSchema`) with MongoDB ObjectId checks.

### Validation Rules
Before recording a vote, the backend verifies inside the transaction:
1. Election exists (`404`).
2. Election `status === 'active'` (`400`).
3. Current server time is within `[startDate, endDate]` (`400`).
4. `VoterEligibility` record exists for `(electionId, voterId)` with `eligibilityStatus === 'eligible'` (`403`).
5. `Candidate` exists (`404`) and belongs to `electionId` (`400`).
6. `VoterParticipation` does not already have `hasVoted: true` (`409`).

## 3. Atomic Transaction & Duplicate-Vote Protection

All writes execute inside a single MongoDB transaction (`session.startTransaction()` ... `session.commitTransaction()`), with automatic `abortTransaction()` on any failure and retry handling (up to 3 attempts) for transient write conflicts (`WriteConflict` / `TransientTransactionError`):

1. Create/update `VoterParticipation` (`{ electionId, voterId, hasVoted: true, submittedAt }`). The unique compound index `{ electionId: 1, voterId: 1 }` guarantees at the database level that two concurrent submissions from the same voter cannot both succeed (`11000` / `409 Conflict`).
2. Atomically increment `ElectionCounter.lastSequence` for `electionId` using `findOneAndUpdate(..., { $inc: { lastSequence: 1 } }, { upsert: true, returnDocument: 'after', session })`. Using a database-backed counter inside the transaction prevents duplicate `sequenceNumber` values during concurrent submissions across voters or server instances.
3. Insert the anonymous `Ballot` document (`{ electionId, candidateId, sequenceNumber, previousHash, recordHash, hashVersion }`).

## 4. Anonymous Ballot Architecture & Receipt Design

- **`VoterParticipation`** stores *who* voted (`electionId`, `voterId`, `hasVoted`, `submittedAt`) and **never** stores `candidateId` or `ballotId`.
- **`Ballot`** stores *what* was chosen (`electionId`, `candidateId`, `sequenceNumber`, hash fields) and **never** stores `voterId`, email, name, or JWTs.
- **Voting Receipt:** Returns `{ electionId, electionTitle, submittedAt, receiptRef }` where `receiptRef` is a random non-sensitive confirmation string (`SB-...`) not linked to `Ballot._id` or `candidateId`. It confirms submission only and cannot be used to prove a voter's candidate choice to a third party (receipt-freeness limitation).

## 5. Privacy Limitations

Separating `VoterParticipation` and `Ballot` into different collections does **not** guarantee cryptographic anonymity. Remaining risks include:
- **Timestamp correlation:** Comparing `VoterParticipation.submittedAt` with `Ballot.createdAt` during low-traffic windows.
- **Access & network logs:** Correlating HTTP request logs with database write timestamps.
- **Privileged DBA / oplog access:** A fully privileged database administrator can observe write order across collections.

SecureBallot is an academic privacy-aware prototype, not a certified cryptographic voting system.

