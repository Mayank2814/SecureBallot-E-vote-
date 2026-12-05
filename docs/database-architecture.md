# SecureBallot Database Architecture (Milestone 3)

Database: `secureballot` (MongoDB 9.0.8 via Mongoose)

## 1. Collections & Relationships

SecureBallot uses eight Mongoose collections in `server/src/models/`:

1. **`User`** (`users`) — Stores `admin` and `voter` accounts (`fullName`, unique `email`, `passwordHash` with `select: false`, `role`, `accountStatus`, timestamps).
2. **`Election`** (`elections`) — Stores election metadata (`title`, `description`, `startDate`, `endDate`, `status`, `createdBy` -> `User`, timestamps). Validates `endDate > startDate`.
3. **`Candidate`** (`candidates`) — Stores candidates per election (`electionId` -> `Election`, `name`, `description`, `partyOrAffiliation`, `profileImage`, `createdAt`).
4. **`VoterEligibility`** (`votereligibilities`) — Maps eligible voters to elections (`electionId` -> `Election`, `voterId` -> `User`, `eligibilityStatus`, `verifiedAt`). Unique compound index on `{ electionId: 1, voterId: 1 }`.
5. **`VoterParticipation`** (`voterparticipations`) — Tracks whether a voter has cast a ballot (`electionId` -> `Election`, `voterId` -> `User`, `hasVoted`, `submittedAt`). Unique compound index on `{ electionId: 1, voterId: 1 }`. **Contains no `candidateId` and no `ballotId`.**
6. **`Ballot`** (`ballots`) — Stores anonymous cast ballots (`electionId` -> `Election`, `candidateId` -> `Candidate`, `sequenceNumber`, `previousHash`, `recordHash`, `hashVersion`, `createdAt`). Unique compound index on `{ electionId: 1, sequenceNumber: 1 }`. **Contains no voter identifiers.**
7. **`AuditLog`** (`auditlogs`) — Records administrative and system events (`actorId` -> `User` optional, `action`, `entityType`, `entityId`, `details`, `createdAt`).
8. **`IntegrityCheckpoint`** (`integritycheckpoints`) — Stores latest hash-chain checkpoints per election (`electionId` -> `Election`, `lastSequenceNumber`, `latestRecordHash`, `hashVersion`, `checkpointSource`, `createdAt`).

### Relationship Summary

- One `User` (admin) can create multiple `Election` documents (`Election.createdBy`).
- One `User` (voter) can be eligible for multiple `Election` documents via `VoterEligibility`.
- One `Election` can have multiple `VoterEligibility` records, `Candidate` records, `Ballot` records, and `IntegrityCheckpoint` records.

## 2. Privacy & Security Design

1. **No Direct Voter-to-Candidate Mapping:** `VoterParticipation` records *that* a user voted; `Ballot` records *which candidate* was chosen. Neither collection references the other.
2. **No Voter Identifiers in Hash-Chain Records:** `Ballot` and `IntegrityCheckpoint` never store `voterId`, `email`, or `fullName`.
3. **Sanitized Audit Logs:** `AuditLog` must never store passwords, JWTs, or voter-to-candidate selections.

## 3. Known Correlation Risks & Academic Limitations

> **Important:** Separating `VoterParticipation` and `Ballot` into different MongoDB collections **does not** by itself guarantee cryptographic anonymity.

Potential correlation vectors include:
- **Timestamp Correlation:** Comparing `VoterParticipation.submittedAt` with `Ballot.createdAt` (especially during low-traffic periods) can reveal which voter cast which ballot.
- **Access & Network Logs:** Web server logs (e.g., HTTP request timestamps and IP addresses) combined with database write timestamps can link a voter session to a ballot record.
- **Privileged Database Access:** A fully privileged MongoDB administrator or someone with access to the MongoDB oplog / WiredTiger journal can observe the exact order and timing of writes across both collections.

Accordingly, SecureBallot is an **academic privacy-aware prototype** rather than a certified production election system using cryptographic mixnets, blind signatures, or zero-knowledge proofs.

