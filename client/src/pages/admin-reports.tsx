import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, TrendingUp, Users, Clock } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

interface ReportsSummary {
  totalEmployees: number;
  punchesToday: number;
  clockedInCount: number;
  avgHoursPerWeek: number;
}

export default function AdminReports() {
  // Fetch summary statistics
  const { data: summaryData, isLoading: summaryLoading } = useQuery<{ summary: ReportsSummary }>({
    queryKey: ["/api/admin/reports/summary"],
  });

  const summary = summaryData?.summary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight" data-testid="text-page-title">
          Reports & Analytics
        </h1>
        <p className="text-muted-foreground">
          View insights and analytics for your workforce
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Employees</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <Users className="h-6 w-6 text-primary" />
              </div>
              <div>
                {summaryLoading ? (
                  <Skeleton className="h-9 w-16" />
                ) : (
                  <div className="text-3xl font-bold" data-testid="text-total-employees">
                    {summary?.totalEmployees ?? 0}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">Active accounts</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Punches Today</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-lg bg-green-600/10 flex items-center justify-center">
                <Clock className="h-6 w-6 text-green-600" />
              </div>
              <div>
                {summaryLoading ? (
                  <Skeleton className="h-9 w-16" />
                ) : (
                  <div className="text-3xl font-bold" data-testid="text-punches-today">
                    {summary?.punchesToday ?? 0}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">Clock in/out events</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Currently Clocked In</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-lg bg-blue-600/10 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                {summaryLoading ? (
                  <Skeleton className="h-9 w-16" />
                ) : (
                  <div className="text-3xl font-bold" data-testid="text-clocked-in">
                    {summary?.clockedInCount ?? 0}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">Active employees</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg Hours/Week</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-lg bg-orange-600/10 flex items-center justify-center">
                <BarChart3 className="h-6 w-6 text-orange-600" />
              </div>
              <div>
                {summaryLoading ? (
                  <Skeleton className="h-9 w-16" />
                ) : (
                  <div className="text-3xl font-bold" data-testid="text-avg-hours">
                    {summary?.avgHoursPerWeek?.toFixed(1) ?? "0.0"}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">Per employee</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Placeholder for detailed reports */}
      <Card>
        <CardHeader>
          <CardTitle>Detailed Reports</CardTitle>
          <CardDescription>
            Advanced analytics and reporting features
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 space-y-3">
            <div className="flex justify-center">
              <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
                <BarChart3 className="h-8 w-8 text-muted-foreground" />
              </div>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-lg">Coming Soon</p>
              <p className="text-muted-foreground max-w-md mx-auto">
                Detailed reports including hours worked, overtime tracking, payroll summaries,
                and custom date range filtering will be available in a future update.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
