# SecureBallot Security Architecture & Hardening (Milestone 9)

> **Disclaimer:** SecureBallot is an academic electronic voting prototype developed for educational purposes. It is **not** certified for government or real-world national elections.

## 1. Authentication & Authorization

- **Password Hashing:** Passwords are hashed using `bcrypt` (12 salt rounds) and stored as `passwordHash` with Mongoose `select: false`. Plain-text passwords are never stored or logged.
- **JWT in `HttpOnly` Cookies:** Signed using `JWT_SECRET` (minimum 32 characters, environment-configured) with `JWT_EXPIRES_IN` (`1d`). Stored in an `HttpOnly` cookie (`sb_token`) with `SameSite=lax` and `Secure=false` for local HTTP development (`Secure=true` in HTTPS production).
- **Session & Role Verification:** `authenticate` verifies the JWT signature/expiration and loads the active user from MongoDB; `authorizeRoles('admin' | 'voter')` enforces server-side RBAC (`401` unauthenticated, `403` unauthorized).
- **Brute-Force Protection:** `loginRateLimiter` blocks excessive failed login attempts (`max: 10` failed attempts per 15 minutes per IP, `skipSuccessfulRequests: true`).
- **Logout:** `POST /api/auth/logout` clears the authentication cookie and logs `USER_LOGOUT`.

## 2. API Security Controls

- **Helmet Security Headers:** `helmet` configured with `referrerPolicy: 'no-referrer'` and `crossOriginResourcePolicy: 'same-site'`.
- **CORS:** Restricted to `CLIENT_URL` (`http://localhost:5173`) with `credentials: true`.
- **Input Validation & Mass Assignment Protection:** All endpoints validate inputs with Zod schemas and explicit field extraction. MongoDB ObjectIds are validated before queries.
- **NoSQL Injection Prevention:** `sanitizeNoSql` middleware rejects any `req.body`, `req.query`, or `req.params` containing keys starting with `$` or containing `.`.
- **Payload Size Limits & Rate Limiting:** `express.json({ limit: '16kb' })` prevents oversized payloads; `apiRateLimiter`, `registerRateLimiter`, `loginRateLimiter`, and `voteRateLimiter` protect sensitive routes.
- **Safe Error Handling:** `errorHandler` never returns stack traces or internal database errors (`500` returns generic `'Internal Server Error'`).

## 3. Voting Security & Ballot Privacy

- **Atomic Submission:** `POST /api/votes/submit` executes inside a MongoDB replica-set transaction (`rs0`) with transient write-conflict retry handling.
- **One Vote Per Eligible Voter:** Enforced by `VoterEligibility` validation, transactional `VoterParticipation` check, and the unique compound index `{ electionId: 1, voterId: 1 }`.
- **Time Window & Candidate Ownership:** Votes are accepted only when `election.status === 'active'`, `startDate <= now <= endDate`, and `candidate.electionId === electionId`.
- **Privacy Separation:** `VoterParticipation` tracks participation without `candidateId` or `ballotId`; `Ballot` stores anonymous choices without `voterId`, email, or JWTs.

## 4. Audit Logging Structure

`auditService.recordAuditEvent()` records structured events in `AuditLog` (`actorId`, `eventType` [`auth`, `admin`, `voting`, `integrity`, `system`], `action`, `entityType`, `entityId`, `status` [`success`, `failure`], `details`, `createdAt`):
- **Authentication:** `USER_REGISTERED`, `USER_LOGIN`, `USER_LOGIN_FAILED`, `USER_LOGOUT`.
- **Administration:** `ELECTION_CREATED`, `ELECTION_UPDATED`, `ELECTION_STATUS_CHANGED`, `CANDIDATE_ADDED`, `CANDIDATE_UPDATED`, `CANDIDATE_DELETED`.
- **Voting & Integrity:** `VOTE_SUBMITTED`, `VOTE_SUBMISSION_FAILED`, `BALLOT_EXPORTED`.

`sanitizeDetails()` automatically strips sensitive keys (`password`, `passwordHash`, `token`, `jwt`, `cookie`, `candidateId`, `ballotId`, `secret`) before persistence, and audit log failures never abort or duplicate voting transactions.

## 5. Frontend Security

- **No Token Storage in `localStorage`:** JWTs live strictly in `HttpOnly` cookies; `AuthContext` verifies active sessions via `GET /api/auth/me`.
- **Protected & Role-Based Routes:** `ProtectedRoute` and `RoleProtectedRoute` guard `/admin/*` and `/voter/*` pages.
- **Expired Session Handling:** An Axios response interceptor in `client/src/services/api.js` clears `AuthContext` user state on `401` responses from protected endpoints so expired sessions redirect cleanly to `/login`.

## 6. Hash-Chain Integrity (`SHA256-v1`)

Each accepted ballot is chained via `SHA256-v1` canonical JSON serialization and verified offline by the standalone C++11 `ballot-verifier.exe` CLI.

## 7. Security Testing Performed

Automated tests in `server/tests/` (`auth.test.js`, `election.test.js`, `voter.test.js`, `vote.test.js`, `integrity.test.js`, `security.test.js`) and `cpp-integrity/tests/test_verifier.cpp` verify RBAC, JWT expiration/tampering, brute-force `429` rate limiting, NoSQL injection blocking, oversized/malformed payloads, atomic duplicate-vote prevention, C++ hash-chain verification, and sanitized audit logging.

## 8. Known Limitations & Assumptions

- Separate MongoDB collections reduce accidental exposure but do **not** provide cryptographic anonymity against a privileged DBA or timestamp/access-log correlation.
- Rate limiting uses in-memory storage per Node.js instance; multi-instance deployments would require a shared store.
- Hash-chain integrity assumes a trusted genesis starting point or externally anchored `IntegrityCheckpoint` records.

