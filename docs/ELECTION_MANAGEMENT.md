# SecureBallot Election & Candidate Management (Milestone 5)

## 1. Election Lifecycle & Status Transitions

Supported statuses:
- `draft` — Initial status for all newly created elections. Editable; candidates can be added/edited/deleted.
- `scheduled` — Upcoming election ready for publication. Editable; candidates can still be managed.
- `active` — Voting is open. Election details and candidate roster are **locked**.
- `completed` — Terminal state after voting concludes.
- `cancelled` — Terminal state for cancelled elections.

### Allowed Transitions (`PATCH /api/elections/:id/status`)

- `draft` &rarr; `scheduled` or `cancelled`
- `scheduled` &rarr; `active` or `cancelled`
- `active` &rarr; `completed`
- `completed` &rarr; *(none — terminal)*
- `cancelled` &rarr; *(none — terminal)*

Before transitioning to `active`, the backend validates that `endDate > startDate` and `endDate` is in the future. Statuses never transition automatically based on clock time alone.

## 2. Backend API Endpoints

All endpoints below require `authenticate` and `authorizeRoles('admin')`.

### Admin Dashboard
- `GET /api/admin/dashboard` — Aggregates election counts by status (`totalElections`, `draftElections`, `scheduledElections`, `activeElections`, `completedElections`, `cancelledElections`), `totalCandidates`, and recent `AuditLog` entries.

### Elections
- `POST /api/elections` — Creates a `draft` election (`title`, `description`, `startDate`, `endDate`) with `createdBy` set from `req.user.id`.
- `GET /api/elections` — Lists elections with pagination (`page`, `limit`), title `search`, `status` filter, and `sort` (`newest` | `oldest`).
- `GET /api/elections/:id` — Returns full election details and associated candidates.
- `PUT /api/elections/:id` — Updates `title`, `description`, `startDate`, `endDate` for `draft` or `scheduled` elections only.
- `PATCH /api/elections/:id/status` — Executes validated status transitions.

### Candidates
- `POST /api/elections/:electionId/candidates` — Adds a candidate (`name`, `description`, `partyOrAffiliation`, `profileImage`) to a `draft` or `scheduled` election. Rejects duplicate names within the same election (`409`).
- `GET /api/elections/:electionId/candidates` — Lists candidates for an election.
- `PUT /api/candidates/:candidateId` — Updates candidate fields (excluding `electionId`) while the election is `draft` or `scheduled`.
- `DELETE /api/candidates/:candidateId` — Deletes a candidate while the election is `draft` or `scheduled`.

## 3. Validation & Security Decisions

- **Role Enforcement:** Admin routes are guarded by `authenticate` and `authorizeRoles('admin')` on the backend as well as `RoleProtectedRoute` on the frontend.
- **Mass Assignment Protection:** Zod schemas strictly extract allowed fields (`status`, `createdBy`, and `electionId` cannot be injected).
- **ObjectId Validation:** All `:id`, `:electionId`, and `:candidateId` parameters are validated before querying MongoDB (`400` on malformed IDs).
- **Locking After Activation:** Once an election is `active`, `completed`, or `cancelled`, editing the election or adding/updating/deleting candidates is blocked.

