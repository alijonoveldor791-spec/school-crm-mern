# TESTING — E’tirof ERP v1.0

Unit Vitest, API integration with real replica-set test Mongo, Playwright E2E, accessibility, load and security tests. Fixtures synthetic only. Every R01–R20 maps to acceptance tests in CI; no release on failed critical test.
| ID | Scenario / expected |
|---|---|
| T01 R01–03 | Branch A user requests B ID/list/export/socket → denied; multi-role scope correct; blocked branch read/write policy enforced |
| T02 R04–05 | Excel preview duplicate, leading zero, wrong branch, retry; profile token replay denied; promotion preserves history |
| T03 R06–07 | Lead converts once, contract template version and PDF/DOCX correct |
| T04 R08–10 | 3m × 10/20 − 10% − 100k = 1.25m; 100% grant zero; worker duplicate no second invoice |
| T05 R09–11 | 500k partial leaves 750k; split tenders match; advance allocation no new cash; refund/reversal reconcile |
| T06 R12–13 | Concurrent withdrawals cannot make cash negative; transfer clearing and consolidation correct; close blocks edits |
| T07 R14 | Payroll models, multi-branch, avans, rounding, approved snapshot and no double expense |
| T08 R15–16 | Aging, report filters, P&L vs cash flow, exports match ledger; internal transfer eliminated |
| T09 R17 | Timetable collision, teacher scope, attendance correction, stock negative block, kitchen/route history |
| T10 R18 | Webhook replay/invalid signature, bot scope, retry/dedupe, delivery failures |
| T11 R19 | MFA, session revoke, audit, malicious file, restore and reconciliation |
| T12 R20 | Mobile/desktop, keyboard, light/dark, PWA no sensitive cache |
Additional property tests debit=credit, allocations bounded, no negative cash, idempotency, concurrent approval, rollback on DB failure. Load target proposed 100 concurrent users, 1000+ students, 95th percentile common reads <500ms under agreed test hardware, export async. UAT with director/admin/buxgalter in one pilot branch; reconcile opening balances and a full monthly cycle before rollout.
