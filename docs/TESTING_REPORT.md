# SecureBallot System Testing Report (Milestone 11)

## 1. Testing Environment

- **OS:** Windows 11
- **Node.js / npm:** v26.13.1 / 11.20.0
- **Database:** MongoDB Server 9.0.8 (`rs0` single-node replica set, `mongodb://localhost:27017/secureballot?replicaSet=rs0`)
- **C++ Compiler:** `g++.exe (MinGW.org GCC-6.3.0-1) 6.3.0` (`-std=c++11 -Wall -Wextra -O2`)
- **Frontend:** React 19 + Vite 8 + Tailwind CSS 4

---

## 2. Automated Test Results

### A. Backend & Cross-Language Automated Tests (`node --test`)
Executed across 7 test suites (`tests/auth.test.js`, `tests/election.test.js`, `tests/voter.test.js`, `tests/vote.test.js`, `tests/integrity.test.js`, `tests/security.test.js`, `tests/e2e.test.js`):

- **Total Executed:** 61
- **Passed:** 61
- **Failed:** 0

| Suite | Coverage | Result |
| :--- | :--- | :--- |
| `auth.test.js` | Registration, role-injection prevention, duplicate/invalid email, bcrypt hash, login, `/auth/me`, RBAC `403`, invalid/expired JWT `401`, logout | 14/14 passed |
| `election.test.js` | Admin dashboard aggregation, election CRUD, search/filter, date validation, status transitions, candidate CRUD, duplicate candidate `409`, post-activation lock | 13/13 passed |
| `voter.test.js` | Voter dashboard stats, eligible-only discovery, search/filter/pagination, candidate display, `403` for ineligible elections, participation privacy | 7/7 passed |
| `vote.test.js` | Valid vote, `401`/`403`/`400`/`404` guards, duplicate & simultaneous same-voter `409`, concurrent multi-voter sequences, transaction rollback on DB failure, privacy checks | 12/12 passed |
| `integrity.test.js` | Canonical `SHA256-v1` test vector, independent multi-election chains, admin export API, C++ `ballot-verifier.exe` validation & tampering rejection | 4/4 passed |
| `security.test.js` | RBAC, invalid/expired JWTs, malformed/oversized JSON (`400`/`413`), NoSQL injection (`$ne` in body & query), brute-force `429` rate limiting, scrubbed `AuditLog` | 10/10 passed |
| `e2e.test.js` | Full register &rarr; admin election/candidate/eligibility/activate &rarr; voter vote &rarr; duplicate reject &rarr; dashboard update &rarr; logout flow | 1/1 passed |

### B. C++ Integrity Verifier Automated Tests (`cpp-integrity/build/test_verifier.exe`)
- **Total Executed:** 12
- **Passed:** 12
- **Failed:** 0
- **Coverage:** NIST SHA-256 vectors (`""`, `"abc"`), valid chain, modified candidate, modified `recordHash`, modified `previousHash`, missing sequence, duplicate sequence, reordered records, missing fields, malformed JSON, empty ballot list, and `PENDING-v0` placeholder rejection.

### C. Frontend Lint & Production Build
- **`npm run lint` (`oxlint`):** Passed with `0 errors` and `3` non-blocking React Compiler style warnings (`set-state-in-effect` in `ElectionsList.jsx` / `ManageCandidates.jsx`, `Date` purity in `VoterElectionDetails.jsx`) across 37 files.
- **`npm run build` (`vite build`):** Passed in `3.39s`.

---

## 3. Live Server & Manual / Browser Testing Status

- **Live Backend & MongoDB (`GET http://localhost:5000/api/health`):** Verified `status: healthy`, `db=secureballot:connected`.
- **Live Frontend Dev Server (`http://localhost:5173`):** Verified HTTP `200` on `/`, `/login`, `/register`, `/admin/dashboard`, and `/voter/dashboard`.
- **Automated Chrome DevTools Browser Walkthrough:** **Not executed (Blocked)** — Google Chrome remote debugging (`DevToolsActivePort`) was not enabled on the host machine, so live DOM/console inspection in Chrome could not connect. Manual interactive verification in Microsoft Edge/Chrome is recommended when `http://localhost:5173` is open.

---

## 4. Bugs Discovered & Fixed During Development/Testing

1. **Windows Case-Insensitive Import Collision (`AuthContext`):** Moving `createContext` to `authContext.js` alongside `AuthContext.jsx` caused Rolldown/Vite build failure on Windows. Fixed by renaming to `authContextObject.js`.
2. **Keep-Alive `ECONNRESET` in Cross-Language Tests (`integrity.test.js`):** Synchronous `execFileSync` C++ runs exceeded Node's 5s `keepAliveTimeout` before the next `fetch`. Fixed by sending `Connection: close` in test requests.
3. **Express 5 Simple Query Parser (`sanitizeNoSql.js`):** Express 5 parses `?status[$ne]=draft` as a flat key `"status[$ne]"` rather than a nested object. Updated `hasUnsafeMongoKeys` to also reject keys containing `[$`.

---

## 5. Security & Privacy Observations

- `Ballot` documents contain no `voterId`, email, or name; `VoterParticipation` contains no `candidateId` or `ballotId`; voting receipts return only `receiptRef` and timestamp.
- `AuditLog` records `eventType`, `status`, `action`, `actorId`, and `entityId`, automatically scrubbing sensitive keys (`password`, `token`, `jwt`, `cookie`, `candidateId`, `ballotId`).
- Separate collections and in-memory rate limiting are appropriate for an academic prototype; production deployments would require external checkpoint anchoring, shared rate-limit storage, and cryptographic mixnets/ZKPs for stronger anonymity.

---

## 6. Readiness Assessment

SecureBallot passes **73/73 automated tests** (61 backend + 12 C++) and compiles cleanly across Node.js, React/Vite, and MinGW G++ 6.3.0. It is ready for academic demonstration and evaluation, subject to manual interactive browser walkthrough in Edge/Chrome.

