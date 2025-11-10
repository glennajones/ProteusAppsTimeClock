# TimeClock Kit Integration Guide

This guide shows how to integrate TimeClock Kit into your existing PostgreSQL/Drizzle application using npm workspaces.

## Overview

TimeClock Kit is designed as a portable time clock system that can be dropped into any existing TypeScript/React/Express application. It includes:

- **Shared** (`@timeclock-kit/timeclock/shared`): Database schema, business rules, licensing logic
- **Server** (`@timeclock-kit/timeclock/server`): Express routes, storage adapters
- **Client** (`@timeclock-kit/timeclock/client`): React pages, components, and hooks

## Method 1: NPM Workspaces (Recommended)

This approach keeps TimeClock as a separate package that can be updated independently.

### Step 1: Set up your host app as a workspace

In your TimeKeeper app, update `package.json`:

```json
{
  "name": "timekeeper-app",
  "private": true,
  "workspaces": [
    "packages/*"
  ]
}
```

### Step 2: Add TimeClock as a workspace

```bash
# From your TimeKeeper root directory
mkdir -p packages
cd packages
git clone <timeclock-repo-url> timeclock
# OR copy the TimeClock directory here
```

### Step 3: Update TimeClock's package.json

See `PACKAGE_JSON_CHANGES.md` for the complete list of required changes.

Key changes:
- Set `"name": "@timeclock-kit/timeclock"`
- Set `"private": false`
- Add `exports` configuration for importing different parts
- Move React/Express to `peerDependencies`

### Step 4: Install workspace dependency in TimeKeeper

```bash
# From TimeKeeper root
npm install @timeclock-kit/timeclock@workspace:*
```

## Integration into TimeKeeper

### 1. Integrate Database Schema

In your TimeKeeper `shared/schema.ts`:

```typescript
import {
  companies,
  sites,
  employees,
  punches,
  punchAudits,
  jobs,
  premiumPlanFeatures,
  companyPlanActivations,
  // ... other TimeClock tables
} from '@timeclock-kit/timeclock/shared/schema';

// Export TimeClock tables alongside your existing schema
export {
  companies,
  sites,
  employees,
  punches,
  punchAudits,
  jobs,
  premiumPlanFeatures,
  companyPlanActivations,
};

// Your existing TimeKeeper tables
export const timers = pgTable('timers', { ... });
export const sessions = pgTable('sessions', { ... });
```

### 2. Integrate Server Routes

In your TimeKeeper `server/index.ts` or `server/routes.ts`:

```typescript
import { registerRoutes, storage } from '@timeclock-kit/timeclock/server';

// Register TimeClock routes alongside your existing routes
// TimeClock uses routes like: /api/kiosk/*, /api/admin/*, /api/employee/*
await registerRoutes(app);

// Your existing routes continue to work alongside TimeClock routes
app.get('/api/timers', ...);
```

**Alternative**: If you want to use a custom database instance:

```typescript
import { DatabaseStorage, registerRoutes, type IStorage } from '@timeclock-kit/timeclock/server';
import { db } from './db'; // Your existing db instance

// Create TimeClock storage with your db
const timeclockStorage = new DatabaseStorage();

// Register routes (they use the default storage singleton)
await registerRoutes(app);
```

### 3. Integrate Client Pages

In your TimeKeeper `client/src/App.tsx`:

```typescript
import { Switch, Route } from 'wouter';
import {
  KioskPage,
  EmployeeLoginPage,
  EmployeeDashboardPage,
  AdminEmployeesPage,
  AdminPunchesPage,
  AdminReportsPage,
  AdminSettingsPage,
} from '@timeclock-kit/timeclock/client';

// Your existing pages
import HomePage from './pages/home';
import TimersPage from './pages/timers';

function Router() {
  return (
    <Switch>
      {/* Your existing routes */}
      <Route path="/" component={HomePage} />
      <Route path="/timers" component={TimersPage} />
      
      {/* TimeClock routes */}
      <Route path="/timeclock" component={KioskPage} />
      <Route path="/timeclock/employee/login" component={EmployeeLoginPage} />
      <Route path="/timeclock/employee/dashboard" component={EmployeeDashboardPage} />
      <Route path="/timeclock/admin/employees" component={AdminEmployeesPage} />
      <Route path="/timeclock/admin/punches" component={AdminPunchesPage} />
      <Route path="/timeclock/admin/reports" component={AdminReportsPage} />
      <Route path="/timeclock/admin/settings" component={AdminSettingsPage} />
      {/* ... more TimeClock admin routes */}
    </Switch>
  );
}
```

### 4. Add Navigation

Update your sidebar or navigation to include TimeClock:

```typescript
import { AdminSidebar } from '@timeclock-kit/timeclock/client';

function AppSidebar() {
  return (
    <Sidebar>
      <SidebarContent>
        {/* Your existing nav */}
        <SidebarGroup>
          <SidebarGroupLabel>TimeKeeper</SidebarGroupLabel>
          <SidebarMenuItem>
            <Link href="/">Dashboard</Link>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <Link href="/timers">Timers</Link>
          </SidebarMenuItem>
        </SidebarGroup>
        
        {/* TimeClock nav */}
        <AdminSidebar />
      </SidebarContent>
    </Sidebar>
  );
}
```

### 5. Merge Styling (if needed)

If your TimeKeeper has different Tailwind config:

```typescript
// tailwind.config.ts
import timeclockConfig from '@timeclock-kit/timeclock/config/tailwind';

export default {
  ...timeclockConfig,
  content: [
    ...timeclockConfig.content,
    './client/src/**/*.{ts,tsx}', // Your content
  ],
  theme: {
    extend: {
      ...timeclockConfig.theme.extend,
      // Your customizations
    },
  },
};
```

## Method 2: Direct Copy (Less Recommended)

If workspaces don't fit your needs, you can copy files directly:

1. Copy `shared/schema.ts`, `shared/rules.ts`, `shared/licensing.ts` to your shared folder
2. Copy server routes to your server folder
3. Copy client pages/components to your client folder
4. Update imports manually

## Database Migrations

After integrating the schema, push changes to your database:

```bash
npm run db:push
```

## Configuration

### 1. Environment Variables

Ensure these are set in your environment:

- `DATABASE_URL` - PostgreSQL connection string
- `SESSION_SECRET` - For Express sessions
- `NODE_ENV` - development or production

### 2. Company Settings

TimeClock requires a company record. Create one via the admin interface or seed:

```typescript
await db.insert(companies).values({
  name: 'Your Company',
  payPeriodType: 'biweekly',
  payPeriodAnchorDate: new Date('2025-01-01'),
  authMethod: 'pin', // or 'face' or 'both'
  jobTrackingMode: 'select_at_punch', // or 'none' or 'job_switching'
});
```

### 3. Create Sites & Employees

Use the admin interface at `/timeclock/admin/sites` and `/timeclock/admin/employees`.

## Testing the Integration

1. Navigate to `/timeclock` - should show kiosk interface
2. Create an employee with a PIN
3. Try clocking in/out
4. Check `/timeclock/admin/punches` to verify punches are recorded
5. View `/timeclock/admin/reports` for time summaries

## Customization

### Styling

TimeClock uses shadcn/ui components that inherit your global CSS variables. Customize colors in `client/src/index.css`:

```css
:root {
  --primary: <your-primary-color>;
  --background: <your-background>;
  /* ... */
}
```

### Routes

TimeClock server routes use `/api/kiosk/*`, `/api/admin/*`, and `/api/employee/*`. Client routes use `/timeclock/*`. These paths are defined in the TimeClock codebase and would require modifying the routes.ts file to change.

### Features

Toggle features in Company Settings:
- Authentication method (PIN, face, both)
- Job tracking mode (none, select at punch, job switching)
- Geofencing per site

## Troubleshooting

### "Module not found" errors

Make sure workspace is properly linked:
```bash
npm install
```

### Type errors

Ensure peer dependencies match:
- react ^18
- express ^4
- drizzle-orm ^0.39

### Database errors

Run migrations:
```bash
npm run db:push
```

## Support

For issues or questions about integration, refer to the main TimeClock documentation or create an issue in the repository.
