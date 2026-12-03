# DATABASE — E’tirof ERP v1.0

Barcha filialga tegishli kolleksiyalar: _id ObjectId, organizationId, branchId, createdAt, updatedAt, createdBy, version; global obyektlarda branchId yo‘q, scope aniq. Unique/indexlar organizationId bilan boshlansin. PII encrypted fields; qidirish uchun keyed hash. Pul Decimal128 string API. UTC timestamps, localDate YYYY-MM-DD, period YYYY-MM.
| Kolleksiya | Asosiy maydonlar / indeks |
|---|---|
| organizations, branches | name, logo, status, capacity, settings; unique org+code |
| users, memberships, roles, permissions, sessions | loginHash, passwordHash, userId, branchId, roleIds, grants, denies, expiresAt TTL |
| students, guardians, guardianLinks | FISH, birthDate, encrypted IDs, photo, contacts, status; unique verified document hash; guardian verification |
| enrollments, classes, academicYears | studentId, classId, branchId, start/end, language, capacity; active enrollment unique |
| contracts, contractTemplates | studentId, enrollmentId, number unique, version, fileId, dates, status |
| tariffs, discounts, calendars, attendance | categoryId, scope, effective dates, rate, approvedBy; attendance unique student+session |
| categories, invoices, invoiceLines, adjustments | enrollmentId, period, categoryId, amount, dueDate, snapshots, status; unique recurring key |
| payments, tenders, allocations, refunds | studentId, amount, method, invoiceId, paymentId, idempotencyKey unique |
| accounts, journals, journalLines, cashClosures, transfers | accountId, debit, credit, sourceId, period, balance, state; journal source unique |
| expenses, suppliers, payables, budgets | category, amount, dueDate, approval, supplierId |
| employees, employment, timesheets, payrollRuns, payrollLines, payrollRules | employeeId, branchId, model, hours, rate, effective dates; unique employee+branch+period |
| leads, leadEvents, tasks | stage, source, assignee, dueAt, convertedStudentId unique sparse |
| subjects, rooms, timetable, lessons, grades, homework, exams | classId, teacherId, time, term, scale, score |
| warehouses, items, stockMoves, assets, recipes, menus, vehicles, routes, riders | quantity, unit, cost, lot, expiry, assignedId, routeId |
| files, imports, exports, approvals, auditLogs, outbox, notifications, webhookEvents, counters, periods | status, actor, hash, payload, retryAt, idempotency, unique provider event, sequence, period state |

References validated in same scope, no cross-branch arbitrary IDs. Indexes for invoices branch+period+dueDate, students branch+status+class via enrollment, journal lines account+date, audit actor+date. Migrations versioned, dry-run, backup; no destructive automatic migration. Financial collections append-only for posted entries. Outbox worker lease and retries.
