# TimeClock Kit - Job Tracking System

## Overview
TimeClock Kit is a portable, production-ready time clock system for workforce management. It offers a kiosk interface for employee clock-in/out via PIN or facial recognition, with robust data persistence, punch tracking, geofencing, and flexible job tracking. Designed for integration into existing PostgreSQL/Drizzle applications, it supports multi-location businesses with advanced features like site-level timezones and configurable job tracking modes. The system provides comprehensive administrative tools, an employee self-service portal, and detailed reporting capabilities.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Application Structure
A monolithic full-stack application built with Express.js (backend, TypeScript) and React 18 (frontend, TypeScript). Bundled with Vite (frontend) and esbuild (backend) for simplicity and portability.

### Database Architecture
PostgreSQL with Drizzle ORM, supporting a single-tenant model where each company has a dedicated database. The hierarchical schema (Company → Sites → Employees → Punches) supports multi-location businesses with site-specific timezones and geofencing. PINs are bcrypt-hashed, and timestamps are rounded. Employee site assignment determines timezone and geofencing rules.

### Authentication & Authorization
Supports dual authentication (PIN or face recognition). PINs are 4-digit and bcrypt-hashed. Face recognition uses image comparison (future Azure Face API integration planned). Kiosk verification routes admin-role users to an "Admin Panel" option and seamlessly creates Express admin sessions for direct admin portal access. Admin portal uses session-based authentication (httpOnly cookies, CSRF protection, 24-hour expiration) requiring admin or payroll_admin roles.

### API Design
RESTful endpoints for kiosk operations (PIN/face verification, punches, site config) and session-protected admin routes (employee management, punch history). Zod schemas validate all requests, and a storage abstraction (`IStorage`) separates database logic.

### State Management
Frontend uses TanStack Query (React Query) for server state management, configured for manual invalidation and infinite stale time.

### UI Component System
Built with Shadcn UI on Radix UI Primitives, styled with Tailwind CSS, featuring a Material Design-inspired aesthetic and a custom HSL color theme for light/dark modes.

### Business Logic Layer
A shared `shared/rules.ts` module contains core domain logic like `roundPunch()`, `hasOpenShift()`, `validatePunchSequence()`, `calculateDistance()`, `isPointInPolygon()`, and `validateGeofence()`, ensuring consistency across the application.

### Error Handling & Validation
Multi-layer validation (Zod, business rules, DB constraints) with user feedback via toast notifications.

### Admin Portal
Provides secure web-based access for managing employees, viewing punch history, and configuring system settings. Features:
- **Employee Management**: CRUD operations for employees, including site assignment.
- **Punch History**: View, filter, and edit employee punches with complete audit trail. Automatically detects and flags missed punches (consecutive punches of the same type) with visual warning indicators.
- **Punch Editing & Audit Trail**: Admins can edit punch records (type, timestamp, job assignment) with complete transaction history. Every edit captures before/after values, who made the change, when it was made, and an optional reason. Audit history provides accountability and compliance for payroll corrections.
- **Admin Settings**:
    - **Company Settings**: Configure pay period types, anchor dates, authentication methods, and job tracking modes (None, Select at Punch, Job Switching).
    - **Sites Management**: CRUD for sites, including address, timezone, active status, and geofencing (radius or polygon). Inactive sites preserve historical data.
    - **Jobs Management**: CRUD for jobs/positions, including name, code, and active status.
    - **System Settings**: System health dashboard, maintenance mode toggle, alert configuration, and activity logs.

### Employee Self-Service Portal
A unified dashboard for employees to view hours, clock status, and clock in/out from any web browser.
- **Authentication**: PIN-based login with dedicated employee sessions.
- **Dashboard**: Displays current clock status, hours statistics (daily, weekly, pay period), and recent punch history.
- **Pay Period Support**: Configurable at the company level.
- **Hours Calculation**: Automated calculation of hours from paired IN/OUT punches, respecting timezones and rounding.
- **Portal-Based Punching**: Allows clocking in/out without geolocation requirements.

### Reports & Analytics
Provides workforce insights and payroll-ready data export.
- **Summary Dashboard**: Overview of total employees, punches today, currently clocked in, and average hours/week.
- **Period Selector**: Intuitive time navigation with four view options (Day/Week/Pay Period/Month). Single date picker automatically calculates period ranges. Previous/Next buttons enable quick period jumping. Remembers user's preferred view via localStorage. Defaults to monthly navigation when company pay period settings aren't configured.
- **Tabbed Reporting Interface**:
    - **Summary Report**: Per-employee totals for selected period. Supports CSV export.
    - **Daily Breakdown Report**: Granular day-by-day analysis by employee. Supports CSV export.
    - **Job Breakdown Report**: Total hours by job/position for selected period. Supports CSV export.
    - **Certifications Report**: View all weekly hour certifications submitted by employees, including employee name, week range, total hours, and certification timestamp.
- **Data Integrity**: Uses shared business logic with timezone handling and range-based capping.

### Weekly Hours Certification
Employees are prompted to certify their weekly hours when clocking out on Fridays. The certification flow:
- **Employee Dashboard**: Friday clock-out triggers a dialog showing daily breakdown (Mon-Fri), total hours, and a certification checkbox. Employee must check the box before the clock-out proceeds.
- **Kiosk**: Same flow with a full-screen certification page after PIN verification and clock-out attempt on Fridays.
- **Database**: `weekly_certifications` table stores employee ID, week start/end dates, total hours, and certification timestamp.
- **Admin Visibility**: Certifications tab in Reports shows all submitted certifications.

### Job/Shift Tracking System
Three configurable modes for tracking time spent on different tasks or projects, set in Company Settings:
- **None**: No job tracking.
- **Select at Punch**: Employees select a job during clock-in or clock-out.
- **Job Switching**: Employees can switch jobs while clocked in, automatically creating OUT/IN punch pairs.
- **Implementation**: Jobs table with `company_id`, optional `job_id` in punches table. Admin interface for job management. Kiosk and portal adapt based on `jobTrackingMode`.

### EPOCH Integration (External System)

#### Trust Boundary (HMAC Authentication)
Secure inter-app communication with signature verification:
- **Required Headers**:
    - `X-Proteus-Source`: Identifier for the calling system (e.g., "EPOCH")
    - `X-Proteus-Signature`: HMAC-SHA256 signature of `{timestamp}.{payload}`
    - `X-Proteus-Timestamp`: Unix timestamp (seconds)
- **API Key Configuration**: Environment variable `PROTEUS_KEY_{SOURCE}` (e.g., `PROTEUS_KEY_EPOCH`)
- **Signature Algorithm**: `HMAC-SHA256(timestamp + "." + JSON.stringify(payload), apiKey)`
- **Timestamp Validation**: Rejects requests with >5 minute clock drift
- **Implementation**: `server/trust-boundary.ts` with `requireProteusAuth` middleware

#### WorkerPersona (Inbound Events)
Time Clock does NOT create humans - it only consumes HUMAN_UPSERTED events from the external workforce management system.
- **Schema**: Employees table has `canonical_id` (UUID, required, unique) to link with external system
- **Webhook Endpoint**: `POST /api/webhooks/human-upserted` (protected by Proteus HMAC auth)
- **Event Consumption**:
    - If worker exists for canonicalId → update existing record
    - If no worker exists → create new WorkerPersona
- **Status Mapping**: External `status: "active"` → `clockStatus: enabled (active: true)`
- **Idempotency**: Upsert operations are fully idempotent using canonicalId as the key
- **Default Behavior**: New workers get empty pinHash (admin must set PIN), assigned to first site if not specified

#### Event Emission (Outbound Events)
Outbound event emission to EPOCH connector system for time/labor data synchronization.
- **Event Types**: PUNCH_RECORDED, TIME_JOB_SWITCH, TIME_PUNCH_EDITED
- **PUNCH_RECORDED Payload** (no PII beyond canonicalId):
    ```json
    {
      "event": "PUNCH_RECORDED",
      "canonicalId": "<uuid>",
      "workerId": <number>,
      "type": "IN" | "OUT",
      "siteId": <number>,
      "jobId": <number | null>,
      "timestamp": "<ISO8601>",
      "deviceId": "<string | null>"
    }
    ```
- **Event Schema**: EPOCH-compliant structure with eventId, eventType, occurredAt, tenantId, sourceSystem, payload, schemaVersion
- **Delivery Pattern**: Non-blocking fire-and-forget. Events emitted ONLY after successful DB transactions. Event emission never blocks punch operations.
- **Failure Handling**: Failed deliveries persisted to `outbound_events` table with retry metadata (status, attemptCount, nextAttemptAt, lastError)
- **Configuration**: Uses environment variables `EPOCH_API_URL` and `EPOCH_API_KEY` for API connectivity
- **Kentro Sync**: Optional sync to Kentro via `KENTRO_URL` env var (fire-and-forget, non-blocking)
- **Async Retry System**:
    - Background worker runs every 60 seconds
    - Exponential backoff: nextAttemptAt = now + (attemptCount^2) minutes
    - MAX_ATTEMPTS = 10 before permanent failure
    - Status transitions: pending → delivered (success) or failed (after 10 attempts)
    - Events with nextAttemptAt <= now are eligible for retry
- **Implementation**: `server/event-emitter.ts` contains `emitPunchEvent()`, `emitJobSwitchEvent()`, `emitPunchEditedEvent()`, `startRetryWorker()`, `retryPendingEvents()` helpers

## External Dependencies

### Database Service
**Neon**: Cloud-hosted serverless PostgreSQL, with schema migrations managed by Drizzle Kit.

### Component Libraries
**Radix UI**: Unstyled, accessible component primitives.
**Shadcn UI**: Pre-styled Radix UI components with Tailwind CSS.

### Build Tools
**Vite**: Frontend build tool.
**esbuild**: Backend bundler.
**Drizzle Kit**: Database schema management.

### Type Safety
**TypeScript**: End-to-end type safety.
**Zod**: Runtime validation and type inference.
**Drizzle Zod**: Automatic Zod schema generation from Drizzle schemas.

### Authentication & Security
**bcrypt**: For hashing PINs.

### Geolocation Features
**Browser Geolocation API**: For frontend GPS coordinate capture.
**Geofencing Implementation**: Backend validation using Haversine formula (radius) and ray casting (polygon).