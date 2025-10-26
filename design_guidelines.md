# TimeClock Kit - Design Guidelines

## Design Approach

**Selected Approach**: Design System - Material Design  
**Rationale**: Enterprise time-tracking application requiring clarity, reliability, and touch-friendly interactions for kiosk use. Material Design provides robust patterns for data-heavy admin interfaces and clear, actionable touch targets for kiosk interactions.

**Core Principles**:
- Clarity and legibility at all screen sizes
- Touch-optimized for tablet kiosk mode
- Professional, trustworthy aesthetic for workforce management
- Data hierarchy for admin reporting

---

## Typography

**Font Family**: 
- Primary: 'Inter' or 'Roboto' (Google Fonts)
- Monospace: 'Roboto Mono' for PIN entry, timestamps, and numerical data

**Hierarchy**:
- **Hero/Page Titles**: 3xl to 4xl, font-semibold to font-bold
- **Section Headers**: 2xl, font-semibold  
- **Card Titles**: xl, font-medium
- **Body Text**: base (16px), font-normal
- **Labels/Meta**: sm, font-medium
- **PIN Display**: 4xl to 5xl, font-bold, monospace (for visual feedback)
- **Timestamps**: sm, monospace

---

## Layout System

**Spacing Primitives**: Tailwind units of 2, 4, 6, 8, 12, 16, 24
- Component padding: p-4 to p-8
- Section spacing: space-y-6 to space-y-8
- Card gaps: gap-4 to gap-6
- Touch target minimum: 12 (48px)

**Container Widths**:
- Kiosk app: max-w-md to max-w-lg (centered, focused interaction)
- Admin app: max-w-7xl (wide data tables and dashboards)
- Forms: max-w-md

**Grid System**:
- Admin dashboards: grid-cols-1 md:grid-cols-2 lg:grid-cols-3
- Stat cards: grid-cols-2 lg:grid-cols-4
- Punch history: Full-width responsive tables

---

## Component Library

### Kiosk App Components

**PIN Entry Screen**:
- Centered layout with max-w-md
- Large numeric keypad (3x4 grid) with buttons sized h-16 to h-20
- PIN display area showing dots (••••) with generous spacing (gap-4)
- Clear/backspace button prominently placed
- Touch targets minimum 48px with p-4
- Card elevation: shadow-lg with rounded-xl

**Clock In/Out Interface**:
- Two primary action buttons stacked vertically
- Button size: h-20 to h-24 for easy touch
- Full width with rounded-lg
- Icon + text layout (clock icon + "Clock In"/"Clock Out")
- Success confirmation modal after punch with timestamp display
- Current status indicator: "Currently Clocked [In/Out]" with subtle badge

**Employee Info Display**:
- Avatar or initials circle (h-16 w-16)
- Employee name in text-xl font-semibold
- Current site name in text-sm
- Last punch time with timestamp formatting

### Admin App Components

**Dashboard Overview**:
- Stats grid: Currently clocked in count, today's total punches, active employees
- Each stat card: p-6, rounded-lg, shadow with large numerical display (text-4xl)
- Recent punches list: compact table with 10-15 rows visible
- Date range selector in header

**Punch History Table**:
- Responsive table with sticky header
- Columns: Employee, Site, Type (IN/OUT), Timestamp, Location (if applicable)
- Row height: py-4 for readability
- Alternating row treatment for scannability
- Sortable columns with icon indicators
- Export button (CSV/PDF) in table header

**Employee Management**:
- Employee cards in grid layout
- Each card shows: name, email, role badge, active status toggle
- Quick actions: Edit PIN, View history, Deactivate
- Add new employee button: fixed position bottom-right (FAB pattern)

**Site Management**:
- Site cards with name, address, timezone
- Geofence status indicator (for Tier 2 readiness)
- Edit/delete actions in card footer

### Shared UI Components

**Buttons**:
- Primary: Large touch targets (h-12 to h-20 for kiosk)
- Secondary: h-10 to h-12 for admin actions
- Icon buttons: h-10 w-10 minimum
- Consistent rounded-lg treatment
- Loading states with spinner

**Forms**:
- Input fields: h-12 with p-4, rounded-md
- Labels: text-sm font-medium, mb-2
- Error messages: text-sm below inputs
- Form sections with space-y-4
- Submit buttons full width on mobile, inline on desktop

**Cards**:
- Standard elevation: shadow-md
- Hover elevation (admin): shadow-lg transition
- Padding: p-6 for content, p-4 for compact
- Rounded: rounded-lg
- Header/body/footer sections with borders or spacing

**Modals**:
- Confirmation modals: max-w-sm to max-w-md centered
- Backdrop: Semi-transparent overlay
- Close button: top-right corner
- Action buttons: right-aligned, primary + cancel

**Badges**:
- Role badges: px-3 py-1, rounded-full, text-xs font-semibold
- Status indicators: h-2 w-2 rounded-full dot (active/inactive)
- Punch type tags: "IN" (success style), "OUT" (neutral style)

**Navigation** (Admin):
- Sidebar: w-64 fixed on desktop, drawer on mobile
- Navigation items: px-4 py-3 with icon + label
- Active state: highlighted with subtle treatment
- Logo/company branding in sidebar header

---

## Kiosk-Specific Patterns

**Touch Optimization**:
- All interactive elements minimum h-12 (48px)
- Spacing between touch targets: gap-4 minimum
- No hover states (touch-only environment)
- Clear active/pressed states with scale/shadow feedback

**Single-Purpose Screens**:
- One primary action per screen
- Large, centered layouts (max-w-md to max-w-lg)
- Generous whitespace around key elements
- Auto-logout timer after successful punch

**Feedback & Confirmation**:
- Success animations: subtle scale/fade
- Audio feedback optional (for accessibility)
- Large confirmation screens with timestamp
- Automatic return to PIN entry after 3-5 seconds

---

## Admin-Specific Patterns

**Data Density**:
- Compact table rows for efficient scanning
- Filters and search always visible in table headers
- Pagination controls: 25/50/100 rows per page
- Quick filters: Today, This Week, This Month, Custom Range

**Hierarchy & Sections**:
- Page header with title + primary action
- Breadcrumb navigation for deep pages
- Tabbed interfaces for related data (Employees, Sites, Reports)
- Collapsible sections for advanced filters

---

## Responsive Breakpoints

**Kiosk App**: 
- Optimized for tablet landscape (1024px+)
- Also functional on mobile for emergency use
- Single-column layouts throughout

**Admin App**:
- Mobile: Single column, hamburger menu, stacked cards
- Tablet (md:768px): Two-column grids, visible sidebar toggle  
- Desktop (lg:1024px+): Three-column grids, persistent sidebar

---

## Accessibility

- ARIA labels on all icon-only buttons
- Keyboard navigation for admin app
- Focus indicators: ring-2 ring-offset-2 on interactive elements
- High contrast between text and backgrounds
- Form validation with clear error messaging
- Consistent tab order through forms and interfaces

---

## Animations

**Minimal and Purposeful**:
- Button press: scale-95 on active state
- Modal entry/exit: fade + slide (duration-200)
- Success confirmation: gentle fade-in (duration-300)
- NO continuous animations or looping effects
- NO scroll-triggered animations
- Table sorting: No animation, instant feedback

---

## Images

**Not Required**: This is a utility application focused on data and functionality. No hero images or decorative imagery needed.

**Icons**: Use Heroicons (CDN) throughout for consistency:
- Clock icon for punch actions
- User icon for employee displays  
- Location pin for site indicators
- Check/X for status indicators
- Calendar for date selection
- Download for export actions

---

## Special Considerations

**Multi-Tenancy Branding** (Schema includes company logo/colors):
- Display company logo in kiosk header (h-12 to h-16)
- Admin sidebar company branding
- Ability to apply company primary color to key accent elements (Tier 2+)
- Default to neutral professional palette for entry tier

**Security & Privacy**:
- PIN input obscured with dots
- Clear session indicators
- Auto-logout messaging
- No sensitive data display on kiosk after punch