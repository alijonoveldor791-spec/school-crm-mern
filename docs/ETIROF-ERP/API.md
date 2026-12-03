# API — E’tirof ERP v1.0

REST JSON /api/v1; pagination cursor+limit max100, filter whitelist, sort whitelist. Errors {code,message,fieldErrors,requestId}; 401 unauthenticated, 403 forbidden, 404 scoped missing, 409 duplicate/version/closed period, 422 validation, 429 rate limit. Amount string, ISO date. Mutations Zod validation; If-Match/version for updates; Idempotency-Key for financial commands. OpenAPI generated and contract tests.
| Endpoint family | Methods / commands |
|---|---|
| /auth | POST login, mfa/verify, refresh, logout, invite/claim; GET me, sessions; DELETE sessions/:id |
| /branches, users, roles, memberships | GET/POST, GET/PATCH :id; POST :id/block, archive, grant |
| /students, guardians, classes, enrollments | GET/POST/PATCH; POST students/:id/transfer, archive, profile/submit, approve; classes/promote |
| /imports, exports, files | POST preview, :id/commit, :id/rollback; GET :id/status, download; signed upload |
| /tariffs, discounts, categories, contracts | GET/POST/PATCH; POST :id/submit, approve, render, renew, cancel |
| /invoices | GET; POST generate/preview, generate/commit, :id/adjust |
| /payments | GET/POST; POST :id/post, reverse, refund; GET :id/receipt |
| /expenses, transfers, payroll | GET/POST; POST :id/submit, approve, reject, post; transfers/:id/send, receive; payroll/calculate |
| /accounts, cash-closures, periods | GET/POST; POST reconcile, close, reopen |
| /leads, tasks | GET/POST/PATCH; POST leads/:id/transition, convert |
| /employees, timesheets, payroll-rules | GET/POST/PATCH; POST approve |
| /subjects, timetable, lessons, attendance, grades, homework, exams | GET/POST/PATCH; POST publish, approve |
| /warehouses, stock-moves, assets, menus, recipes, vehicles, routes | GET/POST/PATCH; POST stock-moves/:id/post |
| /reports | GET summary, cash-flow, pnl, debt, payroll, admissions, audit; POST export |
| /notifications, integrations | GET/PATCH preferences; POST webhooks/:provider, telegram/link |

Payment example POST /payments {studentId, tenders:[{accountId,method,amount:"500000"}], allocations:[{invoiceId,amount:"500000"}], effectiveDate:"2026-12-03"}; server derives scope and totals. Response 201 {id,status,amount,receiptId}; retry same key returns original, different payload 409. Approval endpoint checks actor and current state. No generic PATCH on posted ledger. All lists and exports scope-filtered.
