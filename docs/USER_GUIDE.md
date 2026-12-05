# SecureBallot User Guide

## For Administrators

1. **Sign In:** Open `http://localhost:5173/login` and log in with your admin credentials.
2. **Create an Election:** Go to **Create Election** (`/admin/elections/create`), enter title, description, start date/time, and end date/time. New elections start as `Draft`.
3. **Add Candidates:** Open the election, click **Manage Candidates**, and add candidates while the election is `Draft` or `Scheduled`.
4. **Assign Voter Eligibility:** On the Election Details page, scroll to **Voter Eligibility Roster** and click **Grant Eligibility** for eligible voters.
5. **Publish Election:** Click **Schedule Election**, then **Publish / Activate**.
6. **Complete & Publish Results:** After voting ends, click **Complete Election**, then **Verify Integrity & Publish Results**. Published results appear on `/results`.

## For Voters

1. **Register & Sign In:** Register at `/register`, then sign in at `/login`.
2. **Discover Elections:** View assigned elections on `/voter/dashboard` or `/voter/elections`.
3. **Cast Your Ballot:** Open an `Active` election, select one candidate, click **Review & Submit Ballot**, and confirm. Save your `receiptRef` confirmation.
4. **View Results:** Once an admin finalizes a completed election, view official results on **Election Results** (`/results`).

