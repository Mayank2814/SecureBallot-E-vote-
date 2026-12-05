# SecureBallot Voter Dashboard & Election Discovery (Milestone 6)

## 1. Voter Dashboard Features

Authenticated voters (`role: 'voter'`) have access to:
- **Voter Dashboard (`/voter/dashboard`):** Displays a personalized welcome header, live MongoDB statistics (`eligibleElections`, `activeElections`, `upcomingElections`, `completedElections`, `participatedElections`), and a summary of eligible elections.
- **Available Elections (`/voter/elections`):** Searchable, filterable (`all`, `active`, `scheduled`, `completed`), sortable (`startDate` earliest/latest), and paginated list of elections the voter is eligible for.
- **Election Details (`/voter/elections/:id`):** Shows complete election details, schedule, candidate roster, eligibility verification status, and the voter's own participation status.
- **Voter Profile (`/voter/profile`):** Displays `fullName`, `email`, `role`, and `accountStatus` without exposing password hashes or tokens.

## 2. Backend Voter API Endpoints

All endpoints below require `authenticate` and `authorizeRoles('voter')`, and derive the voter identity strictly from `req.user.id` (never from request parameters).

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/voter/dashboard` | Returns voter's safe profile and aggregated eligible/participated election counts |
| `GET` | `/api/voter/elections` | Returns paginated, searchable, filterable list of eligible elections (`scheduled`, `active`, `completed`) |
| `GET` | `/api/voter/elections/:id` | Returns election details, candidates, eligibility status, and voter's own participation status |

## 3. Eligibility, Participation & Privacy Protections

- **Eligibility Enforcement:** Only elections with a `VoterEligibility` record where `eligibilityStatus === 'eligible'` for `req.user.id` are returned. Requests to `/api/voter/elections/:id` by an ineligible voter receive HTTP `403`.
- **Draft Isolation:** `draft` elections are excluded from voter discovery.
- **Participation Privacy:** Queries `VoterParticipation` scoped strictly to `{ electionId, voterId: req.user.id }`, returning only `{ hasVoted, submittedAt }`. Other voters' identities, participation statuses, `Ballot` documents, and candidate selections are never exposed.

