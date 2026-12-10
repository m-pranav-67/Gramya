# GRAMYA Backend

Express 5 + CommonJS JavaScript API backed by MongoDB/Mongoose. The backend is an independent MVP; the current frontend still uses mock data and browser storage and has no agreed HTTP client contract.

## Requirements and setup

- Node.js 20.19 or newer (required by the installed Mongoose 9 release)
- MongoDB Atlas database/user and an Atlas network access rule for the backend host

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Set these values in the local, ignored `backend/.env`:

| Variable | Required | Description |
|---|---|---|
| `PORT` | Yes | HTTP port, 1–65535 |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Private signing secret, at least 32 characters |
| `CLIENT_URL` | Yes | Exact frontend origin allowed by CORS, e.g. `http://localhost:5173` |
| `AI_SERVICE_URL` | Yes | Base URL supplied for Member 3's FastAPI service; no calls are made until its contract is agreed |

Use a private Atlas database user with only the permissions the app needs. Do not commit `.env`, use production credentials in demo data, or paste connection strings into issues/logs.

```powershell
npm run dev
# or
npm start
```

The server validates configuration, connects to MongoDB, and only then opens its HTTP listener. Startup/connection errors are reported without printing credentials. `GET /api/v1/health` returns the standard response envelope with service and database state. The live server is not started if the database connection fails.

## Tests and demo data

```powershell
npm test
```

The automated suite covers configuration validation, health/404 responses, role middleware, password serialization, inventory validation, calculation helpers, approval policies, and safe error responses. Database-backed flows (registration/login persistence, CRUD, Atlas connectivity, transaction workflows) require a configured MongoDB Atlas instance and are not exercised by these local unit tests.

To load fictional demo data, set `SEED_PASSWORD` in the local shell to a private password of at least 12 characters, then run `npm run seed`. The script is idempotent for its demo records and does not print the password. Demo account emails use the reserved `.test` domain. Do not put the value in tracked files or documentation.

## Authentication and access

Send `Authorization: Bearer <token>` on protected endpoints. Tokens expire after 12 hours. Passwords are hashed with bcrypt; password hashes are excluded from user JSON and never returned.

Public registration only accepts `ARTISAN` and `CORPORATE_BUYER`. Operational roles are created by a `SUPER_ADMIN` through `POST /api/v1/auth/users`; this prevents public privilege escalation. The demo seeder creates a synthetic admin, manager, and buyer account using the same local-only `SEED_PASSWORD`.

| Role | Scope / main access |
|---|---|
| `SUPER_ADMIN` | Platform-wide administration |
| `CLUSTER_MANAGER` | Cluster-scoped artisans, inventory, orders, production, approvals, and fulfilment |
| `ARTISAN` | Own artisan profile, tasks, attendance, earnings, and traceability |
| `QUALITY_INSPECTOR` | Quality inspections, product/BOM lookup, and batch traceability |
| `PROCUREMENT_MANAGER` | Inventory, procurement, products/BOMs, and earnings payment marking |
| `CORPORATE_BUYER` | Own orders and related batch/dispatch visibility |

Cluster managers must have a cluster assigned. Buyers cannot assign an order to a cluster; an admin or cluster manager assigns it in the allocation-approval step. Deletion endpoints are intentionally omitted for auditable production/financial records; use status/archive fields where available.

## API conventions

Base URL: `http://localhost:<PORT>/api/v1`

Success response:

```json
{
  "success": true,
  "message": "Operation completed successfully.",
  "data": {}
}
```

Errors use `{ "success": false, "message": "...", "data": null }`. List endpoints accept `page` (default 1) and `limit` (default 20, max 100), and return `data.items` and `data.pagination`. `search` and resource-specific filters are available where described below.

### Endpoint reference

| Method and endpoint | Authentication / role | Request |
|---|---|---|
| `GET /health` | Public | No body. Health result is in `data.status` and `data.database`. |
| `POST /auth/register` | Public; role restricted to `ARTISAN`, `CORPORATE_BUYER` | `{ "name": "...", "email": "...", "password": "...", "role": "ARTISAN" }` |
| `POST /auth/login` | Public | `{ "email": "...", "password": "..." }`; response `data` contains `token` and `user`. |
| `GET /auth/me` | Any authenticated role | No body; returns the current public profile. |
| `POST /auth/users` | `SUPER_ADMIN` | `{ "name": "...", "email": "...", "password": "...", "role": "CLUSTER_MANAGER", "cluster": "<clusterId>" }` |
| `GET /clusters` / `GET /clusters/:id` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | Optional pagination, `search`, `region`, `isActive`. Manager sees their assigned cluster. |
| `POST /clusters` / `PATCH /clusters/:id` | `SUPER_ADMIN` | Cluster fields: `name`, `region`, `address`, `manager`, `isActive`. |
| `GET /artisans` / `GET /artisans/:id` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `ARTISAN`, `QUALITY_INSPECTOR` | Optional pagination, `search`, `cluster`, `status`; artisans see their linked profile. |
| `POST /artisans` / `PATCH /artisans/:id` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | Artisan fields: `user`, `cluster`, `name`, `phone`, `skills`, `status`, `weeklyCapacity`, `joinedAt`. Manager's cluster is enforced by the API. |
| `GET /products` / `GET /products/:id` | Any supported role | Optional pagination, `search`, `category`, `isActive`. |
| `POST /products` / `PATCH /products/:id` | `SUPER_ADMIN`, `PROCUREMENT_MANAGER` | Product fields: `sku`, `name`, `category`, `description`, `unitPrice`, `estimatedLaborCost`, `isActive`. |
| `GET /bom` / `GET /bom/:id` | Any supported role | Optional `product` filter and pagination. |
| `POST /bom` / `PATCH /bom/:id` | `SUPER_ADMIN`, `PROCUREMENT_MANAGER` | `{ "product": "<productId>", "version": 1, "items": [{ "materialName": "...", "quantityPerUnit": 2, "unit": "pieces", "unitCost": 10 }] }` |
| `GET /inventory` / `GET /inventory/:id` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `PROCUREMENT_MANAGER`, `QUALITY_INSPECTOR` | Optional pagination, `search`, `cluster`, `materialName`, `sku`; cluster managers are restricted to their cluster. |
| `POST /inventory` / `PATCH /inventory/:id` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `PROCUREMENT_MANAGER` | Inventory fields: `cluster`, `sku`, `materialName`, `unit`, `onHand`, `reserved`, `reorderLevel`, `unitCost`, `supplier`. Cluster is immutable after creation; reserved stock cannot exceed on-hand stock. |
| `GET /inventory/requirements?productId=...&quantity=...&clusterId=...` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `PROCUREMENT_MANAGER`, `QUALITY_INSPECTOR` | No body. Manager cluster is enforced. Returns BOM material needs, available stock, shortage, and `feasible`. |
| `GET /orders` / `GET /orders/:id` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `PROCUREMENT_MANAGER`, `CORPORATE_BUYER` | Optional pagination and `status`; buyers see only their own orders, managers only their cluster. |
| `POST /orders` | `SUPER_ADMIN`, `CORPORATE_BUYER` | `{ "orderNumber": "GR-EXAMPLE-001", "lineItems": [{ "product": "<productId>", "quantity": 100 }], "dueDate": "2027-01-30T00:00:00.000Z" }`. Prices and totals are calculated from product/BOM data; buyers do not choose a cluster. |
| `POST /orders/:id/approve-allocation` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | Optional `{ "cluster": "<clusterId>" }` for an admin. Manager assigns its own cluster. Records approver/time. |
| `GET /production` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `ARTISAN` | Optional pagination and `status`; scope is platform, cluster, or own tasks. |
| `POST /production` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | `{ "order": "<orderId>", "product": "<productId>", "artisan": "<artisanId>", "quantity": 20, "pieceRate": 45, "dueDate": "2027-01-30T00:00:00.000Z" }`. Creates `PENDING_APPROVAL`. |
| `POST /production/:id/approve` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | No body. Creator cannot approve their own task; successful approval activates it. |
| `POST /production/:id/reject` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | Optional `{ "note": "..." }`. Records reviewer and releases the reserved order allocation. |
| `POST /production/:id/progress` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, owning `ARTISAN` | `{ "units": 5 }`. On completion creates one pending earning and one traceable batch within a MongoDB transaction. |
| `GET /quality` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `QUALITY_INSPECTOR` | Optional pagination and `result`. |
| `POST /quality` | `SUPER_ADMIN`, `QUALITY_INSPECTOR` | `{ "batch": "<batchId>", "checks": [{ "name": "Finish", "passed": true }], "notes": "..." }`. Result is derived from the checks; a complete passing order becomes ready to ship. |
| `GET /attendance` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `ARTISAN` | Optional pagination, `artisan`, `cluster`. |
| `POST /attendance` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `ARTISAN` | `{ "artisan": "<artisanId>", "date": "2026-12-08", "status": "PRESENT", "completedUnits": 4, "notes": "..." }`. Artisan identity/cluster is enforced. One record per artisan/day. |
| `GET /earnings` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `ARTISAN`, `PROCUREMENT_MANAGER` | Optional pagination and `status`. Artisans see only their own records. |
| `POST /earnings/:id/approve` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | No body. Only pending completed-task earnings can be approved. |
| `POST /earnings/:id/reject` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | Optional `{ "note": "..." }`. Only pending earnings can be rejected. |
| `POST /earnings/:id/mark-paid` | `SUPER_ADMIN`, `PROCUREMENT_MANAGER` | No body. Only approved earnings can be marked paid. Records actor/time; does not initiate a payment. |
| `GET /procurement` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `PROCUREMENT_MANAGER` | Optional pagination and `status`. |
| `POST /procurement` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `PROCUREMENT_MANAGER` | `{ "requestNumber": "PR-EXAMPLE-001", "cluster": "<clusterId>", "items": [{ "materialName": "Palm strips", "quantity": 20, "unit": "bundles", "estimatedUnitCost": 95 }] }`. Total is calculated by the API. |
| `POST /procurement/:id/approve` / `POST /procurement/:id/reject` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | Optional reject `{ "note": "..." }`. Requester cannot review their own request. |
| `POST /procurement/:id/confirm` | `SUPER_ADMIN`, `PROCUREMENT_MANAGER` | No body; only approved requests can be confirmed. Records intent; does not place an external purchase. |
| `POST /procurement/:id/receive` | `SUPER_ADMIN`, `PROCUREMENT_MANAGER` | `{ "items": [{ "materialName": "Palm strips", "quantity": 20 }] }`. Only confirmed quantities are added to stock; receipt and procurement update are transactional. |
| `GET /batches` / `GET /batches/trace/:batchNumber` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `ARTISAN`, `QUALITY_INSPECTOR`, `CORPORATE_BUYER` | List is paginated and scoped; trace returns batch, task, artisan, cluster, order, and inspection. Batches are created from completed tasks. |
| `GET /dispatch` | `SUPER_ADMIN`, `CLUSTER_MANAGER`, `CORPORATE_BUYER` | Optional pagination and `status`; buyer sees dispatches for their own orders. |
| `POST /dispatch` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | `{ "dispatchNumber": "DS-EXAMPLE-001", "order": "<readyOrderId>", "batches": ["<approvedBatchId>"], "trackingReference": "..." }`. Includes every approved batch for the order. |
| `PATCH /dispatch/:id/status` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | `{ "status": "PACKED" }`, then `"SHIPPED"` and `"DELIVERED"` in order; may include `trackingReference` at shipping. |
| `GET /ai/status` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | Reports whether configuration exists and whether a contract is implemented. |
| `POST /ai/invoke` | `SUPER_ADMIN`, `CLUSTER_MANAGER` | Returns `501 Not Implemented` until Member 3 supplies an API contract. No AI endpoint or response is fabricated. |

Resource create/update operations return `data.item`; authentication returns `data.token` and `data.user`; order calculation returns `data.order` and `data.costEstimateComplete`. Lists return `data.items` plus pagination metadata.

### Example responses

Login (`200`):

```json
{
  "success": true,
  "message": "Signed in successfully.",
  "data": {
    "token": "<JWT returned by the API>",
    "user": { "id": "<userId>", "name": "Demo Buyer", "email": "buyer@example.test", "role": "CORPORATE_BUYER", "cluster": null }
  }
}
```

Paginated inventory (`200`):

```json
{
  "success": true,
  "message": "Records retrieved successfully.",
  "data": {
    "items": [{ "_id": "<inventoryId>", "materialName": "Palm strips", "unit": "bundles", "onHand": 20, "reserved": 3 }],
    "pagination": { "page": 1, "limit": 20, "total": 1, "pages": 1 }
  }
}
```

Material calculation (`200`):

```json
{
  "success": true,
  "message": "Material requirements calculated successfully.",
  "data": {
    "product": { "id": "<productId>", "name": "Palm-leaf serving tray" },
    "quantity": 10,
    "clusterId": "<clusterId>",
    "materials": [{ "materialName": "Palm strips", "unit": "bundles", "quantityRequired": 30, "available": 17, "shortage": 13, "isSufficient": false }],
    "feasible": false
  }
}
```

Validation/authorization errors use the same envelope and a suitable 4xx status, for example `{ "success": false, "message": "Authentication is required.", "data": null }`. Internal errors return a generic message and never include exception details.

## Business and approval rules

- Material needs are `BOM quantity per unit × order quantity`, grouped by material/unit. Available stock is `max(0, onHand - reserved)`; shortages are explicit.
- Order unit prices come from current Product records. Cost estimates combine BOM material cost and estimated labor; `costEstimateComplete` is false when a BOM is missing.
- Production task quantities cannot exceed order line quantities. Task allocation must first be authorized, then task approval is recorded separately before the task becomes active. Transactions protect task allocation, completion, earnings, batches, receipts, and dispatch transitions.
- A completed task creates one earning (`pieceRate × completed units`) with a unique task reference, initially `PENDING_APPROVAL`. It must be approved before being marked paid.
- Procurement must be reviewed before it can be confirmed, and only confirmed purchases can add received stock. There is no supplier purchasing or payment gateway integration.
- Batch inspection results are calculated from submitted checks. Shipment status advances `READY → PACKED → SHIPPED → DELIVERED`; delivered dispatch updates order fulfilment.

## AI and teammate integration

No Python/FastAPI service, endpoint definitions, or AI contract was present in the inspected repository. `AI_SERVICE_URL` is a configuration placeholder only. The adapter deliberately makes no HTTP call and reports `contractConfigured: false` / `callable: false`; `/ai/invoke` returns 501 rather than a synthetic result.

Before wiring Member 3's service, agree its base URL, endpoint paths, methods, auth, request/response JSON schemas, error format, timeout/retry behavior, and health semantics. Member 1 should agree on role-name mapping (UI labels are title case; API enum values are uppercase), token storage, API base URL, and mapping API order fields into existing mock-oriented view models. Member 4 should align material names/units, status transitions, allocation approvals, and quality/receipt workflows with this contract.
