import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, TrendingUp, Users, Clock, Download, Filter, Calendar, AlertTriangle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState } from "react";
import { format, subDays } from "date-fns";
import type { Employee } from "@shared/schema";
import { useLocation } from "wouter";

interface ReportsSummary {
  totalHoursPayPeriod: number;
  missedPunches: number;
  clockedInCount: number;
  avgHoursPerWeek: number;
}

interface DetailedReport {
  employeeId: number;
  displayName: string;
  email: string;
  totalHours: number;
  punchCount: number;
}

interface DailyReport {
  date: string;
  employeeId: number;
  displayName: string;
  email: string;
  hours: number;
  punchCount: number;
}

interface JobReport {
  jobId: number | null;
  jobName: string;
  jobCode: string | null;
  totalHours: number;
  punchCount: number;
}

export default function AdminReports() {
  const [, setLocation] = useLocation();
  
  // State for date range and employee filter
  const [startDate, setStartDate] = useState(format(subDays(new Date(), 30), "yyyy-MM-dd"));
  const [endDate, setEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("all");

  // Fetch summary statistics
  const { data: summaryData, isLoading: summaryLoading } = useQuery<{ summary: ReportsSummary }>({
    queryKey: ["/api/admin/reports/summary"],
  });

  // Fetch employees for filter dropdown
  const { data: employeesData } = useQuery<{ employees: Employee[] }>({
    queryKey: ["/api/admin/employees"],
  });

  // Fetch detailed reports
  const { data: detailedData, isLoading: detailedLoading } = useQuery<{ reports: DetailedReport[] }>({
    queryKey: ["/api/admin/reports/detailed", startDate, endDate, selectedEmployeeId],
    queryFn: async () => {
      const params = new URLSearchParams({
        startDate,
        endDate,
      });
      if (selectedEmployeeId !== "all") {
        params.append("employeeId", selectedEmployeeId);
      }
      const response = await fetch(`/api/admin/reports/detailed?${params}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch detailed reports");
      return response.json();
    },
  });

  // Fetch daily breakdown reports
  const { data: dailyData, isLoading: dailyLoading } = useQuery<{ dailyReports: DailyReport[] }>({
    queryKey: ["/api/admin/reports/daily", startDate, endDate, selectedEmployeeId],
    queryFn: async () => {
      const params = new URLSearchParams({
        startDate,
        endDate,
      });
      if (selectedEmployeeId !== "all") {
        params.append("employeeId", selectedEmployeeId);
      }
      const response = await fetch(`/api/admin/reports/daily?${params}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch daily reports");
      return response.json();
    },
  });

  // Fetch job breakdown reports
  const { data: jobData, isLoading: jobLoading } = useQuery<{ jobReports: JobReport[] }>({
    queryKey: ["/api/admin/reports/job-breakdown", startDate, endDate, selectedEmployeeId],
    queryFn: async () => {
      const params = new URLSearchParams({
        startDate,
        endDate,
      });
      if (selectedEmployeeId !== "all") {
        params.append("employeeId", selectedEmployeeId);
      }
      const response = await fetch(`/api/admin/reports/job-breakdown?${params}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch job breakdown");
      return response.json();
    },
  });

  const summary = summaryData?.summary;
  const employees = employeesData?.employees || [];
  const reports = detailedData?.reports || [];
  const dailyReports = dailyData?.dailyReports || [];
  const jobReports = jobData?.jobReports || [];

  const handleExportCSV = () => {
    if (reports.length === 0) return;

    const headers = ["Employee Name", "Email", "Total Hours", "Punch Count"];
    const rows = reports.map(r => [
      r.displayName,
      r.email,
      r.totalHours.toFixed(2),
      r.punchCount.toString(),
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hours-summary-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportDailyCSV = () => {
    if (dailyReports.length === 0) return;

    const headers = ["Date", "Employee Name", "Email", "Hours", "Punch Count"];
    const rows = dailyReports.map(r => [
      r.date,
      r.displayName,
      r.email,
      r.hours.toFixed(2),
      r.punchCount.toString(),
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daily-breakdown-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJobCSV = () => {
    if (jobReports.length === 0) return;

    const headers = ["Job Name", "Job Code", "Total Hours", "Punch Count"];
    const rows = jobReports.map(r => [
      r.jobName,
      r.jobCode || "",
      r.totalHours.toFixed(2),
      r.punchCount.toString(),
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `job-breakdown-${startDate}-to-${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleViewPunches = (employeeId: number, specificDate?: string) => {
    // Navigate to punch history page with pre-filled filters
    // If specificDate is provided (from Daily Breakdown), use it for both start and end
    const params = new URLSearchParams({
      employeeId: String(employeeId),
      startDate: specificDate || startDate,
      endDate: specificDate || endDate,
    });
    setLocation(`/admin/punches?${params.toString()}`);
  };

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
            <CardDescription>Total Hours (Pay Period)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                <Clock className="h-6 w-6 text-primary" />
              </div>
              <div>
                {summaryLoading ? (
                  <Skeleton className="h-9 w-16" />
                ) : (
                  <div className="text-3xl font-bold" data-testid="text-total-hours-pay-period">
                    {summary?.totalHoursPayPeriod?.toFixed(1) ?? "0.0"}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">All employees</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Missed Punches</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-lg bg-amber-600/10 flex items-center justify-center">
                <AlertTriangle className="h-6 w-6 text-amber-600" />
              </div>
              <div>
                {summaryLoading ? (
                  <Skeleton className="h-9 w-16" />
                ) : (
                  <div className="text-3xl font-bold" data-testid="text-missed-punches">
                    {summary?.missedPunches ?? 0}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">Employees with issues</p>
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

      {/* Reports with Tabs */}
      <Card>
        <CardHeader>
          <CardTitle>Hours Worked Reports</CardTitle>
          <CardDescription>
            View employee hours breakdown by date range
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Filters */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="startDate">Start Date</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                data-testid="input-start-date"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="endDate">End Date</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                data-testid="input-end-date"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="employee">Employee</Label>
              <Select value={selectedEmployeeId} onValueChange={setSelectedEmployeeId}>
                <SelectTrigger id="employee" data-testid="select-employee-filter">
                  <SelectValue placeholder="All Employees" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Employees</SelectItem>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={String(emp.id)}>
                      {emp.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Tabs for different report views */}
          <Tabs defaultValue="summary" className="w-full">
            <TabsList className="grid w-full grid-cols-3" data-testid="tabs-report-type">
              <TabsTrigger value="summary" data-testid="tab-summary">
                <BarChart3 className="h-4 w-4 mr-2" />
                Summary
              </TabsTrigger>
              <TabsTrigger value="daily" data-testid="tab-daily">
                <Calendar className="h-4 w-4 mr-2" />
                Daily Breakdown
              </TabsTrigger>
              <TabsTrigger value="job" data-testid="tab-job">
                <Users className="h-4 w-4 mr-2" />
                Job Breakdown
              </TabsTrigger>
            </TabsList>

            {/* Summary Tab Content */}
            <TabsContent value="summary" className="space-y-4">
              <div className="flex justify-end">
                <Button
                  onClick={handleExportCSV}
                  disabled={reports.length === 0}
                  variant="outline"
                  data-testid="button-export-csv"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export to CSV
                </Button>
              </div>

              {detailedLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : reports.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <div className="flex justify-center">
                    <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
                      <BarChart3 className="h-8 w-8 text-muted-foreground" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-lg">No Data Found</p>
                    <p className="text-muted-foreground max-w-md mx-auto">
                      No punch records found for the selected date range and employee filter.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="border rounded-md">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead className="text-right">Total Hours</TableHead>
                        <TableHead className="text-right">Punch Count</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reports.map((report) => (
                        <TableRow key={report.employeeId} data-testid={`row-report-${report.employeeId}`}>
                          <TableCell className="font-medium">{report.displayName}</TableCell>
                          <TableCell className="text-muted-foreground">{report.email}</TableCell>
                          <TableCell className="text-right font-mono">
                            {report.totalHours.toFixed(2)} hrs
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              className="h-auto p-0 text-primary hover:underline hover:bg-transparent"
                              onClick={() => handleViewPunches(report.employeeId)}
                              data-testid={`button-view-punches-${report.employeeId}`}
                            >
                              {report.punchCount}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="font-bold bg-muted/50">
                        <TableCell colSpan={2}>Total</TableCell>
                        <TableCell className="text-right font-mono">
                          {reports.reduce((sum, r) => sum + r.totalHours, 0).toFixed(2)} hrs
                        </TableCell>
                        <TableCell className="text-right">
                          {reports.reduce((sum, r) => sum + r.punchCount, 0)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>

            {/* Daily Breakdown Tab Content */}
            <TabsContent value="daily" className="space-y-4">
              <div className="flex justify-end">
                <Button
                  onClick={handleExportDailyCSV}
                  disabled={dailyReports.length === 0}
                  variant="outline"
                  data-testid="button-export-daily-csv"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export to CSV
                </Button>
              </div>

              {dailyLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : dailyReports.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <div className="flex justify-center">
                    <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
                      <Calendar className="h-8 w-8 text-muted-foreground" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-lg">No Data Found</p>
                    <p className="text-muted-foreground max-w-md mx-auto">
                      No punch records found for the selected date range and employee filter.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="border rounded-md">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Employee Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead className="text-right">Hours</TableHead>
                        <TableHead className="text-right">Punches</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {dailyReports.map((report, idx) => (
                        <TableRow key={`${report.employeeId}-${report.date}`} data-testid={`row-daily-${idx}`}>
                          <TableCell className="font-mono">{report.date}</TableCell>
                          <TableCell className="font-medium">{report.displayName}</TableCell>
                          <TableCell className="text-muted-foreground">{report.email}</TableCell>
                          <TableCell className="text-right font-mono">
                            {report.hours.toFixed(2)} hrs
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              className="h-auto p-0 text-primary hover:underline hover:bg-transparent"
                              onClick={() => handleViewPunches(report.employeeId, report.date)}
                              data-testid={`button-view-daily-punches-${report.employeeId}-${report.date}`}
                            >
                              {report.punchCount}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="font-bold bg-muted/50">
                        <TableCell colSpan={3}>Total</TableCell>
                        <TableCell className="text-right font-mono">
                          {dailyReports.reduce((sum, r) => sum + r.hours, 0).toFixed(2)} hrs
                        </TableCell>
                        <TableCell className="text-right">
                          {dailyReports.reduce((sum, r) => sum + r.punchCount, 0)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>

            {/* Job Breakdown Tab Content */}
            <TabsContent value="job" className="space-y-4">
              <div className="flex justify-end">
                <Button
                  onClick={handleExportJobCSV}
                  disabled={jobReports.length === 0}
                  variant="outline"
                  data-testid="button-export-job-csv"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Export to CSV
                </Button>
              </div>

              {jobLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : jobReports.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <div className="flex justify-center">
                    <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
                      <Users className="h-8 w-8 text-muted-foreground" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-lg">No Data Found</p>
                    <p className="text-muted-foreground max-w-md mx-auto">
                      No punch records found for the selected date range and employee filter.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="border rounded-md">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Job Name</TableHead>
                        <TableHead>Job Code</TableHead>
                        <TableHead className="text-right">Total Hours</TableHead>
                        <TableHead className="text-right">Punch Count</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {jobReports.map((report) => (
                        <TableRow key={report.jobId || 0} data-testid={`row-job-${report.jobId || 0}`}>
                          <TableCell className="font-medium">{report.jobName}</TableCell>
                          <TableCell className="text-muted-foreground font-mono">
                            {report.jobCode || "-"}
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            {report.totalHours.toFixed(2)} hrs
                          </TableCell>
                          <TableCell className="text-right">
                            {report.punchCount}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="font-bold bg-muted/50">
                        <TableCell colSpan={2}>Total</TableCell>
                        <TableCell className="text-right font-mono">
                          {jobReports.reduce((sum, r) => sum + r.totalHours, 0).toFixed(2)} hrs
                        </TableCell>
                        <TableCell className="text-right">
                          {jobReports.reduce((sum, r) => sum + r.punchCount, 0)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
