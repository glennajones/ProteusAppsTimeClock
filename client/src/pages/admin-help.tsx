import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Users, 
  Clock, 
  MapPin, 
  Briefcase, 
  DollarSign, 
  Settings,
  FileText,
  Key,
  Shield,
  TrendingUp,
  AlertCircle,
  ChevronRight,
  CheckCircle2
} from "lucide-react";
import { Link } from "wouter";

export default function AdminHelpPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <Link href="/admin">
              <Button variant="ghost" size="sm" data-testid="button-back-admin">
                ← Back to Admin Portal
              </Button>
            </Link>
          </div>
          <h1 className="text-4xl font-bold">Administrator Help Guide</h1>
          <p className="text-muted-foreground mt-2">
            Complete guide to managing TimeClock Kit
          </p>
          <Badge variant="secondary" className="mt-3" data-testid="badge-last-updated">
            Last Updated: November 9, 2025
          </Badge>
        </div>

        {/* Quick Start vs Full Guide Tabs */}
        <Tabs defaultValue="quickstart" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="quickstart" data-testid="tab-quickstart">Quick Start</TabsTrigger>
            <TabsTrigger value="reference" data-testid="tab-reference">Full Reference</TabsTrigger>
          </TabsList>

          {/* Quick Start Guide */}
          <TabsContent value="quickstart" className="space-y-6 mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                  Essential Admin Tasks
                </CardTitle>
                <CardDescription>
                  The most common operations you'll perform daily
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Task 1 */}
                <div className="flex gap-4">
                  <div className="flex-shrink-0">
                    <Users className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg mb-2">Adding New Employees</h3>
                    <ol className="list-decimal list-inside text-muted-foreground space-y-1 ml-4">
                      <li>Navigate to "Employees" in the admin sidebar</li>
                      <li>Click "Add Employee"</li>
                      <li>Fill in name, email, and assign to a site</li>
                      <li>Set a 4-digit PIN (keep it secure and share with employee)</li>
                      <li>Optionally configure pay rate if using payroll features</li>
                    </ol>
                  </div>
                </div>

                {/* Task 2 */}
                <div className="flex gap-4">
                  <div className="flex-shrink-0">
                    <Clock className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg mb-2">Reviewing & Editing Punches</h3>
                    <ol className="list-decimal list-inside text-muted-foreground space-y-1 ml-4">
                      <li>Navigate to "Punch History"</li>
                      <li>Use filters to find specific employees or time periods</li>
                      <li>Click "Edit" on any punch to modify time, type, or job</li>
                      <li>Add a reason for the edit (for audit trail)</li>
                      <li>System warns you about consecutive same-type punches (missed punches)</li>
                    </ol>
                  </div>
                </div>

                {/* Task 3 */}
                <div className="flex gap-4">
                  <div className="flex-shrink-0">
                    <FileText className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg mb-2">Generating Reports</h3>
                    <ol className="list-decimal list-inside text-muted-foreground space-y-1 ml-4">
                      <li>Navigate to "Reports"</li>
                      <li>Select time period (Day, Week, Pay Period, or Month)</li>
                      <li>View Summary (totals), Daily Breakdown, or Job Breakdown</li>
                      <li>Export to CSV for payroll processing</li>
                      <li>Payroll admins see gross pay and overtime columns</li>
                    </ol>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Critical Setup Tasks */}
            <Card>
              <CardHeader>
                <CardTitle>First-Time Setup Checklist</CardTitle>
                <CardDescription>Complete these before employees start using the system</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-start gap-3 p-3 rounded-lg hover-elevate">
                  <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Configure Company Settings</p>
                    <p className="text-sm text-muted-foreground">
                      Set pay period type, week start day, and authentication methods
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg hover-elevate">
                  <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Create Sites</p>
                    <p className="text-sm text-muted-foreground">
                      Add all physical locations where employees will clock in/out
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg hover-elevate">
                  <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Set Up Jobs (Optional)</p>
                    <p className="text-sm text-muted-foreground">
                      If tracking different positions, create jobs and enable job tracking mode
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg hover-elevate">
                  <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Add Employees</p>
                    <p className="text-sm text-muted-foreground">
                      Create employee accounts and assign PINs
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg hover-elevate">
                  <CheckCircle2 className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Configure Pay Rates (Optional)</p>
                    <p className="text-sm text-muted-foreground">
                      Set hourly rates for employees and jobs if using payroll features
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Full Reference Guide */}
          <TabsContent value="reference" className="space-y-6 mt-6">
            {/* Employee Management */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Employee Management
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Adding Employees</h4>
                  <p className="text-muted-foreground mb-2">
                    Required fields when creating a new employee:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Display Name:</strong> How the employee appears in the system</li>
                    <li><strong>Email:</strong> Must be unique across all employees</li>
                    <li><strong>PIN:</strong> 4-digit authentication code (keep secure)</li>
                    <li><strong>Site Assignment:</strong> Determines timezone and geofencing rules</li>
                    <li><strong>Role:</strong> Employee (default), Admin, or Payroll Admin</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Employee Roles</h4>
                  <p className="text-muted-foreground mb-2">
                    Three role types with different permissions:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Employee:</strong> Can clock in/out and view their own dashboard</li>
                    <li><strong>Payroll Admin:</strong> Can view/edit pay rates and see gross pay in reports</li>
                    <li><strong>Admin:</strong> Full access to all features including employee management and system settings</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Editing Employee Information</h4>
                  <p className="text-muted-foreground mb-2">
                    You can update employee details at any time:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Click "Edit" next to any employee in the list</li>
                    <li>Modify name, email, PIN, site assignment, or role</li>
                    <li>Changes take effect immediately</li>
                    <li>Changing site affects timezone and geofencing for future punches</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Deactivating vs. Deleting</h4>
                  <p className="text-muted-foreground">
                    <strong>Important:</strong> Deleting an employee removes all their punch history. For employees who leave, consider keeping them in the system (inactive) to preserve historical data for compliance and reporting.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Face Recognition Enrollment (Optional)</h4>
                  <p className="text-muted-foreground">
                    If face recognition is enabled, employees can enroll at kiosks. Their face template is securely stored and used for authentication alongside PIN.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Punch History & Editing */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Punch History & Corrections
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Viewing Punch History</h4>
                  <p className="text-muted-foreground mb-2">
                    The Punch History page shows all employee punches with powerful filtering:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Filter by employee, date range, or punch type (IN/OUT)</li>
                    <li>Sort by timestamp, employee name, or punch type</li>
                    <li>See associated job/position for each punch (if job tracking enabled)</li>
                    <li>Warning icons indicate potential issues (missed punches)</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Missed Punch Detection</h4>
                  <p className="text-muted-foreground mb-2">
                    The system automatically flags potential errors:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Consecutive IN punches:</strong> Employee clocked in twice without clocking out</li>
                    <li><strong>Consecutive OUT punches:</strong> Employee clocked out twice without clocking in</li>
                    <li>These appear with warning icons and require correction</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Editing Punches</h4>
                  <p className="text-muted-foreground mb-2">
                    To correct punch records:
                  </p>
                  <ol className="list-decimal list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Click "Edit" next to the punch you want to modify</li>
                    <li>Change the punch type (IN/OUT), timestamp, or job assignment</li>
                    <li>Provide a reason for the edit (required for audit trail)</li>
                    <li>Click "Save Changes"</li>
                  </ol>
                  <p className="text-muted-foreground mt-2">
                    All edits are logged with before/after values, who made the change, when, and why.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Adding Missing Punches</h4>
                  <p className="text-muted-foreground">
                    If an employee forgot to clock in or out, you can manually add punches through the punch editing interface. Create the missing IN or OUT punch with the correct timestamp to complete the shift.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Audit Trail</h4>
                  <p className="text-muted-foreground">
                    Every punch edit is permanently logged for compliance. Click "View History" on any edited punch to see the complete transaction history including original values and all modifications.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Sites & Geofencing */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" />
                  Sites & Geofencing
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Creating Sites</h4>
                  <p className="text-muted-foreground mb-2">
                    Sites represent physical locations where employees clock in/out:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Name:</strong> Display name for the location</li>
                    <li><strong>Address:</strong> Full street address</li>
                    <li><strong>Timezone:</strong> Critical for accurate time tracking (e.g., America/New_York)</li>
                    <li><strong>Active Status:</strong> Inactive sites preserve history but prevent new punches</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Geofencing Options</h4>
                  <p className="text-muted-foreground mb-2">
                    Control where employees can clock in/out:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
                    <li><strong>None:</strong> No location restrictions (employees can clock in from anywhere)</li>
                    <li><strong>Radius:</strong> Employees must be within X meters of site coordinates
                      <ul className="list-disc list-inside ml-6 mt-1 space-y-1">
                        <li>Enter latitude/longitude coordinates</li>
                        <li>Set radius in meters (e.g., 100m for typical workplace)</li>
                      </ul>
                    </li>
                    <li><strong>Polygon:</strong> Define custom boundary using multiple GPS coordinates
                      <ul className="list-disc list-inside ml-6 mt-1 space-y-1">
                        <li>Enter array of [latitude, longitude] points</li>
                        <li>System creates enclosed area using all points</li>
                        <li>Useful for irregularly shaped properties</li>
                      </ul>
                    </li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Timezone Considerations</h4>
                  <p className="text-muted-foreground">
                    Each site's timezone is critical for accurate time tracking. When employees clock in/out, their punches are recorded in the site's timezone. This ensures correct hours calculation across daylight saving changes and for multi-location businesses.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Geofencing Best Practices</h4>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Allow some buffer (50-100m) to account for GPS accuracy</li>
                    <li>Test geofencing at the site before enforcing</li>
                    <li>Web portal punches bypass geofencing (use for remote workers)</li>
                    <li>Kiosk punches enforce geofencing if configured</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            {/* Job Tracking */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Briefcase className="h-5 w-5" />
                  Job Tracking System
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Understanding Job Tracking Modes</h4>
                  <p className="text-muted-foreground mb-2">
                    Three modes for tracking employee time by job/position:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
                    <li><strong>None:</strong> No job tracking. Simple clock in/out only.</li>
                    <li><strong>Select at Punch:</strong> Employees choose job when clocking in or out. Good for employees who typically work one job per shift.</li>
                    <li><strong>Job Switching:</strong> Employees can switch between jobs while clocked in. Ideal for multi-tasking employees who need to track time per project/task.</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Creating Jobs</h4>
                  <p className="text-muted-foreground mb-2">
                    To create a new job/position:
                  </p>
                  <ol className="list-decimal list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Navigate to Settings → Jobs Management</li>
                    <li>Click "Add Job"</li>
                    <li>Enter job name (e.g., "Cashier", "Kitchen Staff")</li>
                    <li>Optionally add a job code (e.g., "CSH-01")</li>
                    <li>Set active status</li>
                  </ol>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Configuring Job Tracking Mode</h4>
                  <p className="text-muted-foreground mb-2">
                    Set company-wide job tracking mode in Settings → Company Settings:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Mode applies to all employees and kiosks</li>
                    <li>Changes take effect immediately</li>
                    <li>Employees see job selection UI based on the mode</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Job-Specific Pay Rates</h4>
                  <p className="text-muted-foreground mb-2">
                    If using pay rate features, you can set different rates per job:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Employee has a default hourly rate</li>
                    <li>Individual jobs can override with their own rate</li>
                    <li>System automatically calculates pay using correct rate per punch</li>
                    <li>Useful when some positions earn higher wages</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Reporting by Job</h4>
                  <p className="text-muted-foreground">
                    The Job Breakdown report shows total hours worked per job for selected time period. Use this for labor cost analysis and staffing optimization.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Pay Rates */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5" />
                  Pay Rate Management
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Access Control</h4>
                  <p className="text-muted-foreground mb-2">
                    <strong>Important:</strong> Only Admin and Payroll Admin roles can view or edit pay rates. This protects sensitive payroll information.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Setting Employee Pay Rates</h4>
                  <p className="text-muted-foreground mb-2">
                    To configure an employee's hourly rate:
                  </p>
                  <ol className="list-decimal list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Navigate to Employees</li>
                    <li>Click "Edit" next to the employee</li>
                    <li>Enter their hourly pay rate (e.g., 15.50)</li>
                    <li>Save changes</li>
                  </ol>
                  <p className="text-muted-foreground mt-2">
                    This becomes their default rate used for all punches unless overridden by job-specific rates.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Setting Job-Specific Pay Rates</h4>
                  <p className="text-muted-foreground mb-2">
                    If different positions have different wages:
                  </p>
                  <ol className="list-decimal list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Navigate to Settings → Jobs Management</li>
                    <li>Click "Edit" next to a job</li>
                    <li>Enter the hourly rate for that position</li>
                    <li>Save changes</li>
                  </ol>
                  <p className="text-muted-foreground mt-2">
                    When an employee works this job, the job rate overrides their default employee rate.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Pay Rate Hierarchy</h4>
                  <p className="text-muted-foreground mb-2">
                    The system uses this priority order:
                  </p>
                  <ol className="list-decimal list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Job-specific rate (if punch has jobId and job has a rate configured)</li>
                    <li>Employee default rate (if no job rate available)</li>
                    <li>No rate (if neither is configured - gross pay not shown)</li>
                  </ol>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Overtime Calculation</h4>
                  <p className="text-muted-foreground mb-2">
                    For weekly pay periods, overtime is calculated automatically:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>First 40 hours per week = regular rate</li>
                    <li>Hours beyond 40 = 1.5x the regular rate</li>
                    <li>Applies to both employee and job-specific rates</li>
                    <li>Shown in reports and employee dashboards</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Clearing Pay Rates</h4>
                  <p className="text-muted-foreground">
                    To remove a pay rate, edit the employee or job and clear the pay rate field completely. Gross pay estimates will no longer appear for that employee or job.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Reports */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Reports & Analytics
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Period Selection</h4>
                  <p className="text-muted-foreground mb-2">
                    Reports can be generated for four time periods:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Day:</strong> Single day view</li>
                    <li><strong>Week:</strong> Sunday-Saturday (or configured week start day)</li>
                    <li><strong>Pay Period:</strong> Based on company pay period settings</li>
                    <li><strong>Month:</strong> Calendar month view</li>
                  </ul>
                  <p className="text-muted-foreground mt-2">
                    Use Previous/Next buttons to navigate between periods.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Summary Report</h4>
                  <p className="text-muted-foreground mb-2">
                    Shows per-employee totals for selected period:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Total hours worked per employee</li>
                    <li>Punch count</li>
                    <li>Gross pay (if payroll admin and rates configured)</li>
                    <li>Overtime breakdown (for weekly periods with pay rates)</li>
                    <li>Click employee's punch count to see detailed history</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Daily Breakdown Report</h4>
                  <p className="text-muted-foreground mb-2">
                    Granular day-by-day analysis:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Shows each employee's hours per day in the period</li>
                    <li>Identifies which days employees worked</li>
                    <li>Helpful for attendance tracking</li>
                    <li>Includes gross pay per day (if payroll admin)</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Job Breakdown Report</h4>
                  <p className="text-muted-foreground mb-2">
                    Labor analysis by job/position:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Total hours worked per job across all employees</li>
                    <li>Useful for labor cost tracking</li>
                    <li>Helps identify staffing needs</li>
                    <li>Shows gross labor cost per job (if payroll admin)</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">CSV Export</h4>
                  <p className="text-muted-foreground mb-2">
                    All reports can be exported to CSV for payroll processing:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Click "Export CSV" on any report tab</li>
                    <li>Opens in Excel or other spreadsheet software</li>
                    <li>Includes all columns shown in the UI</li>
                    <li>Overtime columns included for weekly period reports (if payroll admin)</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Role-Based Visibility</h4>
                  <p className="text-muted-foreground">
                    Only Admin and Payroll Admin roles see gross pay and overtime columns in reports. Regular employees cannot access the Reports section.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Company Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Company Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Pay Period Configuration</h4>
                  <p className="text-muted-foreground mb-2">
                    Configure how pay periods are calculated:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Pay Period Type:</strong> Weekly, Bi-weekly, Semi-monthly, or Monthly</li>
                    <li><strong>Start Date:</strong> First day of a pay period (anchor date)</li>
                    <li><strong>Week Start Day:</strong> Usually Sunday or Monday</li>
                  </ul>
                  <p className="text-muted-foreground mt-2">
                    These settings affect employee dashboards and report calculations.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Authentication Methods</h4>
                  <p className="text-muted-foreground mb-2">
                    Control how employees authenticate:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>PIN Only:</strong> 4-digit PIN authentication (default, most common)</li>
                    <li><strong>Face Recognition Only:</strong> Biometric authentication (requires enrollment)</li>
                    <li><strong>PIN or Face:</strong> Allow either method (most flexible)</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Job Tracking Mode</h4>
                  <p className="text-muted-foreground mb-2">
                    Set company-wide job tracking behavior:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>None: No job tracking</li>
                    <li>Select at Punch: Choose job when clocking in/out</li>
                    <li>Job Switching: Switch jobs while clocked in</li>
                  </ul>
                  <p className="text-muted-foreground mt-2">
                    Create jobs in Settings → Jobs Management before enabling job tracking.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* API Integration */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Key className="h-5 w-5" />
                  API Integration (Premium)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Licensing Model</h4>
                  <p className="text-muted-foreground mb-2">
                    TimeClock Kit has a two-tier feature system:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Free Features:</strong> Manual pay rate management, all core time tracking</li>
                    <li><strong>Premium Features:</strong> API integration for external HR/payroll systems (requires license)</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Activating a License</h4>
                  <p className="text-muted-foreground mb-2">
                    To enable API integration features:
                  </p>
                  <ol className="list-decimal list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Navigate to Settings → API Integration</li>
                    <li>Enter your license key (format: TK-XXXX...)</li>
                    <li>Click "Activate License"</li>
                    <li>System validates key against company ID and feature set</li>
                    <li>Premium features unlock immediately upon successful activation</li>
                  </ol>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">API Integration Features</h4>
                  <p className="text-muted-foreground mb-2">
                    Once licensed, you can:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Sync employee data from external HR systems</li>
                    <li>Push punch data to payroll platforms</li>
                    <li>Automate pay rate updates from external sources</li>
                    <li>Integrate with scheduling software</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Security</h4>
                  <p className="text-muted-foreground">
                    License keys are validated using HMAC-SHA256 cryptographic signatures. Keys are company-specific and cannot be shared between organizations. All API endpoints require proper authentication.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Troubleshooting */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5" />
                  Common Issues & Solutions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Employee Can't Clock In</h4>
                  <p className="text-muted-foreground mb-2">
                    Possible causes and solutions:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Already clocked in:</strong> Check punch history for unpaired IN punch</li>
                    <li><strong>Geofencing:</strong> Verify employee is within allowed area</li>
                    <li><strong>Incorrect PIN:</strong> Reset PIN in employee settings</li>
                    <li><strong>Site inactive:</strong> Ensure assigned site is active</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Hours Don't Match Expected</h4>
                  <p className="text-muted-foreground mb-2">
                    Common reasons for discrepancies:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Rounding:</strong> Remember punches are rounded to nearest 15 minutes</li>
                    <li><strong>Unpaired punches:</strong> Check for missed clock in or out</li>
                    <li><strong>Timezone:</strong> Verify site timezone is correct</li>
                    <li><strong>Period boundaries:</strong> Ensure punch falls within expected date range</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Pay Rates Not Showing</h4>
                  <p className="text-muted-foreground mb-2">
                    Check these items:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>User role must be Admin or Payroll Admin</li>
                    <li>Pay rate must be configured for employee or job</li>
                    <li>Log out and back in to refresh permissions</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Geofencing Not Working</h4>
                  <p className="text-muted-foreground mb-2">
                    Troubleshooting steps:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Verify GPS coordinates are correct (test with Google Maps)</li>
                    <li>Increase radius to account for GPS accuracy (~50-100m buffer)</li>
                    <li>Check that browser/kiosk has location permissions enabled</li>
                    <li>Web portal punches bypass geofencing</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">License Activation Fails</h4>
                  <p className="text-muted-foreground mb-2">
                    License validation failures:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Verify license key is entered exactly as provided</li>
                    <li>License must match your company ID</li>
                    <li>Check expiration date (if applicable)</li>
                    <li>Contact vendor for new license if validation continues to fail</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            {/* Best Practices */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Best Practices
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Daily Operations</h4>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Review punch history daily for missed punches</li>
                    <li>Correct errors promptly to maintain accurate records</li>
                    <li>Always provide edit reasons for audit trail</li>
                    <li>Keep employee site assignments up to date</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Security</h4>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Keep employee PINs confidential</li>
                    <li>Limit Admin/Payroll Admin role assignments</li>
                    <li>Regularly review employee access and roles</li>
                    <li>Don't share license keys publicly</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Payroll Processing</h4>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Export reports as CSV at end of pay period</li>
                    <li>Verify all punches are paired before processing</li>
                    <li>Review overtime calculations for accuracy</li>
                    <li>Keep historical data for compliance</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Data Retention</h4>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Don't delete employees - mark inactive instead</li>
                    <li>Preserve punch history for legal compliance</li>
                    <li>Keep sites and jobs active if they have historical data</li>
                    <li>Audit trail is permanent and cannot be deleted</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
