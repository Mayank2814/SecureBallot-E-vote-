# SecureBallot

An academic electronic voting platform built with React, Vite, Tailwind CSS, Node.js, Express, MongoDB (replica set `rs0`), and an independent C++11 (`MinGW G++ 6.3.0`) `SHA256-v1` integrity verification module.

> **Disclaimer:** SecureBallot is an academic prototype developed for educational purposes. It is **not** a certified election system for government or production use.

## Key Features

- **Role-Based Authentication:** `bcrypt` password hashing, `HttpOnly` JWT cookies, brute-force rate limiting, and separate Admin & Voter portals.
- **Admin Election Management:** Create, edit, schedule, publish, complete, and cancel elections; manage candidates (locked once voting begins); assign voter eligibility.
- **Voter Discovery & Secure Voting:** Eligible-only election discovery, atomic ballot submission via MongoDB multi-document transactions, one-vote-per-voter enforcement, and privacy-preserving receipts.
- **Privacy-Aware Architecture:** `VoterParticipation` tracks *who* voted without `candidateId`; `Ballot` stores *what* was chosen without `voterId` or PII.
- **SHA256-v1 Hash-Chain & C++ Verifier:** Every ballot is cryptographically chained per election and independently verifiable offline via `cpp-integrity/build/ballot-verifier.exe`.
- **Election Results Dashboard (`/results`):** Integrity-verified aggregate tallies, winner/tie detection, and responsive charts accessible to all authenticated users after finalization.

## Project Structure

- `client/` — React + Vite + Tailwind CSS frontend
- `server/` — Node.js + Express + MongoDB (Mongoose) backend API
- `cpp-integrity/` — Standalone C++11 SHA-256 integrity verifier (`MinGW G++ 6.3.0`)
- `docs/` — Architecture, security, testing, user, demo, and final project reports

## Quick Start (Windows PowerShell)

1. Ensure MongoDB 9.0.8 is running as replica set `rs0` on `localhost:27017`.
2. Seed the development admin (once):
   ```powershell
   cd server
   npm run seed:admin
   ```
3. Start the backend:
   ```powershell
   cd server
   npm run dev
   ```
4. Start the frontend:
   ```powershell
   cd client
   npm run dev
   ```
5. Open `http://localhost:5173`.
