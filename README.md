# TimeClock Kit - Entry Tier

A portable, production-ready time clock system with PIN-based employee verification and punch tracking. Designed to integrate seamlessly into existing PostgreSQL/Drizzle applications.

## Features

### Entry Tier (Current)
- ✅ **Kiosk Interface**: Touch-optimized PIN entry and clock in/out
- ✅ **Employee Verification**: Secure 4-digit PIN authentication
- ✅ **Punch Tracking**: Automatic timestamp rounding to nearest minute
- ✅ **Punch Validation**: Prevents double clock-in or double clock-out
- ✅ **Real-time Status**: Shows current clock status and last punch time
- ✅ **Multi-site Support**: Track punches across different work locations
- ✅ **PostgreSQL Database**: Full data persistence with Drizzle ORM

### Tier 2 (Planned)
- 🔜 Geofencing validation (GPS radius and polygon)
- 🔜 Photo capture on punch
- 🔜 Admin portal (employee/site management, punch history)
- 🔜 Reporting dashboard (hours by employee, date range filtering)

### Tier 3 (Future)
- 🔮 Shift rules engine (overtime, breaks)
- 🔮 Payroll export functionality
- 🔮 Advanced analytics

## Tech Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS, Shadcn UI
- **Backend**: Express.js, Drizzle ORM
- **Database**: PostgreSQL (Neon)
- **Build**: Vite
- **State Management**: TanStack Query

## Database Schema

### Tables
- `companies` - Company/organization information
- `sites` - Work locations with timezone and geofence config
- `employees` - Employee records with PIN authentication
- `punches` - Clock in/out records with timestamps

### Relations
- Companies → Sites (one-to-many)
- Companies → Employees (one-to-many)
- Sites → Punches (one-to-many)
- Employees → Punches (one-to-many)

## Installation

### Prerequisites
- Node.js 20+
- PostgreSQL database

### Setup

1. **Install dependencies**
```bash
npm install
```

2. **Configure environment**
```bash
# Database connection (already configured in Replit)
DATABASE_URL=postgresql://...
```

3. **Initialize database**
```bash
npm run db:push
```

4. **Seed test data** (optional)
```bash
npm run seed
```

5. **Start development server**
```bash
npm run dev
```

The application will be available at `http://localhost:5000`

## Usage

### Kiosk Mode
Navigate to `/` or `/kiosk` for the employee clock in/out interface:
1. Enter 4-digit PIN
2. System verifies employee
3. Shows current status (clocked in/out)
4. Click "Clock In" or "Clock Out"
5. Confirmation screen displays
6. Auto-logout after 3 seconds

### Admin Portal
Navigate to `/admin` to view the admin portal (features coming in Tier 2)

## API Endpoints

### POST `/api/kiosk/verify-pin`
Verify employee PIN and return employee data
```json
{
  "pin": "1234",
  "siteId": 1
}
```

### POST `/api/kiosk/punch`
Record a clock in/out punch
```json
{
  "employeeId": 1,
  "siteId": 1,
  "type": "IN",
  "pin": "1234"
}
```

### GET `/api/employees/:id/status`
Get current clock status for an employee

### GET `/api/sites/:id`
Get site information

## Integration with Existing Apps

This kit is designed to be portable and can be integrated into your existing applications:

### 1. Database Integration
The schema is designed to coexist with existing tables. Run migrations in your existing database:
```bash
npm run db:push
```

### 2. Package as Module
You can extract the core logic into a shared package:
- `/shared/schema.ts` - Database schema and types
- `/shared/rules.ts` - Business logic utilities
- `/client/src/pages/kiosk.tsx` - Kiosk UI component
- `/server/routes.ts` - API endpoints

### 3. GitHub Distribution
Push to GitHub and pull into other projects:
```bash
git init
git add .
git commit -m "Initial commit: TimeClock Kit v1.0"
git remote add origin <your-repo-url>
git push -u origin main
```

Then in other projects:
```bash
# Clone as submodule or copy relevant files
git submodule add <your-repo-url> packages/timeclock
```

## Development

### Project Structure
```
├── client/               # Frontend React app
│   └── src/
│       ├── pages/        # Page components
│       ├── components/   # Reusable UI components
│       └── lib/          # Client utilities
├── server/               # Backend Express server
│   ├── db.ts            # Database connection
│   ├── storage.ts       # Data access layer
│   └── routes.ts        # API endpoints
├── shared/               # Shared code (frontend + backend)
│   ├── schema.ts        # Database schema & types
│   └── rules.ts         # Business logic utilities
└── README.md
```

### Key Files
- `shared/schema.ts` - Drizzle schema definitions, relations, and TypeScript types
- `shared/rules.ts` - Punch rounding, validation, and formatting utilities
- `server/storage.ts` - Database operations interface
- `server/routes.ts` - API endpoint implementations
- `client/src/pages/kiosk.tsx` - Main kiosk interface

## Business Rules

- **Punch Rounding**: All punches rounded to nearest minute
- **Sequence Validation**: Must alternate between IN and OUT
- **PIN Security**: 4-digit PINs stored as bcrypt hashes
- **Auto-logout**: Kiosk resets 3 seconds after successful punch

## Security

- **PIN Hashing**: All PINs stored as bcrypt hashes (cost factor 10)
- **Re-verification**: Backend validates PIN on every punch request
- **PIN Lifecycle**: PIN cleared from memory immediately after verification
- **Auto-logout**: Kiosk automatically resets after:
  - 3 seconds after successful punch
  - 2 seconds after punch error
  - 30 seconds of inactivity while logged in
- **No Persistence**: No employee data or PINs stored in browser localStorage
- **Session Isolation**: Each punch requires re-verification, preventing cross-employee punches

## License

Proprietary - Internal use only

## Support

For questions or issues, contact your development team.
