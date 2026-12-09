# SecureBallot 🗳️

A web-based electronic voting system built to make election management and voting more secure, transparent, and easy to manage.

SecureBallot allows administrators to create elections, voters to cast votes, and authenticated users to view published election results.

## Features

- User registration and login with role-based access.
- Admin dashboard for managing elections and candidates.
- Voter eligibility verification.
- Secure voting with duplicate vote prevention.
- Anonymous ballot storage.
- SHA-256 hash chain for ballot integrity.
- Independent ballot verification using C++.
- Audit logging.
- Election results dashboard with charts and winner details.

## Tech Stack

| Frontend | Backend | Database | Other |
|---|---|---|---|
| React.js | Node.js | MySQL 8.x | C++ |
| Tailwind CSS | Express.js | Prisma ORM | SHA-256 |
| Axios | JWT | SQL | Recharts |
| React Router | bcrypt | | Vite |
| | Zod | | Git & GitHub |

## Project Structure

```text
SecureBallot/
├── client/          # React frontend
├── server/          # Express backend
├── cpp-integrity/   # C++ ballot verifier
├── docs/            # Project documentation
├── README.md
└── .gitignore
```

## Getting Started

**1. Clone the repository**

```bash
git clone https://github.com/Mayank2814/SolveSphere.git
cd SolveSphere
```

**2. Install backend dependencies**

```bash
cd server
npm install
```

**3. Configure the MySQL database**

Make sure MySQL Server is running and create the database:

```sql
CREATE DATABASE secureballot;
```

**4. Configure environment variables**

Create a `.env` file inside the `server` directory:

```env
PORT=5000
NODE_ENV=development
DATABASE_URL="mysql://USERNAME:PASSWORD@localhost:3306/secureballot"
JWT_SECRET=your_secret_key
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
```

Replace `USERNAME` and `PASSWORD` with your MySQL credentials.

**5. Generate Prisma Client and apply migrations**

```bash
npx prisma generate
npx prisma migrate deploy
```

For a fresh development database where migrations need to be created, use:

```bash
npx prisma migrate dev
```

**6. Install frontend dependencies**

Open another terminal:

```bash
cd client
npm install
```

**7. Run the application**

Backend:

```bash
cd server
npm run dev
```

Frontend (in another terminal):

```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

## Ballot Integrity

SecureBallot uses a SHA-256-based hash chain to verify ballot record integrity.

Each ballot is linked to the previous record through its hash. A separate C++ program verifies exported ballot records and detects modifications or inconsistencies.

MySQL transactions are used to maintain consistency during vote submission, while Prisma ORM handles database operations and relationships.

## Results Dashboard

The `/results` page allows authenticated admins, voters, and candidates to view published election results.

It includes candidate-wise vote counts, percentage distribution, charts, and winner information.

Results are published after election finalization and successful integrity verification.
