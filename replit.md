# TimeClock Kit - Job Tracking System

## Overview

TimeClock Kit is a portable, production-ready time clock system designed for workforce management. It provides a kiosk interface for employees to clock in/out using PIN or facial recognition authentication, with full data persistence and punch tracking, including geofencing validation and flexible job tracking. Built as a standalone kit, it aims to integrate into existing PostgreSQL/Drizzle applications, serving businesses needing basic time tracking with advanced features. The project has completed Tier 6 (Operational Monitoring) and now includes a comprehensive job/shift tracking system with three configurable modes. Future plans include advanced shift rules and export features.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Application Structure

The application is a monolithic full-stack application with an Express.js backend and a React 18 frontend (TypeScript), bundled with Vite (frontend) and esbuild (backend). This architecture prioritizes simplicity, portability, and ease of integration.

### Database Architecture

Utilizes PostgreSQL with Drizzle ORM for type-safe operations. **Single-tenant design**: each company gets their own dedicated database instance. The schema design is hierarchical (Company → Sites → Employees → Punches) and supports multi-location businesses with site-level timezones and geofencing configurations. Key tables include `companies` (1 record with pay period settings), `sites` (multiple locations with timezone and geofence config), `employees` (with assigned site_id), and `punches`. PINs are stored as bcrypt hashes, and timestamps are automatically rounded to the nearest minute. **Site Assignment**: Each employee is assigned to a specific site via the `site_id` field in their profile (set by admins), which determines their timezone and geofencing rules for punches.

### Authentication & Authorization

A dual authentication system allows companies to choose either PIN or face recognition. PIN authentication uses a 4-digit PIN with bcrypt hashing. Face Recognition enrolls employees with a face template and uses live camera capture for verification (currently simple image comparison, with future Azure Face API integration planned). 

**Role-Based Kiosk Routing**: After kiosk verification (PIN or face), the system checks the employee's role. Regular employees proceed directly to the clock in/out screen, while admin-role users (admin or payroll_admin) see a choice screen offering "Clock In/Out" or "Admin Panel" access. This allows admins to access administrative functions without needing to clock in.

**Seamless Admin Session Creation**: The kiosk verification endpoints (`/api/kiosk/verify-pin` and `/api/kiosk/verify-face`) automatically create Express admin sessions for admin-role employees, enabling direct access to the admin portal without re-authentication. Admin portal authentication is session-based (httpOnly cookies, sameSite=lax CSRF protection, 24-hour expiration) and requires admin or payroll_admin role for access.

### API Design

Features RESTful endpoints for kiosk operations (e.g., verifying PIN/face, recording punches, retrieving site config) and session-protected admin routes (e.g., employee management, punch history). All requests are validated using Zod schemas, and a storage abstraction layer (`IStorage`) separates database logic.

### State Management

The frontend uses TanStack Query (React Query) for server state management, caching, and data fetching. It's configured for manual invalidation and infinite stale time to ensure predictable and explicit data updates in the kiosk interface.

### UI Component System

Built with Shadcn UI on Radix UI Primitives, styled with Tailwind CSS, following a Material Design-inspired aesthetic focused on clarity and touch-friendly interactions. Includes a custom theme with HSL color system for light/dark mode.

### Business Logic Layer

A shared rules module (`shared/rules.ts`) contains core domain logic such as `roundPunch()`, `hasOpenShift()`, `validatePunchSequence()`, `calculateDistance()` (Haversine formula), `isPointInPolygon()` (ray casting), and `validateGeofence()`. This ensures consistent validation across frontend and backend.

### Error Handling & Validation

Employs multi-layer validation (Zod schemas, business rules, database constraints) with user feedback via toast notifications and descriptive error messages.

### Admin Portal (Tier 3)

The Admin Portal provides secure web-based access for managing employees, viewing punch history, and configuring system settings. It uses session-based authentication with Express-session (httpOnly cookies, sameSite=lax CSRF protection, 24-hour expiration) and requires admin or payroll_admin role for access.

**Employee Management**: Create, update, and list employees with site assignment. Each employee must be assigned to a site, which determines their timezone and geofencing rules.

**Punch History**: View all employee punches with filters for date range and employee selection.

**Admin Settings**: Comprehensive settings interface with four tabs:

- **Company Settings**: Configure company-wide settings including pay period type (weekly, bi-weekly, semi-monthly, monthly), pay period anchor date, week start day (for weekly calculations), authentication method (PIN or Face Recognition), and **job tracking mode** (none, select_at_punch, or job_switching).

- **Sites Management**: Full CRUD operations for managing sites (locations). Each site includes name, address, searchable timezone dropdown (curated list of common timezones), active status toggle, and manual geofencing configuration (none, radius-based, or polygon-based). Sites cannot be deleted if they have associated punch history or assigned employees, but can be marked as inactive to prevent new punches while preserving historical data. Inactive sites are visually indicated with a red "Inactive" badge and are hidden from employee selection. Geofencing supports radius-based (center coordinates + radius in meters) and polygon-based (array of lat/lng coordinates) validation.

- **Jobs Management**: Full CRUD operations for managing jobs/positions. Create, edit, and delete jobs with name and optional code. Toggle active/inactive status. Jobs are used for tracking time spent on different tasks or positions when job tracking is enabled.

- **System Settings**: Comprehensive operational monitoring and control panel featuring:
  - **System Health Dashboard**: Real-time display of system status (operational/degraded), version number, database connectivity with status badge, uptime counter, and activity metrics (total employees, punches in last 24 hours). Auto-refreshes every 30 seconds.
  - **Maintenance Mode**: Toggle to enable/disable kiosk access with custom maintenance message. When enabled, non-admin employees are blocked from using the kiosk (verify-pin, verify-face, punch endpoints return 503), while admin/payroll_admin users can override and continue accessing the system.
  - **Alert Configuration**: Enable/disable automated alerts for punch failures and geofence violations with email notification settings.
  - **Activity Logs**: Audit trail displaying the last 50 admin configuration changes with action type badges, employee attribution, entity types, details, and timestamps. Automatically logs all changes to system settings, company settings, sites, and employees.

### Employee Self-Service Portal (Tier 4)

The Employee Self-Service Portal provides a unified dashboard where employees can view their hours, check their clock status, and clock in/out from any web browser. **Key features**:

**Authentication**: PIN-based login with dedicated employee session management (separate from kiosk and admin sessions).

**Unified Dashboard UX**: Single-screen interface displaying:
- Current clock status (Clocked In / Clocked Out)
- Clock In/Out buttons with smart enabling (can't clock in twice)
- Hours statistics: Daily, Weekly, and Pay Period totals
- Recent punch history (last 10 punches)

**Pay Period Support**: Configurable at company level with four types (weekly, bi-weekly, semi-monthly, monthly), including anchor date and week start day configuration.

**Hours Calculation**: Automated calculation logic pairs IN/OUT punches, calculates duration, and sums for different time periods (daily, weekly, pay period). All calculations respect timezone settings and round to nearest minute.

**Portal-Based Punching**: Employees can clock in/out directly from the portal without geolocation requirements (unlike kiosk mode). This allows remote workers or employees without access to the physical kiosk to track their time.

**Auto-Refresh**: Dashboard hours refresh every 60 seconds to keep displayed data current.

### Reports & Analytics (Tier 5)

The Reports & Analytics feature provides comprehensive workforce insights and payroll-ready data export capabilities for administrators. Accessible from the admin portal sidebar, it offers real-time metrics and detailed time tracking reports.

**Summary Dashboard**: Real-time overview cards displaying:
- Total Employees: Count of active employees in the system
- Punches Today: Number of clock in/out events for the current day
- Currently Clocked In: Live count of employees with open shifts
- Average Hours/Week: Company-wide average weekly hours per employee

**Detailed Reports**: Flexible reporting system with:
- Date range filters (start/end date) for custom report periods
- Employee filter dropdown for individual or company-wide reports
- Hours breakdown table showing per-employee totals, punch counts, and computed hours
- Automatic handling of open shifts (capped at report end date to prevent inflated hours)
- Company-scoped data (proper filtering through employee/site relationships)

**CSV Export**: One-click payroll integration with downloadable CSV files containing:
- Employee name, email, total hours, and punch count
- Filename includes date range for easy record-keeping
- Format optimized for import into payroll systems

**Data Integrity**: All calculations use the shared `calculateHoursFromPunches()` business logic with proper timezone handling and range-based capping for accuracy. Reports respect company hierarchy and filter data through employee/site relationships (punches table has no direct companyId column).

### Job/Shift Tracking System

The system provides flexible job tracking with three configurable modes, allowing businesses to track time spent on different tasks, positions, or projects. Admins configure the mode in Company Settings, and the kiosk/employee portals adapt accordingly.

**Job Tracking Modes**:

- **None**: No job tracking. Employees simply clock in/out without job selection.
- **Select at Punch (Option A)**: Employees choose a job when clocking in or out. The kiosk displays a job selector before the clock in/out buttons. This mode is ideal for employees who work on one job per shift.
- **Job Switching (Option B)**: Employees can switch between jobs without clocking out. The kiosk displays a job switcher for clocked-in employees, allowing them to change jobs seamlessly. This creates automatic OUT/IN punch pairs with the old and new job IDs. Ideal for employees who work on multiple jobs during a single shift.

**Implementation Details**:

- **Database**: Jobs table (id, company_id, name, code, active) stores job definitions. Punches table includes optional `job_id` foreign key. Company table includes `jobTrackingMode` enum field.
- **Jobs Management**: Admin interface for creating/editing jobs with name and optional code. Active/inactive toggle for controlling visibility in kiosk.
- **Kiosk Integration**: After employee verification, the kiosk fetches active jobs for the employee's company and displays appropriate UI based on the configured mode. Job selection is validated before allowing punches in Option A mode.
- **Job Switching**: Option B mode creates a seamless job switch by recording an OUT punch for the current job and an IN punch for the new job at the same rounded timestamp.
- **Punch History**: All punch displays (admin punch history, employee dashboard) show job information when available, with job name/code displayed alongside punch type and timestamp.
- **Security**: Job data is scoped by company. The `/api/kiosk/jobs` endpoint requires a siteId and only returns active jobs for that site's company. Jobs are fetched only after employee verification using the authenticated employee's siteId.

## External Dependencies

### Database Service

**Neon**: Cloud-hosted serverless PostgreSQL database accessed via `@neondatabase/serverless`. Schema migrations are managed by Drizzle Kit.

### Component Libraries

**Radix UI**: Provides unstyled, accessible component primitives.
**Shadcn UI**: Pre-styled Radix UI components with Tailwind CSS.

### Build Tools

**Vite**: Frontend build tool and dev server.
**esbuild**: Backend bundler.
**Drizzle Kit**: Database schema management and migration tool.

### Type Safety

**TypeScript**: For end-to-end type safety.
**Zod**: For runtime validation and TypeScript type inference.
**Drizzle Zod**: For automatic Zod schema generation from Drizzle schemas.

### Authentication & Security

**bcrypt**: For password hashing of PINs.

### Geolocation Features

**Browser Geolocation API**: Native HTML5 API for GPS coordinate capture on the frontend.
**Geofencing Implementation**: Backend validation using Haversine formula for radius-based and ray casting for polygon-based geofencing.