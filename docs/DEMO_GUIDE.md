# SecureBallot Live Demonstration Guide

1. **Start Services:** Confirm MongoDB (`rs0`) is running, start `server` (`npm run dev`), and start `client` (`npm run dev`).
2. **System Health:** Show the landing page (`http://localhost:5173`) displaying Frontend Online, Backend API Online, and MongoDB Connected.
3. **Voter Registration:** Register a demo voter at `/register` and show redirect to `/login`.
4. **Admin Setup:** Log in as Admin (`admin@secureballot.local`), show live stats on `/admin/dashboard`, create an election, add 2+ candidates, grant eligibility to the demo voter, and transition `Draft` &rarr; `Scheduled` &rarr; `Active`.
5. **Voting & Privacy:** Sign out, log in as the demo voter, cast a ballot, show the receipt (`receiptRef` without candidate name), and attempt a second vote to demonstrate duplicate prevention.
6. **Results & Integrity Verification:** Log in as Admin, complete the election, click **Verify Integrity & Publish Results**, and open `/results` to show the winner banner, bar chart, and donut chart.
7. **Offline C++ Verification:** Export ballots via `GET /api/elections/:id/export-ballots` and run `.\build\ballot-verifier.exe <file.json>` to demonstrate `Status: VALID` (and `Status: INVALID` if a candidate or hash is modified).

