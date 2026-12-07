# SecureBallot MySQL 8.x (InnoDB) Schema Design

Proposed Prisma schema: [schema.prisma](file:///c:/Users/Mayank%20Sagar/Desktop/Project/SecureBallot/server/prisma/schema.prisma)

## 1. Tables & Relationships

- **`users` (`User`)**: Stores `id` (`VarChar(36)`), `fullName`, unique `email`, `passwordHash`, `role` (`admin` | `voter`), `accountStatus`, `createdAt`, `updatedAt`.
- **`elections` (`Election`)**: References `users(id)` via `createdBy` (`ON DELETE RESTRICT`). Stores `title`, `description`, `startDate`, `endDate`, `status`, `resultsPublished`, `resultsPublishedAt`, timestamps.
- **`candidates` (`Candidate`)**: References `elections(id)` via `electionId` (`ON DELETE CASCADE`). Indexed on `(electionId, name)`.
- **`voter_eligibilities` (`VoterEligibility`)**: References `elections(id)` and `users(id)`. Enforces `UNIQUE (electionId, voterId)` to prevent duplicate eligibility records.
- **`voter_participations` (`VoterParticipation`)**: References `elections(id)` and `users(id)`. Enforces `UNIQUE (electionId, voterId)` for one-vote-per-voter. **Contains no `candidateId` and no `ballotId`.**
- **`ballots` (`Ballot`)**: References `elections(id)` and `candidates(id)` (`ON DELETE RESTRICT`). Enforces `UNIQUE (electionId, sequenceNumber)`. **Contains no `voterId` or PII.** Preserves `sequenceNumber`, `previousHash`, `recordHash`, `hashVersion`, `createdAt`.
- **`election_counters` (`ElectionCounter`)**: `UNIQUE (electionId)` with `lastSequence` for atomic sequence allocation inside InnoDB transactions.
- **`integrity_checkpoints` (`IntegrityCheckpoint`)**: References `elections(id)`. Stores `lastSequenceNumber`, `latestRecordHash`, `hashVersion`, `checkpointSource`, `createdAt`.
- **`audit_logs` (`AuditLog`)**: Optional `actorId` -> `users(id)` (`ON DELETE SET NULL`), `eventType`, `action`, `entityType`, `entityId`, `status`, `details` (`JSON`), `createdAt`.

## 2. MongoDB-to-MySQL Migration Notes

1. **String Primary Keys (`VarChar(36)`):** Using `String` IDs instead of auto-increment `INT` allows existing 24-char MongoDB ObjectIds to be migrated verbatim, preserving existing `SHA256-v1` `recordHash` values without re-hashing.
2. **Transactions:** Mongoose `session.startTransaction()` maps to `prisma.$transaction(async (tx) => ...)` on InnoDB, with `P2002` handling for unique constraint violations.
3. **CheckpointSource Enum:** `cpp-verifier` is mapped via `@map("cpp-verifier")` in Prisma so existing string values remain identical.

