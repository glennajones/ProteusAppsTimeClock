import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, Users, Building2, FileText } from "lucide-react";

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-8 px-4">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header */}
          <div className="space-y-2">
            <h1 className="text-4xl font-bold tracking-tight" data-testid="text-admin-title">
              TimeClock Admin Portal
            </h1>
            <p className="text-muted-foreground text-lg">
              Manage employees, sites, and punch records
            </p>
          </div>

          {/* Coming soon cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="hover-elevate">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Users className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <CardTitle>Employee Management</CardTitle>
                    <CardDescription>Add, edit, and manage employees</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Coming in Tier 2: Create employee accounts, set PINs, assign roles, and manage active status.
                </p>
              </CardContent>
            </Card>

            <Card className="hover-elevate">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Building2 className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <CardTitle>Site Management</CardTitle>
                    <CardDescription>Configure work sites and locations</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Coming in Tier 2: Add sites, configure timezones, and set up geofencing for location validation.
                </p>
              </CardContent>
            </Card>

            <Card className="hover-elevate">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Clock className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <CardTitle>Punch History</CardTitle>
                    <CardDescription>View and manage time punches</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Coming in Tier 2: Search punch records, filter by employee/site/date, and export reports.
                </p>
              </CardContent>
            </Card>

            <Card className="hover-elevate">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <FileText className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <CardTitle>Reports & Analytics</CardTitle>
                    <CardDescription>Hours tracking and payroll</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Coming in Tier 2: Generate reports by employee, calculate hours worked, and export for payroll.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Info card */}
          <Card className="border-primary/20 bg-primary/5">
            <CardContent className="pt-6">
              <p className="text-sm">
                <span className="font-semibold">Entry Tier (Current):</span> The kiosk is fully functional with PIN-based employee verification and clock in/out tracking. This admin portal will be expanded in Tier 2 with full management capabilities.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
