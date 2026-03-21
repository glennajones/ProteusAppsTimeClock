# TimeClock Kit — Deep Architectural Analysis

_Generated: March 18, 2026. Full source review of shared schema, server routes, storage layer, event emitter, trust boundary, business rules, and frontend pages._

---

## 1. What This System Is

TimeClock Kit is a **portable, single-tenant, full-stack workforce time-tracking application** built to be embedded into (or run alongside) larger HR/workforce management platforms. Its primary design goal is to be a **standalone time-of-record system** that:

- Captures clock-in / clock-out punches from employees via kiosk terminals or a browser-based self-service portal.
- Tracks *which job or task* each punch belongs to (optional, configurable).
- Enforces geographic boundaries (geofencing) for punch validity.
- Emits structured, signed outbound events to external orchestration systems (primarily **EPOCH**, secondarily **Kentro**).
- Consumes inbound identity events from external systems (EPOCH → HUMAN_UPSERTED webhook).
- Provides a full admin portal for employee management, punch history, editing with audit trails, and configurable pay period reporting.

The system deliberately **does not create humans** — employees exist here only because an external workforce management system told it about them via the HUMAN_UPSERTED event.

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js (TypeScript) |
| Backend framework | Express.js |
| Frontend framework | React 18 |
| Build tool (frontend) | Vite |
| Build tool (backend) | esbuild |
| Database | PostgreSQL (Neon cloud-hosted) |
| ORM | Drizzle ORM |
| Schema validation | Zod (via drizzle-zod) |
| Server-side auth | express-session (httpOnly cookies) |
| Password hashing | bcrypt |
| UI components | Shadcn UI on Radix UI primitives |
| Styling | Tailwind CSS |
| Server state (frontend) | TanStack Query (React Query v5) |
| Routing (frontend) | Wouter |
| Geolocation math | Haversine (custom), Ray Casting (custom) |
| Timezone math | date-fns-tz |

---

## 3. Repository Structure

```
/
├── shared/
│   ├── schema.ts          # All DB tables, Drizzle relations, Zod schemas, TS types
│   ├── rules.ts           # Pure business logic (rounding, validation, hours calc, geo)
│   └── licensing.ts       # Feature flag / license key validation
│
├── server/
│   ├── index.ts           # App entry point, session config, retry worker startup
│   ├── db.ts              # Drizzle DB connection
│   ├── routes.ts          # ALL API route handlers (~2400 lines)
│   ├── storage.ts         # IStorage interface + DatabaseStorage implementation
│   ├── event-emitter.ts   # EPOCH + Kentro outbound event logic + retry worker
│   ├── trust-boundary.ts  # Proteus HMAC authentication middleware
│   └── utils/
│       └── identityResolver.ts  # canonicalId → email fallback employee lookup
│
└── client/
    └── src/
        ├── App.tsx          # Router, TanStack Query provider setup
        ├── pages/
        │   ├── kiosk.tsx               # Public kiosk terminal
        │   ├── employee-login.tsx      # Employee portal auth
        │   ├── employee-dashboard.tsx  # Employee self-service portal
        │   ├── employee-help.tsx
        │   ├── admin-login.tsx
        │   ├── admin.tsx               # Admin shell / nav
        │   ├── admin-employees.tsx     # Employee management
        │   ├── admin-punches.tsx       # Punch history + editing + audit
        │   ├── admin-reports.tsx       # Reporting dashboard
        │   ├── admin-settings.tsx      # Company/site/job config
        │   ├── admin-api-integration.tsx
        │   └── admin-help.tsx
        └── components/
            └── ui/                    # Shadcn components
```

---

## 4. Database Schema (PostgreSQL / Drizzle)

### 4.1 Entity Relationship Overview

```
companies
  ├── sites (1:many)         ← timezone, geofence per location
  ├── jobs (1:many)          ← optional job/task tracking
  ├── employees (1:many)     ← WorkerPersonas from external system
  │     └── punches (1:many) ← time records with optional jobId
  │           └── punchAuditHistory (1:many)  ← edit trail
  ├── systemSettings (1:1)
  ├── activityLogs (1:many)
  ├── companyFeatures (1:many)  ← licensing/feature flags
  ├── apiIntegrationKeys (1:many)
  ├── payRateAuditHistory (1:many)
  └── outboundEvents (1:many)   ← EPOCH delivery queue
```

### 4.2 Table Definitions (all columns)

#### `companies`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| name | varchar(128) | |
| logoUrl | varchar(255) | nullable |
| primaryColor | varchar(16) | nullable |
| secondaryColor | varchar(16) | nullable |
| authMethod | varchar(32) | `"pin"` \| `"face_recognition"`, default `"pin"` |
| payPeriodType | varchar(16) | `"weekly"` \| `"bi-weekly"` \| `"semi-monthly"` \| `"monthly"` |
| payPeriodStartDate | timestamptz | anchor date for bi-weekly calculation |
| weekStartDay | integer | 0=Sunday, 1=Monday, etc. |
| jobTrackingMode | varchar(32) | `"none"` \| `"select_at_punch"` \| `"job_switching"` |

#### `sites`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| companyId | integer FK | → companies |
| name | varchar(128) | |
| tz | varchar(64) | IANA timezone string (e.g. `"America/New_York"`) |
| address | varchar(255) | nullable |
| geofenceType | varchar(16) | `"none"` \| `"radius"` \| `"polygon"` |
| geofenceCenter | varchar(255) | `"lat,lng"` string for radius type |
| geofenceRadiusM | numeric | meters, for radius type |
| geofencePolygon | varchar(1000) | JSON array of `{lat,lng}` points for polygon type |
| active | boolean | soft delete — inactive sites preserve historical data |

#### `jobs`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| companyId | integer FK | |
| name | varchar(128) | |
| code | varchar(16) | nullable, short reference code |
| active | boolean | |
| defaultPayRate | numeric(10,2) | nullable |

#### `employees` (WorkerPersonas)
| Column | Type | Notes |
|---|---|---|
| id | serial PK | internal ID |
| canonicalId | uuid | external system's identity (unique, NOT NULL) |
| companyId | integer FK | |
| siteId | integer FK | nullable, determines timezone/geofence rules |
| displayName | varchar(64) | |
| email | varchar(128) | |
| pinHash | varchar(128) | bcrypt hash of 4-digit PIN |
| faceTemplateUrl | varchar(512) | nullable, for face recognition |
| role | varchar(16) | `"employee"` \| `"admin"` \| `"payroll_admin"` |
| active | boolean | maps to clockStatus (enabled=true) |
| payRate | numeric(10,2) | nullable, individual rate |

#### `punches`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | **ordering by id (not timestamp) is canonical** |
| employeeId | integer FK | |
| siteId | integer FK | site at time of punch |
| jobId | integer FK | nullable, job at time of punch |
| type | varchar(16) | `"IN"` \| `"OUT"` |
| at | timestamptz | rounded to nearest minute |
| lat | numeric | nullable GPS coordinate |
| lng | numeric | nullable GPS coordinate |
| deviceId | varchar(128) | nullable, `"kiosk-default"` or `"employee-portal"` |

#### `punchAuditHistory`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| punchId | integer FK | → punches |
| changedBy | integer FK | → employees (admin who made the change) |
| changedAt | timestamptz | auto-set on insert |
| originalType | varchar(16) | before value |
| originalAt | timestamptz | before value |
| originalJobId | integer | nullable before value |
| newType | varchar(16) | after value |
| newAt | timestamptz | after value |
| newJobId | integer | nullable after value |
| reason | varchar(500) | optional explanation |

#### `systemSettings` (one row per company)
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| companyId | integer FK | |
| maintenanceMode | boolean | blocks non-admin punches |
| maintenanceModeMessage | varchar(255) | |
| alertPunchFailures | boolean | |
| alertGeofenceViolations | boolean | |
| alertEmail | varchar(128) | nullable |

#### `activityLogs`
General audit log of admin actions.
| Column | Type |
|---|---|
| id | serial PK |
| companyId, employeeId | FK |
| action | varchar(64) |
| entityType | varchar(32) |
| entityId | integer |
| details | varchar(500) |
| createdAt | timestamptz |

#### `companyFeatures` (licensing)
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| companyId | integer FK | |
| featureKey | varchar(64) | unique per company |
| enabled | boolean | |
| licenseKey | varchar(128) | nullable |
| activatedAt / expiresAt | timestamptz | nullable |
| activatedBy | integer FK | → employees |

#### `apiIntegrationKeys`
Hashed API keys for external integrations that call admin-protected endpoints.
| Column | Type |
|---|---|
| id, companyId FK, name | standard |
| keyHash | varchar(128) |
| lastUsedAt, createdAt | timestamptz |
| createdBy FK | → employees |
| active | boolean |

#### `payRateAuditHistory`
Full trail of every pay rate change.
| Column | Type |
|---|---|
| companyId, employeeId, jobId | FK |
| changedBy FK | → employees |
| changedAt | timestamptz |
| oldRate, newRate | numeric(10,2) |
| reason | varchar(500) |
| source | `"manual"` \| `"api_integration"` |

#### `outboundEvents` (EPOCH delivery queue)
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| eventId | varchar(64) | UUID |
| eventType | varchar(64) | `"PUNCH_RECORDED"` \| `"TIME_JOB_SWITCH"` \| `"TIME_PUNCH_EDITED"` |
| occurredAt | timestamptz | |
| tenantId | integer | companyId |
| sourceSystem | varchar(32) | always `"time_clock"` |
| payload | varchar(4000) | JSON-stringified event payload |
| schemaVersion | integer | 1 |
| targetUrl | varchar(500) | EPOCH endpoint URL |
| headers | varchar(1000) | JSON-stringified headers |
| status | varchar(16) | `"pending"` \| `"delivered"` \| `"failed"` |
| attemptCount | integer | |
| lastAttemptAt / nextAttemptAt | timestamptz | |
| lastError | varchar(500) | |
| createdAt | timestamptz | |

---

## 5. Shared Business Logic Layer (`shared/rules.ts`)

All domain math lives here, importable by both frontend and backend. This is a critical design choice — it prevents drift between what the UI shows and what the server calculates.

### 5.1 Punch Rounding
```typescript
roundPunch(date: Date): Date
// Rounds to nearest minute: Math.round(ms / 60000) * 60000
```

### 5.2 Clock State Detection
```typescript
hasOpenShift(punches: { type: "IN" | "OUT" }[]): boolean
// Expects punches SORTED DESCENDING BY ID (not timestamp!)
// Returns true if the most recent punch is type "IN"
```
**Important architectural detail:** The system sorts by `id DESC` (not `at DESC`) to determine clock state. This means the last punch *inserted* determines state, not the last punch *timestamped*. This is deliberate for correctness when timestamps could theoretically collide or be edited.

### 5.3 Punch Sequence Validation
```typescript
validatePunchSequence(currentlyIn: boolean, requestedType: "IN" | "OUT"):
  { valid: boolean; error?: string }
// Enforces strict IN → OUT → IN alternation
```

### 5.4 Geofencing
```typescript
validateGeofence(lat, lng, geofenceType, center, radiusM, polygon):
  { valid: boolean; error?: string; distance?: number }
```
- **Radius mode:** Haversine formula. Returns distance in meters.
- **Polygon mode:** Ray casting algorithm against a `{lat,lng}[]` polygon.
- **None mode:** Always valid.

### 5.5 Hours Calculation
```typescript
calculateHoursFromPunches(punches, rangeEnd?, rangeStart?): number
```
- Pairs IN/OUT punches sequentially.
- Clamps shifts to the reporting range window via `Math.max(shiftStart, rangeStart)` / `Math.min(shiftEnd, rangeEnd)`.
- Open shifts (no OUT yet): capped at `now`, never future hours.
- Returns decimal hours (e.g., `8.5` = 8h 30m).

### 5.6 Pay Period Math
```typescript
getPayPeriodRange(type, anchorDate, weekStartDay, tz, baseDate?):
  { start: Date; end: Date }
```
Handles `weekly`, `bi-weekly`, `semi-monthly`, `monthly`. All date math is timezone-aware using `fromZonedTime` from `date-fns-tz`.

---

## 6. Storage Layer (`server/storage.ts`)

### 6.1 Interface Contract (`IStorage`)

Full interface with ~30+ methods covering every CRUD operation:

```typescript
// Company, Site, Job CRUD
// Employee operations (including upsertEmployeeByCanonicalId)
// Punch operations (create, update, range queries)
// getEmployeeClockStatus() → "CLOCKED_IN" | "CLOCKED_OUT"
// System Settings, Activity Logs
// Punch Audit History
// Company Features (licensing)
// API Integration Keys
// Pay Rate Audit History
// Outbound Events (create, getRetryable, update)
```

### 6.2 Key Design Decisions

**Clock status helper:** `getEmployeeClockStatus(employeeId)` queries the most recent punch ordered by `id DESC` and returns a string enum. Routes use this rather than repeating the query pattern.

**Upsert by canonical ID:** `upsertEmployeeByCanonicalId(canonicalId, data)` is the primary inbound integration entry point. It returns `{ employee, created }` so callers know whether it was a create or update.

**Separation:** All SQL lives in `storage.ts`. Routes are thin — they parse, validate, call storage, then call event emitter. No business logic in routes.

---

## 7. API Routes (`server/routes.ts`)

Routes are grouped by access level:

### 7.1 Public Kiosk Routes (no auth required)

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/kiosk/verify-pin` | Find employee by PIN (bcrypt compare against all active) |
| POST | `/api/kiosk/verify-face` | Stub face recognition (placeholder for Azure Face API) |
| POST | `/api/kiosk/punch` | Record IN/OUT punch with auth + geofence validation |
| POST | `/api/kiosk/switch-job` | Job switching (OUT + IN pair, job_switching mode only) |
| GET | `/api/kiosk/jobs` | Active jobs for a site |
| GET | `/api/sites/:id` | Site info + company auth method |
| GET | `/api/employees/:id` | Employee info (strips pinHash) |
| GET | `/api/employees/:id/status` | Current clock state (currentlyIn boolean + lastPunch) |

### 7.2 Employee Portal Routes (requireEmployee session middleware)

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/employee/login` | PIN auth → creates employee session |
| POST | `/api/employee/logout` | Destroys employee session |
| GET | `/api/employee/me` | Current employee info |
| POST | `/api/employee/punch` | Portal clock in/out (deviceId = "employee-portal") |
| GET | `/api/employee/punches` | Recent punch history |
| GET | `/api/employee/hours` | Hours stats (daily, weekly, pay period) |

### 7.3 Admin Routes (requireAdmin session middleware)

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/admin/login` | Admin PIN auth → admin session |
| POST | `/api/admin/logout` | Destroy admin session |
| GET | `/api/admin/me` | Current admin info |
| GET/POST | `/api/admin/employees` | List / create employees |
| GET/PATCH/DELETE | `/api/admin/employees/:id` | Get / update / delete employee |
| PATCH | `/api/admin/employees/:id/pay-rate` | Update pay rate with audit trail |
| GET | `/api/admin/punches` | Company punch history (filterable) |
| PATCH | `/api/admin/punches/:id` | Edit punch (type, time, job) with full audit trail |
| GET | `/api/admin/punches/:id/audit` | Punch audit history |
| GET | `/api/admin/company` | Company settings |
| PATCH | `/api/admin/company` | Update company settings |
| GET/POST/PATCH/DELETE | `/api/admin/sites` | Site CRUD |
| GET/POST/PATCH/DELETE | `/api/admin/jobs` | Job CRUD |
| GET/PATCH | `/api/admin/settings` | System settings (maintenance mode, alerts) |
| GET | `/api/admin/activity-logs` | Activity log |
| GET | `/api/admin/reports/summary` | Per-employee hours summary for period |
| GET | `/api/admin/reports/daily` | Day-by-day breakdown |
| GET | `/api/admin/reports/jobs` | Hours by job |
| POST | `/api/admin/features/activate` | Activate a licensed feature |
| GET/POST/DELETE | `/api/admin/api-keys` | API key management |
| GET | `/api/admin/outbound-events` | EPOCH retry queue viewer |

### 7.4 Webhook / External System Routes (requireProteusAuth middleware)

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/webhooks/human-upserted` | Inbound EPOCH event: create or update employee |
| POST | `/api/admin/employees/api/update-pay-rates` | Bulk pay rate updates via API key auth |

---

## 8. Authentication System

### 8.1 Kiosk Authentication

PIN verification scans **all active employees** in the company with `bcrypt.compare()` in a loop. This is O(n) in employees — acceptable for small/medium companies (<1000 employees). Face recognition is currently a stub returning mock similarity scores; the architecture anticipates replacement with Azure Face API.

### 8.2 Admin Session Authentication

```
POST /api/admin/login
  → bcrypt compare PIN against admin/payroll_admin employees
  → req.session.adminId = employee.id
  → req.session.adminRole = "admin" | "payroll_admin"
```

Sessions are express-session with httpOnly cookies, 24-hour expiry. The `requireAdmin` and `requirePayrollAdmin` middleware check `req.session.adminId`.

**Dual session trick:** When a kiosk verifies a PIN that belongs to an admin, the kiosk route also sets `req.session.adminId` so the admin can seamlessly navigate to the admin portal without re-authenticating.

### 8.3 Employee Portal Sessions

Separate session key (`req.session.employeeId`) from admin sessions. Employee login only succeeds for `role === "employee"` (non-admin). Portal punches use `deviceId: "employee-portal"`.

### 8.4 Proteus Trust Boundary (HMAC-SHA256)

```typescript
// server/trust-boundary.ts
requireProteusAuth middleware:
  1. Reads X-Proteus-Source, X-Proteus-Signature, X-Proteus-Timestamp headers
  2. Validates timestamp freshness (±5 minutes max drift)
  3. Looks up API key via env var: PROTEUS_KEY_{SOURCE}
  4. Computes HMAC-SHA256 of `${timestamp}.${JSON.stringify(body)}`
  5. Timing-safe comparison with provided signature
```

API keys are per-source, stored as environment variables. This allows multiple external systems to call inbound webhooks with different keys.

---

## 9. Event Emission System (`server/event-emitter.ts`)

### 9.1 Event Types

```typescript
type TimeClockEventType = 
  | "PUNCH_RECORDED"    // any clock in/out
  | "TIME_JOB_SWITCH"   // job switch (OUT+IN pair)
  | "TIME_PUNCH_EDITED" // admin edited a punch
```

### 9.2 PUNCH_RECORDED Payload (PII-minimal)

```json
{
  "event": "PUNCH_RECORDED",
  "canonicalId": "<uuid>",     // external system's identity link
  "workerId": 42,               // internal employee ID
  "type": "IN" | "OUT",
  "siteId": 1,
  "jobId": 3 | null,
  "timestamp": "<ISO8601>",
  "deviceId": "kiosk-default" | "employee-portal" | null
}
```

The payload deliberately excludes name, email, and other PII — only the `canonicalId` is included as the identity link back to the external system.

### 9.3 EPOCH Delivery Flow

```
Punch created → emitPunchEvent()
  → emitTimeClockEvent("PUNCH_RECORDED", companyId, payload)
    → Build TimeClockEvent envelope { eventId, eventType, occurredAt, tenantId, sourceSystem, payload, schemaVersion }
    → sendToEpoch(): POST {EPOCH_API_URL}/events with Authorization: Bearer {EPOCH_API_KEY}
    
    [IF success] → done
    [IF failure] → storage.createOutboundEvent() with status="pending", attemptCount=1, nextAttemptAt=now+1min
```

### 9.4 Exponential Backoff Retry Worker

```typescript
// Starts at server startup
startRetryWorker(): setInterval(retryPendingEvents, 60_000ms)

retryPendingEvents():
  → getRetryableOutboundEvents(50): WHERE status="pending" AND nextAttemptAt <= now
  → For each: sendToEpoch()
    [success] → updateOutboundEvent(status="delivered")
    [failure] → nextAttemptAt = now + (attemptCount^2) minutes
    [attemptCount >= 10] → status="failed" (permanent)
```

Backoff schedule: 1m, 4m, 9m, 16m, 25m, 36m, 49m, 64m, 81m → permanent failure after 10 attempts.

### 9.5 Kentro Secondary Integration (Fire-and-Forget)

```typescript
sendToKentro(punch, employee):
  → Reads KENTRO_URL and PROTEUS_API_KEY_KENTRO env vars
  → If either missing: returns silently
  → Builds payload: { type: "PUNCH_RECORDED", punch: {...}, employee: { id, canonicalId, email, companyId } }
  → Computes HMAC: createHmac("sha256", apiKey).update(`${timestamp}.${bodyStr}`)
  → POST {KENTRO_URL}/api/timeclock/webhook with X-Proteus-* headers
  → Fire-and-forget: .then(log status).catch(log error)
  → Never retried, never stored
```

### 9.6 Punch Creation Points (all emit events)

| Route | deviceId | Events emitted |
|---|---|---|
| POST `/api/kiosk/punch` | `finalDeviceId` (default: `"kiosk-default"`) | EPOCH + Kentro |
| POST `/api/kiosk/switch-job` | null | EPOCH only (TIME_JOB_SWITCH) |
| POST `/api/employee/punch` | `"employee-portal"` | EPOCH + Kentro |
| PATCH `/api/admin/punches/:id` | n/a | EPOCH only (TIME_PUNCH_EDITED) |

All event emissions are **non-blocking** — routes respond to the client before awaiting delivery. Failed deliveries are caught and logged but never surface errors to the punch response.

---

## 10. Inbound Identity System

### 10.1 HUMAN_UPSERTED Webhook

```
POST /api/webhooks/human-upserted
  ← Protected by requireProteusAuth
  ← Body: { canonicalId, email, displayName, status, siteId?, role? }
  
  → upsertEmployeeByCanonicalId(canonicalId, data)
    → If canonicalId found: UPDATE existing record
    → If not found: INSERT new record (pinHash="", siteId=sites[0] if not specified)
    → Returns { employee, created }
  
  → Response: { employee, created, message }
```

Status mapping: `status: "active"` → `active: true`. New employees get an empty `pinHash` — an admin must set a PIN before the employee can authenticate.

### 10.2 Identity Resolution Utility

```typescript
// server/utils/identityResolver.ts
resolveIdentity({ canonicalId?, email? }): Promise<Employee | null>
  // 1. Try canonicalId first (UUID exact match)
  // 2. Fall back to email match
  // 3. Return null if neither found
```

Used for flexible identity lookup in integration scenarios where only one identifier may be available.

---

## 11. Job Tracking Modes

Configured at the company level via `jobTrackingMode`:

| Mode | Behavior |
|---|---|
| `"none"` | No job selection anywhere |
| `"select_at_punch"` | Employee picks a job during clock-in or clock-out |
| `"job_switching"` | Employee can switch jobs while clocked in → creates OUT+IN punch pair at current time |

The kiosk and employee portal frontends adapt their UI based on the mode returned from the company/site config API.

---

## 12. Geofencing Implementation

### Configuration (per site)

Sites support three geofence types:
1. **None** — no location enforcement
2. **Radius** — circular area defined by center `"lat,lng"` + radius in meters
3. **Polygon** — arbitrary shape defined by JSON array of `{lat, lng}` points

### Validation Flow (kiosk punch route)

```
Client sends lat/lng with punch request
  → If lat+lng present: validateGeofence(lat, lng, site config)
  → If lat+lng absent AND site has geofence: reject 400 ("Location is required")
  → If lat+lng absent AND no geofence (type="none"): allow

validateGeofence():
  Radius: Haversine(punchPoint, centerPoint) > radiusMeters → reject
  Polygon: Ray casting isPointInPolygon() → if outside → reject
```

Employee portal punches do **not** enforce geofencing — this is intentional (portal is for remote/flexible workers).

---

## 13. Reporting System

### Period Selector (frontend)

Supports four view modes:
- **Day** — single day
- **Week** — configurable start day (Sunday or Monday based on `weekStartDay`)
- **Pay Period** — bi-weekly, semi-monthly, or monthly based on company config
- **Month** — calendar month

Period preference is persisted to `localStorage`. Previous/Next navigation buttons move the period window.

### Report Types

| Report | Description |
|---|---|
| Summary | Per-employee total hours for period |
| Daily Breakdown | Day-by-day hours per employee |
| Job Breakdown | Total hours per job/task |

All reports support CSV export. Hours calculation uses `calculateHoursFromPunches()` from shared rules with range clamping.

---

## 14. Punch Editing & Audit Trail

### Edit Flow

```
PATCH /api/admin/punches/:id
  Body: { type?, at?, jobId?, reason? }
  
  1. Fetch original punch
  2. Build changes array: [{ field, oldValue, newValue }]
  3. storage.updatePunch(id, newData)
  4. storage.createPunchAuditHistory({ punchId, changedBy, originalType/At/JobId, newType/At/JobId, reason })
  5. emitPunchEditedEvent() → EPOCH TIME_PUNCH_EDITED event
  6. Respond with updated punch
```

Every edit captures before/after values for type, timestamp, and job assignment, plus who made the change and when. This provides a full chain of custody for payroll compliance.

### Missed Punch Detection

The admin punch history view automatically detects "missed punches" — consecutive punches of the same type (e.g., IN → IN without an OUT between them) — and flags them visually with warning indicators.

---

## 15. Maintenance Mode

Configured in system settings. When active:
- Kiosk PIN verification returns `503` with the maintenance message for `role === "employee"`.
- Admin and payroll_admin roles bypass maintenance mode.
- The kiosk frontend displays the maintenance message to employees.

---

## 16. Licensing / Feature Flags

```typescript
// shared/licensing.ts
validateLicenseKey(featureKey, licenseKey): boolean
isFeatureEnabled(companyId, featureKey): Promise<boolean>
```

Features are stored in `companyFeatures` table with optional expiry dates. Admins can activate features via a license key in the admin settings panel.

The `apiIntegrationKeys` table provides hashed API keys for external systems (HR integrations) to call privileged endpoints like bulk pay rate updates.

---

## 17. Session & Security Model

### Sessions
- `express-session` with PostgreSQL store (connect-pg-simple or similar)
- 24-hour expiration
- httpOnly cookies (XSS protection)
- Separate session namespaces: `adminId`/`adminRole` for admin, `employeeId` for employee portal

### Input Validation
- All request bodies parsed through Zod schemas before any processing
- Zod schemas auto-generated from Drizzle table definitions via `drizzle-zod`
- Extended schemas for API-specific validation rules (PIN length, etc.)

### Password Storage
- bcrypt with default salt rounds
- PINs are 4-digit (validated by Zod `z.string().length(4)`)
- Never returned in API responses (explicitly stripped: `const { pinHash, ...employeeData } = employee`)

### HMAC Trust Boundary
- All inbound webhook calls validated via timing-safe HMAC comparison
- 5-minute clock drift window to prevent replay attacks
- Per-source API keys via environment variables

---

## 18. Key Architectural Decisions & Their Rationale

### Decision 1: Order punches by `id DESC`, not `timestamp DESC`
Clock state is determined by the punch with the **highest ID** (last inserted), not the latest timestamp. This prevents clock state from being corrupted by admin edits that change timestamps, or by out-of-order insertions. Timestamps are editable; IDs are immutable.

### Decision 2: Non-blocking event emission
All EPOCH/Kentro event calls use `.catch(() => {})` and never await in the punch response path. This ensures a network failure to EPOCH never causes a punch to fail. Reliability is achieved via the retry queue, not by blocking.

### Decision 3: Single-tenant, company ID 1
Admin routes hard-code `companyId = 1`. The system is explicitly single-tenant per deployment. Multi-tenancy would require company resolution from session or subdomain.

### Decision 4: No human creation
The system does not have a "create employee" flow in the external-facing sense. Employees are created by the HUMAN_UPSERTED webhook. The admin UI's "create employee" is for manual/testing scenarios only. The canonical identity is always the external system's `canonicalId`.

### Decision 5: Shared business logic in `shared/`
`rules.ts` contains all hours math, geofencing math, and punch validation logic. Both the frontend (for live preview) and backend (for authoritative calculation) import from the same module, guaranteeing consistency.

### Decision 6: Storage interface abstraction
`IStorage` separates data access from route logic. Every route calls `storage.*()` — never raw SQL or Drizzle queries directly. This makes the storage layer swappable (e.g., a test with `MemStorage`) and keeps routes thin.

---

## 19. Known Gaps & Future Architecture Concerns

| Area | Current State | Gap |
|---|---|---|
| Face recognition | Stub (prefix comparison) | Needs Azure Face API or equivalent ML model integration |
| Kentro retry | Fire-and-forget, no retry | Failed deliveries to Kentro are silently dropped |
| Kiosk auth re-verification | PIN sent with every punch | Stateless — no session between verify-pin and punch |
| Multi-tenancy | companyId=1 hardcoded | Would need session-resolved company context |
| EPOCH auth | Bearer token | No HMAC on outbound calls (only on inbound webhooks) |
| Geofence polygon storage | varchar(1000) | Complex polygons may exceed this limit |
| PIN brute force | No rate limiting | Linear scan + bcrypt exposes timing side-channel for employee count |
| Pay rate calculation | Stored but not applied | Pay rate data exists but no payroll computation runs |
| Outbound event payload size | varchar(4000) | Large job switch payloads may approach this limit |
| Employee portal geofencing | Skipped intentionally | Could be made configurable per company |

---

## 20. Integration Contracts Summary

### Inbound (what this system accepts)

```
POST /api/webhooks/human-upserted
Headers: X-Proteus-Source: EPOCH
         X-Proteus-Timestamp: <unix seconds>
         X-Proteus-Signature: HMAC-SHA256(timestamp.body, PROTEUS_KEY_EPOCH)
Body: {
  canonicalId: string (UUID),
  email: string,
  displayName: string,
  status: "active" | "inactive",
  siteId?: number,
  role?: "employee" | "admin" | "payroll_admin"
}
```

### Outbound (what this system sends to EPOCH)

```
POST {EPOCH_API_URL}/events
Headers: Authorization: Bearer {EPOCH_API_KEY}
Body: {
  eventId: string (UUID),
  eventType: "PUNCH_RECORDED" | "TIME_JOB_SWITCH" | "TIME_PUNCH_EDITED",
  occurredAt: ISO8601,
  tenantId: number,
  sourceSystem: "time_clock",
  payload: { ... event-specific ... },
  schemaVersion: 1
}
```

### Outbound (what this system sends to Kentro)

```
POST {KENTRO_URL}/api/timeclock/webhook
Headers: X-Proteus-Source: TIMECLOCK
         X-Proteus-Timestamp: <unix seconds>
         X-Proteus-Signature: HMAC-SHA256(timestamp.body, PROTEUS_API_KEY_KENTRO)
Body: {
  type: "PUNCH_RECORDED",
  punch: { id, employeeId, siteId, jobId, type, at, deviceId },
  employee: { id, canonicalId, email, companyId }
}
```

---

_End of analysis. Total tables: 12. Total route handlers: ~45. Total shared logic functions: ~12. Total event types: 3._
