# SecureBallot Authentication & Authorization (Milestone 4)

## 1. Registration Flow (`POST /api/auth/register`)

1. The client submits `{ fullName, email, password, confirmPassword }`.
2. `registerRateLimiter` limits excessive registration requests per IP.
3. `registerSchema` (Zod) validates field lengths, email format, password strength (minimum 8 characters, at least one letter and one number), and password confirmation match.
4. Any `role` or `accountStatus` field in the request body is ignored; public registration always assigns `role: 'voter'` and `accountStatus: 'active'`.
5. Duplicate emails are rejected with HTTP `409`.
6. The password is hashed with `bcrypt` (12 salt rounds) and stored as `passwordHash`.
7. A `USER_REGISTERED` entry is recorded in `AuditLog` without sensitive data.

## 2. Login Flow (`POST /api/auth/login`)

1. `loginRateLimiter` protects against brute-force attempts.
2. `loginSchema` validates `email` and `password`.
3. The server queries `User` with `.select('+passwordHash')` and compares using `bcrypt.compare()`.
4. Invalid email or password returns a generic HTTP `401` (`Invalid email or password`).
5. Non-active accounts (`suspended`, `pending`) are rejected with HTTP `403`.
6. On success, a signed JWT (`{ sub: userId, role }`) is issued and stored in an `HttpOnly` cookie, and safe user profile fields are returned.

## 3. JWT Authentication & Cookie Handling

- **JWT Secret & Expiry:** Configured via `JWT_SECRET` (required, minimum 32 characters) and `JWT_EXPIRES_IN` (default `1d`). Never hardcoded or exposed to the frontend.
- **HttpOnly Cookie:** Stored under `COOKIE_NAME` (`sb_token`) with `httpOnly: true`, `path: '/'`, `sameSite: COOKIE_SAME_SITE` (`lax` in local HTTP dev), and `secure: COOKIE_SECURE` (`false` for local HTTP `localhost`, `true` in HTTPS production).
- **CORS & Axios:** Backend `cors` sets `credentials: true` for `CLIENT_URL`, and frontend Axios sets `withCredentials: true` so cookies are sent automatically.

## 4. Role-Based Authorization

- `authenticate` middleware verifies the JWT from `req.cookies[COOKIE_NAME]`, loads the user from MongoDB, checks `accountStatus === 'active'`, and attaches `req.user`. Unauthenticated or invalid/expired tokens receive HTTP `401`.
- `authorizeRoles(...allowedRoles)` checks `req.user.role` against the allowed roles and returns HTTP `403` when unauthorized.
- Frontend `ProtectedRoute` and `RoleProtectedRoute` mirror these rules for UX, while backend middleware enforces true security.

## 5. Development-Only Admin Seeding

Run from `SecureBallot/server/`:

```powershell
npm run seed:admin
```

- Reads `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL`, and `SEED_ADMIN_PASSWORD` from `.env`.
- Refuses to run when `NODE_ENV=production`.
- Skips creation if an account with `SEED_ADMIN_EMAIL` already exists.
- Never prints passwords in terminal logs and is never exposed via HTTP.

## 6. API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new `voter` account |
| `POST` | `/api/auth/login` | Public | Authenticate user and set `HttpOnly` JWT cookie |
| `POST` | `/api/auth/logout` | Public | Clear authentication cookie |
| `GET` | `/api/auth/me` | Authenticated | Return current safe user profile |
| `GET` | `/api/auth/admin-check` | `admin` | Verify admin-only authorization |
| `GET` | `/api/auth/voter-check` | `voter` | Verify voter-only authorization |

## 7. Security Decisions

- Passwords are never stored or logged in plain text, and `passwordHash` has `select: false` in Mongoose.
- Mass assignment is prevented by Zod validation and explicit field mapping.
- Role claims are verified from the signed JWT and database user record, never from `localStorage` or client-supplied role fields.

