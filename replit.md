# TimeClock Kit - Tier 2 (Geofencing)

## Overview

TimeClock Kit is a portable, production-ready time clock system designed for workforce management. The application provides a kiosk interface for employees to clock in/out using PIN authentication, with full data persistence and punch tracking. Built as a standalone kit that can be integrated into existing PostgreSQL/Drizzle applications, it serves businesses needing basic time tracking with advanced features.

**Current Tier Status:**
- ✅ Entry Tier: Kiosk interface with punch tracking
- ✅ Tier 2 (Complete): Geofencing validation with GPS capture, Dual authentication methods (PIN OR Face Recognition)
- 📋 Tier 3 (Planned): Admin portal, shift rules, payroll export

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Application Structure

**Monolithic Full-Stack Application**: The application uses a single repository with Express.js backend and React frontend, built and bundled together. This architecture was chosen for simplicity and ease of deployment, making it portable and easy to integrate into existing systems.

- **Frontend**: React 18 with TypeScript, served by Vite in development
- **Backend**: Express.js with TypeScript, handling API routes and database operations
- **Build Process**: Vite bundles the frontend, esbuild bundles the backend
- **Development**: Vite dev server proxies API requests to Express backend

### Database Architecture

**PostgreSQL with Drizzle ORM**: Uses a strongly-typed ORM for type-safe database operations, with schema defined in a shared directory accessible to both frontend and backend.

**Schema Design**:
- Hierarchical data model: Companies → Sites → Employees, with Punches linking employees and sites
- PIN authentication stored as bcrypt hashes for security
- Timezone support at the site level for multi-location businesses
- Geofencing configuration fields (prepared for Tier 2) stored but not yet enforced
- Automatic timestamp handling with rounding to nearest minute

**Key Tables**:
- `companies`: Organization information with branding (logo, colors) and `authMethod` configuration
- `sites`: Work locations with timezone and geofence configuration
- `employees`: User accounts with PIN hashes, optional `faceTemplateUrl` for face recognition, and role-based access
- `punches`: Time clock records with timestamps and location data (no photo storage - photos only for authentication enrollment)

### Authentication & Authorization

**Dual Authentication System**: Companies choose ONE authentication method - mutually exclusive options.

**Company-Level Configuration**:
- `authMethod` field on companies table determines authentication mode
- Options: `"pin"` or `"face_recognition"`
- Default: `"pin"` for backward compatibility

**PIN Authentication Mode**:
- 4-digit PIN system for kiosk usability
- Bcrypt password hashing for PIN security (10 rounds)
- Touch-optimized numeric keypad
- No camera usage in this mode

**Face Recognition Mode**:
- Employees enrolled with face template (stored as base64 image in `faceTemplateUrl`)
- Live camera capture for verification
- Simple image comparison (80% similarity threshold)
- Placeholder for production Azure Face API integration

**Shared Features**:
- No session management (stateless verification per punch)
- Role system: `employee`, `admin`, `payroll_admin`
- Employee verification via database lookup

**Rationale**: Different businesses have different needs - some prefer PIN for simplicity, others prefer face recognition for security and touchless operation. Mutual exclusivity ensures clear, consistent authentication flow.

### API Design

**RESTful Endpoints**: Simple, purpose-specific endpoints for kiosk operations.

Current Routes:
- `POST /api/kiosk/verify-pin`: Validates employee PIN and returns employee data (PIN mode)
- `POST /api/kiosk/verify-face`: Validates employee face and returns employee data (Face mode)
- `POST /api/kiosk/punch`: Records clock in/out with auth re-verification and geofencing
- `GET /api/sites/:id`: Returns site configuration including authMethod and geofence settings
- `GET /api/employees/:id/status`: Returns employee clock status and last punch

**Request Validation**: Zod schemas validate all incoming data for type safety and security.

**Design Pattern**: Storage abstraction layer (`IStorage` interface) separates database logic from route handlers, enabling easier testing and future database migrations.

### State Management

**TanStack Query (React Query)**: Handles server state, caching, and data fetching on the frontend.

**Configuration**:
- No automatic refetching (manual invalidation only)
- Infinite stale time (data considered fresh until explicitly invalidated)
- Custom fetch wrapper with error handling and credentials

**Rationale**: Kiosk interface needs predictable, explicit data updates rather than automatic background refetching. Manual invalidation ensures users see immediate feedback after punch operations.

### UI Component System

**Shadcn UI with Radix UI Primitives**: Accessible, composable component library built on Radix UI with Tailwind CSS styling.

**Design System**: Material Design-inspired with focus on clarity and touch-friendly interactions:
- Touch targets minimum 48px (Tailwind `h-12`)
- Monospace fonts for PIN display and timestamps
- Card-based layout for visual hierarchy
- Custom theme with HSL color system for light/dark mode support

**Styling Approach**: Utility-first with Tailwind CSS, custom design tokens defined in CSS variables, "New York" Shadcn theme variant with custom border radius and spacing scale.

### Business Logic Layer

**Shared Rules Module** (`shared/rules.ts`): Domain logic accessible to both frontend and backend.

**Core Functions**:
- `roundPunch()`: Timestamps rounded to nearest minute for consistent reporting
- `hasOpenShift()`: Determines if employee is currently clocked in
- `validatePunchSequence()`: Ensures alternating IN/OUT pattern
- `formatPunchTime()`: Consistent time formatting across application
- `calculateDistance()`: Haversine formula for GPS distance in meters
- `isPointInPolygon()`: Ray casting algorithm for polygon geofence validation
- `validateGeofence()`: Validates punch location against site geofence (radius or polygon)

**Rationale**: Shared code prevents logic duplication and ensures frontend validation matches backend enforcement.

### Error Handling & Validation

**Multi-Layer Validation**:
1. Zod schemas validate request structure and types
2. Business rules validate punch sequences and employee status
3. Database constraints enforce referential integrity

**User Feedback**: Toast notifications for errors, success confirmations with visual feedback (checkmark/X icons), descriptive error messages from backend propagated to frontend.

## External Dependencies

### Database Service

**Neon (Serverless PostgreSQL)**: Cloud-hosted PostgreSQL database with serverless architecture.

- Connection via `@neondatabase/serverless` package with WebSocket support
- Connection pooling through `pg` Pool
- Database URL provided via `DATABASE_URL` environment variable
- Schema migrations managed by Drizzle Kit

### Component Libraries

**Radix UI**: Unstyled, accessible component primitives for complex UI patterns (dialogs, dropdowns, tooltips, etc.). Provides ARIA-compliant, keyboard-navigable components.

**Shadcn UI**: Pre-styled Radix UI components with Tailwind CSS, copied into project for full customization.

### Build Tools

**Vite**: Frontend build tool and dev server with HMR, TypeScript support, and React Fast Refresh.

**esbuild**: Backend bundler for production builds, chosen for speed and ESM output.

**Drizzle Kit**: Database schema management and migration tool.

### Type Safety

**TypeScript**: End-to-end type safety from database schema to frontend components.

**Zod**: Runtime validation and TypeScript type inference from schemas.

**Drizzle Zod**: Automatic Zod schema generation from Drizzle database schemas.

### Authentication & Security

**bcrypt**: Password hashing for PIN storage with configurable salt rounds.

### Geolocation Features (Tier 2)

**Browser Geolocation API**: Native HTML5 geolocation for GPS coordinate capture.

- High-accuracy GPS positioning with 10-second timeout
- Automatic coordinate capture on kiosk load
- Real-time location status indicator in UI
- Error handling for denied permissions or unavailable GPS

**Geofencing Implementation**:
- Radius-based geofencing: Distance validation using Haversine formula
- Polygon-based geofencing: Point-in-polygon validation with ray casting
- Configurable per-site (none, radius, or polygon)
- Backend validation rejects out-of-bounds punches with distance feedback

### Planned Dependencies (Tier 2+)

- Image capture/storage service for photo-on-punch feature
- Date range filtering libraries for reporting dashboard
- Authentication system for admin portal access