import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, TrendingUp, Users, Clock, Download, Filter, Calendar, AlertTriangle, ChevronLeft, ChevronRight, ClipboardCheck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState, useEffect, useMemo } from "react";
import { format, subDays, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, addDays, addWeeks, addMonths, subWeeks, subMonths, parseISO } from "date-fns";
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

interface CertificationRecord {
  id: number;
  employeeId: number;
  weekStartDate: string;
  weekEndDate: string;
  totalHours: number;
  certifiedAt: string;
  employeeName?: string;
}

interface EmployeeCertStatus {
  employeeId: number;
  employeeName: string;
  certified: boolean;
  certifiedAt: string | null;
  totalHours: number | null;
}

interface CertificationsResponse {
  certifications: CertificationRecord[];
  currentWeek: {
    weekStart: string;
    weekEnd: string;
    employeeStatuses: EmployeeCertStatus[];
  };
}

type PeriodType = "day" | "week" | "pay-period" | "month";

interface CompanySettings {
  payPeriodType: "weekly" | "bi-weekly" | "semi-monthly" | "monthly";
  payPeriodStartDate: string;
  weekStartDay: number;
}

// Helper function to calculate pay period range for a specific date
function calculatePayPeriodRange(
  date: Date,
  payPeriodType: "weekly" | "bi-weekly" | "semi-monthly" | "monthly",
  payPeriodStartDateStr: string,
  weekStartDay: number
): { startDate: string; endDate: string } {
  if (payPeriodType === "weekly") {
    // For weekly, use weekStartDay (0=Sunday, 1=Monday, etc.)
    const weekStart = startOfWeek(date, { weekStartsOn: weekStartDay as 0 | 1 | 2 | 3 | 4 | 5 | 6 });
    const weekEnd = endOfWeek(date, { weekStartsOn: weekStartDay as 0 | 1 | 2 | 3 | 4 | 5 | 6 });
    return {
      startDate: format(weekStart, "yyyy-MM-dd"),
      endDate: format(weekEnd, "yyyy-MM-dd"),
    };
  }
  
  if (payPeriodType === "bi-weekly") {
    const anchor = parseISO(payPeriodStartDateStr);
    const daysSinceAnchor = Math.floor((date.getTime() - anchor.getTime()) / (1000 * 60 * 60 * 24));
    const periodNumber = Math.floor(daysSinceAnchor / 14);
    
    const periodStart = addDays(anchor, periodNumber * 14);
    const periodEnd = addDays(periodStart, 13);
    
    return {
      startDate: format(periodStart, "yyyy-MM-dd"),
      endDate: format(periodEnd, "yyyy-MM-dd"),
    };
  }
  
  if (payPeriodType === "semi-monthly") {
    const day = date.getDate();
    if (day <= 15) {
      return {
        startDate: format(new Date(date.getFullYear(), date.getMonth(), 1), "yyyy-MM-dd"),
        endDate: format(new Date(date.getFullYear(), date.getMonth(), 15), "yyyy-MM-dd"),
      };
    } else {
      return {
        startDate: format(new Date(date.getFullYear(), date.getMonth(), 16), "yyyy-MM-dd"),
        endDate: format(endOfMonth(date), "yyyy-MM-dd"),
      };
    }
  }
  
  // Monthly
  return {
    startDate: format(startOfMonth(date), "yyyy-MM-dd"),
    endDate: format(endOfMonth(date), "yyyy-MM-dd"),
  };
}

export default function AdminReports() {
  const [, setLocation] = useLocation();
  
  // Load period type from localStorage or default to "month"
  const [periodType, setPeriodType] = useState<PeriodType>(() => {
    const saved = localStorage.getItem("adminReportsPeriodType");
    return (saved as PeriodType) || "month";
  });
  
  // State for selected date (the date picker value)
  const [selectedDate, setSelectedDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));
  
  // State for employee filter
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("all");

  // Save period type to localStorage
  useEffect(() => {
    localStorage.setItem("adminReportsPeriodType", periodType);
  }, [periodType]);

  // Fetch company settings for pay period calculations
  const { data: companyData } = useQuery<{ company: CompanySettings }>({
    queryKey: ["/api/admin/company/settings"],
  });

  const companySettings = companyData?.company;

  // Calculate date range based on period type and selected date
  const { startDate, endDate } = useMemo(() => {
    // Validate selected date
    if (!selectedDate) {
      const today = new Date();
      return {
        startDate: format(startOfMonth(today), "yyyy-MM-dd"),
        endDate: format(endOfMonth(today), "yyyy-MM-dd"),
      };
    }
    
    const date = parseISO(selectedDate);
    
    // Check if date is valid
    if (isNaN(date.getTime())) {
      const today = new Date();
      return {
        startDate: format(startOfMonth(today), "yyyy-MM-dd"),
        endDate: format(endOfMonth(today), "yyyy-MM-dd"),
      };
    }
    
    switch (periodType) {
      case "day":
        return {
          startDate: format(startOfDay(date), "yyyy-MM-dd"),
          endDate: format(endOfDay(date), "yyyy-MM-dd"),
        };
      
      case "week":
        // Use Monday as week start (1)
        const weekStart = startOfWeek(date, { weekStartsOn: 1 });
        const weekEnd = endOfWeek(date, { weekStartsOn: 1 });
        return {
          startDate: format(weekStart, "yyyy-MM-dd"),
          endDate: format(weekEnd, "yyyy-MM-dd"),
        };
      
      case "month":
        return {
          startDate: format(startOfMonth(date), "yyyy-MM-dd"),
          endDate: format(endOfMonth(date), "yyyy-MM-dd"),
        };
      
      case "pay-period":
        if (!companySettings) {
          // Default to month if company settings aren't loaded yet
          return {
            startDate: format(startOfMonth(date), "yyyy-MM-dd"),
            endDate: format(endOfMonth(date), "yyyy-MM-dd"),
          };
        }
        
        return calculatePayPeriodRange(
          date,
          companySettings.payPeriodType,
          companySettings.payPeriodStartDate,
          companySettings.weekStartDay
        );
      
      default:
        return {
          startDate: format(startOfMonth(date), "yyyy-MM-dd"),
          endDate: format(endOfMonth(date), "yyyy-MM-dd"),
        };
    }
  }, [selectedDate, periodType, companySettings]);

  // Fetch summary statistics
  const { data: summaryData, isLoading: summaryLoading } = useQuery<{ summary: ReportsSummary }>({
    queryKey: ["/api/admin/reports/summary"],
  });

  // Fetch admin info to check role for pay rate visibility
  const { data: adminData } = useQuery<{ admin: { id: number; role: string } }>({
    queryKey: ["/api/admin/me"],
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

  const { data: certsData, isLoading: certsLoading } = useQuery<CertificationsResponse>({
    queryKey: ["/api/admin/certifications"],
  });

  const summary = summaryData?.summary;
  const employees = employeesData?.employees || [];
  const reports = detailedData?.reports || [];
  const dailyReports = dailyData?.dailyReports || [];
  const jobReports = jobData?.jobReports || [];
  const admin = adminData?.admin;

  // Check if current admin can view pay rates
  const canViewPayRates = admin && (admin.role === "admin" || admin.role === "payroll_admin");

  // Helper function to get employee pay rate
  const getEmployeePayRate = (employeeId: number): number | null => {
    const employee = employees.find(e => e.id === employeeId);
    return employee?.payRate ? parseFloat(employee.payRate) : null;
  };

  // Helper function to calculate gross pay
  const calculateGrossPay = (hours: number, employeeId: number): string | null => {
    const payRate = getEmployeePayRate(employeeId);
    if (!payRate) return null;
    return (hours * payRate).toFixed(2);
  };

  // Helper function to calculate overtime (for weekly reports)
  const calculateOvertimeForReport = (hours: number, employeeId: number) => {
    const payRate = getEmployeePayRate(employeeId);
    if (!payRate) return null;
    
    const regularHours = Math.min(hours, 40);
    const overtimeHours = Math.max(hours - 40, 0);
    const regularPay = regularHours * payRate;
    const overtimePay = overtimeHours * payRate * 1.5;
    const totalPay = regularPay + overtimePay;
    
    return {
      regularHours,
      overtimeHours,
      regularPay,
      overtimePay,
      totalPay
    };
  };

  // Get period type label for display
  const periodTypeLabel = useMemo(() => {
    switch (periodType) {
      case "day":
        return "Daily";
      case "week":
        return "Weekly";
      case "month":
        return "Monthly";
      case "pay-period":
        if (companySettings?.payPeriodType === "weekly") return "Pay Period (Weekly)";
        if (companySettings?.payPeriodType === "bi-weekly") return "Pay Period (Bi-Weekly)";
        if (companySettings?.payPeriodType === "semi-monthly") return "Pay Period (Semi-Monthly)";
        if (companySettings?.payPeriodType === "monthly") return "Pay Period (Monthly)";
        return "Pay Period";
      default:
        return "";
    }
  }, [periodType, companySettings]);

  // Navigation handlers
  const handlePrevious = () => {
    // Validate current selected date
    if (!selectedDate) return;
    const date = parseISO(selectedDate);
    if (isNaN(date.getTime())) return;
    
    let newDate: Date;
    
    switch (periodType) {
      case "day":
        newDate = addDays(date, -1);
        break;
      case "week":
        newDate = subWeeks(date, 1);
        break;
      case "month":
        newDate = subMonths(date, 1);
        break;
      case "pay-period":
        // Default to monthly if company settings aren't loaded
        if (!companySettings) {
          newDate = subMonths(date, 1);
          break;
        }
        // Move back by the period length
        if (companySettings.payPeriodType === "weekly") {
          newDate = subWeeks(date, 1);
        } else if (companySettings.payPeriodType === "bi-weekly") {
          newDate = addDays(date, -14);
        } else if (companySettings.payPeriodType === "semi-monthly") {
          // Move to previous semi-monthly period
          if (date.getDate() <= 15) {
            // Currently in first half, move to second half of previous month
            newDate = new Date(date.getFullYear(), date.getMonth() - 1, 16);
          } else {
            // Currently in second half, move to first half of same month
            newDate = new Date(date.getFullYear(), date.getMonth(), 1);
          }
        } else {
          newDate = subMonths(date, 1);
        }
        break;
      default:
        newDate = date;
    }
    
    setSelectedDate(format(newDate, "yyyy-MM-dd"));
  };
  
  const handleNext = () => {
    // Validate current selected date
    if (!selectedDate) return;
    const date = parseISO(selectedDate);
    if (isNaN(date.getTime())) return;
    
    let newDate: Date;
    
    switch (periodType) {
      case "day":
        newDate = addDays(date, 1);
        break;
      case "week":
        newDate = addWeeks(date, 1);
        break;
      case "month":
        newDate = addMonths(date, 1);
        break;
      case "pay-period":
        // Default to monthly if company settings aren't loaded
        if (!companySettings) {
          newDate = addMonths(date, 1);
          break;
        }
        // Move forward by the period length
        if (companySettings.payPeriodType === "weekly") {
          newDate = addWeeks(date, 1);
        } else if (companySettings.payPeriodType === "bi-weekly") {
          newDate = addDays(date, 14);
        } else if (companySettings.payPeriodType === "semi-monthly") {
          // Move to next semi-monthly period
          if (date.getDate() <= 15) {
            // Currently in first half, move to second half of same month
            newDate = new Date(date.getFullYear(), date.getMonth(), 16);
          } else {
            // Currently in second half, move to first half of next month
            newDate = new Date(date.getFullYear(), date.getMonth() + 1, 1);
          }
        } else {
          newDate = addMonths(date, 1);
        }
        break;
      default:
        newDate = date;
    }
    
    setSelectedDate(format(newDate, "yyyy-MM-dd"));
  };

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
          {/* Period Selector and Filters */}
          <div className="space-y-4">
            {/* Period Type Selector */}
            <div className="flex items-center gap-2 flex-wrap">
              <Label className="text-sm font-medium">View by:</Label>
              <div className="flex gap-1">
                <Button
                  variant={periodType === "day" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPeriodType("day")}
                  data-testid="button-period-day"
                >
                  Day
                </Button>
                <Button
                  variant={periodType === "week" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPeriodType("week")}
                  data-testid="button-period-week"
                >
                  Week
                </Button>
                <Button
                  variant={periodType === "pay-period" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPeriodType("pay-period")}
                  data-testid="button-period-pay-period"
                >
                  Pay Period
                </Button>
                <Button
                  variant={periodType === "month" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setPeriodType("month")}
                  data-testid="button-period-month"
                >
                  Month
                </Button>
              </div>
            </div>

            {/* Navigation and Date Picker */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Period Navigation</Label>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handlePrevious}
                    data-testid="button-previous-period"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <div className="flex-1">
                    <Input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      data-testid="input-selected-date"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleNext}
                    data-testid="button-next-period"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Showing: {format(parseISO(startDate), "MMM d, yyyy")} - {format(parseISO(endDate), "MMM d, yyyy")} ({periodTypeLabel})
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="employee">Employee Filter</Label>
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
          </div>

          {/* Tabs for different report views */}
          <Tabs defaultValue="summary" className="w-full">
            <TabsList className="grid w-full grid-cols-4" data-testid="tabs-report-type">
              <TabsTrigger value="summary" data-testid="tab-summary">
                <BarChart3 className="h-4 w-4 mr-2" />
                Summary
              </TabsTrigger>
              <TabsTrigger value="daily" data-testid="tab-daily">
                <Calendar className="h-4 w-4 mr-2" />
                Daily
              </TabsTrigger>
              <TabsTrigger value="job" data-testid="tab-job">
                <Users className="h-4 w-4 mr-2" />
                Job
              </TabsTrigger>
              <TabsTrigger value="certifications" data-testid="tab-certifications">
                <ClipboardCheck className="h-4 w-4 mr-2" />
                Certifications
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
                        {canViewPayRates && periodType === "week" && (
                          <>
                            <TableHead className="text-right">Regular (40h)</TableHead>
                            <TableHead className="text-right">OT Hours</TableHead>
                            <TableHead className="text-right">OT Pay (1.5x)</TableHead>
                          </>
                        )}
                        {canViewPayRates && <TableHead className="text-right">Gross Pay</TableHead>}
                        <TableHead className="text-right">Punch Count</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reports.map((report) => {
                        const grossPay = canViewPayRates ? calculateGrossPay(report.totalHours, report.employeeId) : null;
                        const overtime = canViewPayRates && periodType === "week" ? calculateOvertimeForReport(report.totalHours, report.employeeId) : null;
                        return (
                          <TableRow key={report.employeeId} data-testid={`row-report-${report.employeeId}`}>
                            <TableCell className="font-medium">{report.displayName}</TableCell>
                            <TableCell className="text-muted-foreground">{report.email}</TableCell>
                            <TableCell className="text-right font-mono">
                              {report.totalHours.toFixed(2)} hrs
                            </TableCell>
                            {canViewPayRates && periodType === "week" && overtime && (
                              <>
                                <TableCell className="text-right font-mono">
                                  ${overtime.regularPay.toFixed(2)}
                                </TableCell>
                                <TableCell className="text-right font-mono">
                                  {overtime.overtimeHours.toFixed(1)} hrs
                                </TableCell>
                                <TableCell className="text-right font-mono text-primary">
                                  ${overtime.overtimePay.toFixed(2)}
                                </TableCell>
                              </>
                            )}
                            {canViewPayRates && (
                              <TableCell className="text-right font-mono text-primary font-semibold" data-testid={`grosspay-${report.employeeId}`}>
                                {grossPay ? `$${grossPay}` : <span className="text-muted-foreground">No rate</span>}
                              </TableCell>
                            )}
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
                        );
                      })}
                      <TableRow className="font-bold bg-muted/50">
                        <TableCell colSpan={2}>Total</TableCell>
                        <TableCell className="text-right font-mono">
                          {reports.reduce((sum, r) => sum + r.totalHours, 0).toFixed(2)} hrs
                        </TableCell>
                        {canViewPayRates && periodType === "week" && (
                          <>
                            <TableCell className="text-right font-mono">
                              ${reports.reduce((sum, r) => {
                                const ot = calculateOvertimeForReport(r.totalHours, r.employeeId);
                                return sum + (ot ? ot.regularPay : 0);
                              }, 0).toFixed(2)}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {reports.reduce((sum, r) => {
                                const ot = calculateOvertimeForReport(r.totalHours, r.employeeId);
                                return sum + (ot ? ot.overtimeHours : 0);
                              }, 0).toFixed(1)} hrs
                            </TableCell>
                            <TableCell className="text-right font-mono text-primary">
                              ${reports.reduce((sum, r) => {
                                const ot = calculateOvertimeForReport(r.totalHours, r.employeeId);
                                return sum + (ot ? ot.overtimePay : 0);
                              }, 0).toFixed(2)}
                            </TableCell>
                          </>
                        )}
                        {canViewPayRates && (
                          <TableCell className="text-right font-mono text-primary font-semibold">
                            ${reports.reduce((sum, r) => {
                              const grossPay = calculateGrossPay(r.totalHours, r.employeeId);
                              return sum + (grossPay ? parseFloat(grossPay) : 0);
                            }, 0).toFixed(2)}
                          </TableCell>
                        )}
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
                        {canViewPayRates && <TableHead className="text-right">Gross Pay</TableHead>}
                        <TableHead className="text-right">Punches</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {dailyReports.map((report, idx) => {
                        const grossPay = canViewPayRates ? calculateGrossPay(report.hours, report.employeeId) : null;
                        return (
                          <TableRow key={`${report.employeeId}-${report.date}`} data-testid={`row-daily-${idx}`}>
                            <TableCell className="font-mono">{report.date}</TableCell>
                            <TableCell className="font-medium">{report.displayName}</TableCell>
                            <TableCell className="text-muted-foreground">{report.email}</TableCell>
                            <TableCell className="text-right font-mono">
                              {report.hours.toFixed(2)} hrs
                            </TableCell>
                            {canViewPayRates && (
                              <TableCell className="text-right font-mono text-primary">
                                {grossPay ? `$${grossPay}` : <span className="text-muted-foreground">No rate</span>}
                              </TableCell>
                            )}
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
                        );
                      })}
                      <TableRow className="font-bold bg-muted/50">
                        <TableCell colSpan={3}>Total</TableCell>
                        <TableCell className="text-right font-mono">
                          {dailyReports.reduce((sum, r) => sum + r.hours, 0).toFixed(2)} hrs
                        </TableCell>
                        {canViewPayRates && (
                          <TableCell className="text-right font-mono text-primary">
                            ${dailyReports.reduce((sum, r) => {
                              const grossPay = calculateGrossPay(r.hours, r.employeeId);
                              return sum + (grossPay ? parseFloat(grossPay) : 0);
                            }, 0).toFixed(2)}
                          </TableCell>
                        )}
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

            {/* Certifications Tab Content */}
            <TabsContent value="certifications" className="space-y-6">
              {certsLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : !certsData ? (
                <div className="text-center py-12 space-y-3">
                  <div className="flex justify-center">
                    <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
                      <ClipboardCheck className="h-8 w-8 text-muted-foreground" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-lg">No Data Available</p>
                    <p className="text-muted-foreground max-w-md mx-auto">
                      Weekly hour certifications will appear here after employees certify their hours on Fridays.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div>
                    <h3 className="text-sm font-semibold mb-2">
                      Current Week Status ({new Date(certsData.currentWeek.weekStart).toLocaleDateString()} - {new Date(certsData.currentWeek.weekEnd).toLocaleDateString()})
                    </h3>
                    <div className="border rounded-md">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Employee</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Hours</TableHead>
                            <TableHead className="text-right">Certified At</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {certsData.currentWeek.employeeStatuses.map((emp) => (
                            <TableRow key={emp.employeeId} data-testid={`row-cert-status-${emp.employeeId}`}>
                              <TableCell className="font-medium">{emp.employeeName}</TableCell>
                              <TableCell>
                                {emp.certified ? (
                                  <span className="inline-flex items-center gap-1 text-sm text-green-700 dark:text-green-400">
                                    <ClipboardCheck className="h-3.5 w-3.5" /> Certified
                                  </span>
                                ) : (
                                  <span className="text-sm text-muted-foreground">Not certified</span>
                                )}
                              </TableCell>
                              <TableCell className="text-right font-mono">
                                {emp.totalHours !== null ? `${emp.totalHours.toFixed(2)} hrs` : "-"}
                              </TableCell>
                              <TableCell className="text-right text-muted-foreground">
                                {emp.certifiedAt ? new Date(emp.certifiedAt).toLocaleString() : "-"}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>

                  {certsData.certifications.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold mb-2">All Certification Records</h3>
                      <div className="border rounded-md">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Employee</TableHead>
                              <TableHead>Week</TableHead>
                              <TableHead className="text-right">Total Hours</TableHead>
                              <TableHead className="text-right">Certified At</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {certsData.certifications.map((cert) => (
                              <TableRow key={cert.id} data-testid={`row-cert-${cert.id}`}>
                                <TableCell className="font-medium">
                                  {cert.employeeName || `Employee #${cert.employeeId}`}
                                </TableCell>
                                <TableCell className="text-muted-foreground">
                                  {new Date(cert.weekStartDate).toLocaleDateString()} - {new Date(cert.weekEndDate).toLocaleDateString()}
                                </TableCell>
                                <TableCell className="text-right font-mono">
                                  {cert.totalHours.toFixed(2)} hrs
                                </TableCell>
                                <TableCell className="text-right text-muted-foreground">
                                  {new Date(cert.certifiedAt).toLocaleString()}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
