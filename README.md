# Legal CRM API (Node.js)

REST API for [Legal CRM](https://github.com/mavcycyan/legal-crm-app), an Angular CRM for a law firm.

This is a Node.js port of the original Laravel API that runs the real application. The routes, request params and response format are kept the same, so the Angular app works with this backend without changes. The database here is SQLite with no real data. You create the first admin yourself.

## Stack

- Node.js 20.6+, Express 4
- SQLite via better-sqlite3 (synchronous, with transactions)
- JWT auth (jsonwebtoken), bcryptjs
- multer for file uploads, morgan, cors
- `node:test` for tests

## Structure

```
config/       env config
controller/   request handlers: take params from the request, call a service, send the response
db/           schema.sql, connection, init script
middleware/   auth (JWT), roles, uploads, error handling
model/        data access; Finances.js covers all four fee/payment types
routes/       route groups by role, same as the original api.php
service/      business logic: validation, queries, transactions; no req/res, errors are thrown
utils/        response format, service errors, list queries, validation, JSON columns, dates
tests/        API tests
```

## Getting started

```bash
cp .env.example .env      # set JWT_SECRET and ADMIN_PASSWORD
npm install
npm run db:init           # creates tables, roles and the first super admin
npm run dev               # http://localhost:8000
```

For the frontend, set `api_url` in `legal-crm-app/src/globals/globals.ts` to this server and add the frontend origin to `CORS_ORIGINS`.

```bash
npm test
```

## Roles

| id | role     | access                                      |
|----|----------|---------------------------------------------|
| 1  | root     | everything: users, archives, deleting       |
| 2  | director | everything: users, archives, deleting       |
| 3  | lawyer   | clients, subscribers, their works and fees  |
| 4  | advocate | advocate cases, works and clients           |

## API overview

All routes are under `/api` and need `Authorization: Bearer <token>`, except `/api/login`.

| Area | Routes |
|------|--------|
| Auth | `POST /login`, `POST /register`, `POST /password_reset/:id` |
| Users | `/users`, `/users/:id`, `PUT /users/activity/:id` |
| Clients | `/clients`, `/clients/:id`, `PUT /clients/activity/:id`, `/archive/clients` |
| Client works | `/client_works`, `/client_works/:id`, `/client_works/:id/files` |
| Subscribers | `/subscribers`, `/subscribers/:id`, `/archive/subscribers`, `PUT /subscribers_stop_reason/:id` |
| Subscriber works | `/subscriber_works`, `/subscriber_works/:id`, `/subscriber_works/:id/files` |
| Advocates | `/advocates`, `/advocates_categories`, `/advocates_cases`, `/advocates_works`, `/advocates_clients`, `/archive/advocates_cases` |
| Finances | `GET /fin/:type/prices`, `GET /fin/:type/prices/:id`, `PUT /fin/:type/prices_bulk_update` (`type`: `clientworks`, `subscribers`, `subscriberworks`, `advocatecases`) |
| Calculations | `/calculations/subscribers`, `/calculations/subscribers/:id` |

List endpoints accept the same query params as the original API: `pag_size`, `pag_offset`, `sort_field`, `sort_dir`, `filt_<field>`, `srch_<field>`.

Response format:

```json
{ "success": true, "data": [], "message": "...", "all_items": 42 }
```

Validation errors come back as `{ "success": false, "message": "Validation Error.", "data": { ... } }` with HTTP 200. The original API did the same, and the frontend relies on it.

## What changed compared to the original API

- Sort, filter and search params only accept whitelisted columns. In the original, query params went into SQL as column names.
- Errors return a short message with no stack traces.
- Deleting a client, work, subscriber or case also deletes its fees, payments, files and calculations.
- The four finance types were four copies of the same service. Here they are one module with a config.
- JWT replaces Sanctum. A password reset bumps `token_version`, which logs the user out everywhere.
- Inactive users can't log in.
- The case archive returns client names, and the "all cases" list returns advocate and client names.
- Array columns are stored as JSON instead of PHP `serialize()`.

## Note

This is a portfolio copy of a real project built for a law firm. All data, names and domains were removed.
