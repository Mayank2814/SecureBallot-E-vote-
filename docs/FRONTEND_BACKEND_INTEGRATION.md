# SecureBallot Frontend-Backend Integration (Milestone 10)

## 1. Architecture Overview

SecureBallot connects a React + Vite frontend (`client/`) to an Express + MongoDB replica-set backend (`server/`) over credentialed HTTP+JSON (`withCredentials: true`), with offline `SHA256-v1` verification via the C++ CLI (`cpp-integrity/`).

## 2. API Service Layer (`client/src/services/api.js`)

- **Base URL:** Configured via `VITE_API_BASE_URL` (default `http://localhost:5000/api` in `client/.env`).
- **Credentials:** `withCredentials: true` ensures `HttpOnly` JWT cookies (`sb_token`) are sent automatically.
- **Session Expiry Interceptor:** Any `401` response from a protected endpoint triggers `unauthorizedHandler` in `AuthContext`, clearing user state so `ProtectedRoute` redirects to `/login`.
- **Error Formatting:** `extractApiErrorMessage()` converts network outages and API errors into safe user-facing messages.

## 3. Authentication & Role Routing

- **Register (`/register`):** Calls `POST /api/auth/register` and redirects to `/login` on success.
- **Login (`/login`):** Calls `POST /api/auth/login`, updates `AuthContext`, and navigates `admin` &rarr; `/admin/dashboard` or `voter` &rarr; `/voter/dashboard`.
- **Session Persistence:** On page refresh, `AuthProvider` calls `GET /api/auth/me` to restore the active session without storing tokens in `localStorage`.
- **Logout:** Calls `POST /api/auth/logout` to clear the `HttpOnly` cookie and resets `AuthContext`.

## 4. Admin Workflow

- **Dashboard (`/admin/dashboard`):** Fetches `GET /api/admin/dashboard` for live registered voter, election, candidate, and audit log counts.
- **Election Lifecycle (`/admin/elections`, `/admin/elections/create`, `/admin/elections/:id`, `/admin/elections/:id/edit`):** Full CRUD, search/filter/pagination, status transitions (`draft` &rarr; `scheduled` &rarr; `active` &rarr; `completed` / `cancelled`), and **Voter Eligibility** management (`GET/PUT /api/elections/:electionId/eligibility`).
- **Candidates (`/admin/elections/:id/candidates`):** Add, edit, and delete candidates while `draft` or `scheduled`.

## 5. Voter & Voting Workflow

- **Dashboard (`/voter/dashboard`) & Discovery (`/voter/elections`):** Fetches `GET /api/voter/dashboard` and `GET /api/voter/elections` scoped to eligible elections.
- **Profile (`/voter/profile`):** Displays safe user profile fields from `AuthContext`.
- **Ballot Submission (`/voter/elections/:id`):** Displays candidates, enforces confirmation before submission, submits via `POST /api/votes/submit` (atomic MongoDB transaction + `SHA256-v1` hash chain), displays a privacy-preserving receipt (`receiptRef` without candidate selection), and updates participation status.

## 6. Running Locally (Windows PowerShell)

1. Ensure MongoDB is running as replica set `rs0` on `localhost:27017`.
2. Seed the development admin (once):
   ```powershell
   cd "c:\Users\Mayank Sagar\Desktop\Project\SecureBallot\server"
   npm run seed:admin
   ```
3. Start the backend:
   ```powershell
   cd "c:\Users\Mayank Sagar\Desktop\Project\SecureBallot\server"
   npm run dev
   ```
4. Start the frontend:
   ```powershell
   cd "c:\Users\Mayank Sagar\Desktop\Project\SecureBallot\client"
   npm run dev
   ```
5. Open `http://localhost:5173`.

