# TimeClock Kit - Tier 2 (Geofencing)

## Overview

TimeClock Kit is a portable, production-ready time clock system designed for workforce management. It provides a kiosk interface for employees to clock in/out using PIN or facial recognition authentication, with full data persistence and punch tracking, including geofencing validation. Built as a standalone kit, it aims to integrate into existing PostgreSQL/Drizzle applications, serving businesses needing basic time tracking with advanced features. The project is currently at Tier 2, with an Admin Portal (Tier 3) in progress and future plans for shift rules, payroll export, and advanced reporting.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Application Structure

The application is a monolithic full-stack application with an Express.js backend and a React 18 frontend (TypeScript), bundled with Vite (frontend) and esbuild (backend). This architecture prioritizes simplicity, portability, and ease of integration.

### Database Architecture

Utilizes PostgreSQL with Drizzle ORM for type-safe operations. **Single-tenant design**: each company gets their own dedicated database instance. The schema design is hierarchical (Company → Sites → Employees → Punches) and supports multi-location businesses with site-level timezones and geofencing configurations. Key tables include `companies` (1 record), `sites` (multiple locations), `employees`, and `punches`. PINs are stored as bcrypt hashes, and timestamps are automatically rounded to the nearest minute.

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

The Admin Portal provides secure web-based access for managing employees, viewing punch history, and accessing reports. It features employee management (create, update, list employees), punch history viewing with filters, and placeholder sections for reports and settings. It uses session-based authentication with Express-session (httpOnly cookies, sameSite=lax CSRF protection, 24-hour expiration) and requires admin or payroll_admin role for access.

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