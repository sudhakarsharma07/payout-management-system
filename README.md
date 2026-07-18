# User Payout Management System

Low-Level Design + working implementation for managing affiliate sale payouts:
advance payouts (10% of pending earnings), post-reconciliation final settlement,
withdrawal restrictions, and failed-payout recovery.

## 1. Problem Recap

- Every sale starts as `pending`.
- While pending, the user is eligible for a one-time **advance payout of 10%** of that sale's earning.
- An admin later **reconciles** each sale to `approved` or `rejected`:
  - **Approved** → user gets `earning - advancePaid` on top of what they already received.
  - **Rejected** → the advance already paid is clawed back (`-advancePaid`).
- A user can withdraw **once every 24 hours**.
- If a withdrawal later fails/is cancelled/rejected (e.g. bank bounce), the amount must be **credited back** to the withdrawable balance so the user can retry.

## 2. Entities & Schema

```
User
 ├─ _id
 ├─ name, email
 ├─ pendingBalance        (sum of earnings still awaiting reconciliation)
 ├─ withdrawableBalance    (cash the user can actually withdraw right now)
 └─ lastWithdrawalAt       (drives the 24h cooldown)

Sale
 ├─ _id
 ├─ userId → User
 ├─ brand
 ├─ earning
 ├─ status: pending | approved | rejected
 ├─ advancePaid: boolean   (idempotency guard — the crux of the assignment)
 ├─ advanceAmount: number
 └─ reconciledAt

Transaction (immutable ledger — source of truth for money movement)
 ├─ _id
 ├─ userId → User
 ├─ saleId → Sale (nullable)
 ├─ withdrawalId → Withdrawal (nullable)
 ├─ type: ADVANCE_PAYOUT | FINAL_SETTLEMENT | WITHDRAWAL | WITHDRAWAL_REVERSAL
 └─ amount (signed: + credit, - debit)

Withdrawal
 ├─ _id
 ├─ userId → User
 ├─ amount
 ├─ status: initiated | completed | failed | cancelled | rejected
 └─ failureReason
```

**Relationships:** `User 1─N Sale`, `User 1─N Transaction`, `User 1─N Withdrawal`,
`Sale 1─N Transaction` (advance + settlement entries), `Withdrawal 1─N Transaction`
(withdrawal + any reversal).

**Indexes:** `Sale({status, advancePaid})` for the advance job's query;
`Sale({userId})`, `Transaction({userId})`, `Withdrawal({userId})` for per-user lookups.

## 3. Class / Service Design

All business logic lives in `PayoutService` (`src/services/PayoutService.js`) as a
single responsibility layer between the routes and the models:

- `processAdvancePayouts()` — the advance payout job
- `reconcileSale(saleId, status)` — admin reconciliation
- `requestWithdrawal(userId, amount)` — withdrawal with 24h + balance checks
- `handleWithdrawalFailure(withdrawalId, reason)` — Question 2 recovery
- `markWithdrawalCompleted(withdrawalId)`

Routes (`src/routes/*.js`) stay thin — they just validate input shape and delegate.

## 4. API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/users` | Create a user |
| GET | `/api/users/:id` | Get user |
| POST | `/api/sales` | Create a sale (defaults to `pending`) |
| GET | `/api/sales?userId=&status=` | List sales |
| POST | `/api/sales/:id/reconcile` | `{ status: 'approved' \| 'rejected' }` |
| POST | `/api/payouts/advance/run` | Manually trigger the advance payout job |
| POST | `/api/payouts/withdraw` | `{ userId, amount }` |
| POST | `/api/payouts/withdraw/:id/complete` | Mark withdrawal successful |
| POST | `/api/payouts/withdraw/:id/fail` | `{ reason: 'failed'\|'cancelled'\|'rejected' }` — credits money back |
| GET | `/api/payouts/balance/:userId` | Current balances |
| GET | `/api/payouts/ledger/:userId` | Full transaction history |

## 5. Key Design Decisions & Trade-offs

1. **Idempotent advance payouts via `advancePaid` flag + atomic `findOneAndUpdate`.**
   The job's query is `{status: 'pending', advancePaid: false}`, and the write uses the
   same filter, so even if the cron job fires twice or two workers race, only one write
   succeeds per sale — no double payment, no distributed lock needed.

2. **Immutable ledger (`Transaction`) as source of truth, `User.withdrawableBalance` as a cache.**
   Every credit/debit is recorded permanently. The denormalized balance on `User` is for
   fast reads on the hot path (checking withdrawal eligibility), but can always be rebuilt
   by summing the ledger — useful for audits or fixing drift.
   *Trade-off:* extra write per operation vs. strong auditability; chosen because this is
   financial data where traceability matters more than saving one write.

3. **24-hour withdrawal cooldown via `lastWithdrawalAt` timestamp check**, done in the
   same service call that mutates the balance. In a multi-instance deployment this should
   be wrapped in a Mongo transaction or use `findOneAndUpdate` with a time-based filter to
   avoid a race where two withdrawal requests land in the same instant.

4. **Failed payout recovery reverses the ledger rather than deleting the original
   withdrawal record.** This preserves history (you can see a withdrawal was attempted and
   failed) instead of silently erasing it — important for support/dispute resolution.
   *Design choice:* the 24h cooldown is **not** reset on failure, to prevent a user from
   using repeated failed withdrawal attempts to bypass the cooldown. This is called out
   explicitly since it's a judgment call the assignment leaves open.

5. **Reconciliation is one-way and single-fire** — a sale can only be reconciled once
   (`reconcileSale` throws if `status !== 'pending'`), preventing double-settlement.

## 6. Edge Cases Handled

- Advance job re-run / concurrent run → no duplicate payout (atomic guard).
- Sale reconciled twice → rejected with an error.
- Withdrawal requested before 24h has passed → rejected with hours-remaining in the message.
- Withdrawal amount exceeds withdrawable balance → rejected.
- Withdrawal fails after being deducted → amount is credited back automatically.
- Sale rejected with zero advance paid → adjustment is simply `0`, no negative balance created incorrectly.

## 7. Running Locally

### Backend

```bash
npm install
cp .env.example .env      # edit MONGO_URI if needed
npm run seed               # loads the assignment's example: 3 pending sales, ₹40 each
npm run dev                 # starts server on :5000
```

### Frontend (optional admin console)

A small React (Vite) dashboard is included in `frontend/` for exercising the API visually —
create users, log sales, run the advance job, reconcile, withdraw, and simulate a failed
withdrawal being credited back. It's a thin client over the same API described below; the
backend works standalone via curl/Postman without it.

```bash
cd frontend
npm install
cp .env.example .env       # points at http://localhost:5000/api by default
npm run dev                 # starts on :5173
```

Then, to reproduce the assignment's worked example (expected final payout ₹68):

```bash
# 1. Trigger advance payouts (10% of 40 = ₹4 per sale, 3 sales)
curl -X POST http://localhost:5000/api/payouts/advance/run

# 2. Reconcile: reject one, approve two
curl -X POST http://localhost:5000/api/sales/<saleId1>/reconcile -H "Content-Type: application/json" -d '{"status":"rejected"}'
curl -X POST http://localhost:5000/api/sales/<saleId2>/reconcile -H "Content-Type: application/json" -d '{"status":"approved"}'
curl -X POST http://localhost:5000/api/sales/<saleId3>/reconcile -H "Content-Type: application/json" -d '{"status":"approved"}'

# 3. Check balance -> should be ₹68 withdrawable
curl http://localhost:5000/api/payouts/balance/<userId>
```

## 8. Tech Stack

**Backend:** Node.js, Express, MongoDB (Mongoose), node-cron for the scheduled advance-payout job.
**Frontend:** React + Vite, plain CSS (no framework), calling the backend over `fetch`.

## 9. Project Structure

```
payout-system/
├── src/                    # backend (Express API)
│   ├── models/
│   ├── services/PayoutService.js
│   ├── routes/
│   ├── jobs/advancePayoutJob.js
│   └── config/
├── frontend/                # React admin console
│   └── src/
│       ├── components/
│       ├── App.jsx
│       └── api.js
└── README.md
```
