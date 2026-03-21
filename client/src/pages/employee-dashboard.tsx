import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Clock, LogOut, Calendar, TrendingUp, CheckCircle2, XCircle, Briefcase, AlertTriangle, HelpCircle, ChevronLeft, ChevronRight, History, ClipboardCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format, addDays, subDays, addWeeks, subWeeks } from "date-fns";
import { Link } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatPunchTime, formatPunchDateTime, formatHours, calculateHoursFromPunches } from "@shared/rules";
import type { Employee, Punch, Job, Company } from "@shared/schema";

type WeeklySummary = {
  weekStart: string;
  weekEnd: string;
  dailyBreakdown: { day: string; date: string; hours: number }[];
  totalHours: number;
  alreadyCertified: boolean;
};

type DashboardData = {
  currentlyIn: boolean;
  jobTrackingMode: "none" | "select_at_punch" | "job_switching";
  hours: {
    daily: number;
    weekly: number;
    payPeriod: number;
  };
  hoursByJob: Record<number, number>;
  periods: {
    week: {
      start: string;
      end: string;
    };
    payPeriod: {
      start: string;
      end: string;
      type: "weekly" | "bi-weekly" | "semi-monthly" | "monthly";
    };
  };
  recentPunches: Punch[];
};

type HistoryData = {
  periodType: string;
  period: {
    start: string;
    end: string;
    payPeriodType: "weekly" | "bi-weekly" | "semi-monthly" | "monthly";
  };
  totalHours: number;
  hoursByJob: Record<number, number>;
  punches: Punch[];
  jobTrackingMode: "none" | "select_at_punch" | "job_switching";
};

export default function EmployeeDashboardPage() {
  const { toast } = useToast();
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const [showCertificationDialog, setShowCertificationDialog] = useState(false);
  const [certificationChecked, setCertificationChecked] = useState(false);
  
  // History navigation state
  const [historyPeriodType, setHistoryPeriodType] = useState<"week" | "pay-period">("week");
  const [historySelectedDate, setHistorySelectedDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));

  // Fetch current employee
  const { data: employeeData, isLoading: isLoadingEmployee, error: employeeError } = useQuery<{ employee: Employee }>({
    queryKey: ["/api/employee/me"],
    retry: false, // Don't retry on 401
  });

  // Fetch dashboard data (includes job tracking mode)
  const { data: dashboard, isLoading: isLoadingDashboard, error: dashboardError } = useQuery<DashboardData>({
    queryKey: ["/api/employee/dashboard"],
    refetchInterval: 60000, // Refresh every minute to update hours
    retry: false, // Don't retry on 401
  });

  // Fetch jobs for display (public kiosk endpoint with employee's siteId)
  const { data: jobs = [], isLoading: jobsLoading } = useQuery<Job[]>({
    queryKey: ["/api/kiosk/jobs", employeeData?.employee?.siteId],
    queryFn: async () => {
      const siteId = employeeData?.employee?.siteId;
      if (!siteId) return [];
      const response = await fetch(`/api/kiosk/jobs?siteId=${siteId}`);
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!employeeData?.employee?.siteId && dashboard?.jobTrackingMode !== "none",
  });

  // Fetch history data for period navigation
  const { data: historyData, isLoading: isLoadingHistory } = useQuery<HistoryData>({
    queryKey: ["/api/employee/history", historyPeriodType, historySelectedDate],
    queryFn: async () => {
      const response = await fetch(`/api/employee/history?periodType=${historyPeriodType}&selectedDate=${historySelectedDate}`);
      if (!response.ok) throw new Error("Failed to fetch history");
      return response.json();
    },
    retry: false,
  });

  // Check if today is Friday (for certification)
  const { data: fridayCheck } = useQuery<{ isFriday: boolean }>({
    queryKey: ["/api/employee/check-friday"],
    retry: false,
  });

  // Fetch weekly summary when certification dialog is open
  const { data: weeklySummary, isLoading: isLoadingSummary } = useQuery<WeeklySummary>({
    queryKey: ["/api/employee/weekly-summary"],
    enabled: showCertificationDialog,
    retry: false,
  });

  // Certification mutation
  const certifyMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/employee/certify-week", {});
      return await response.json();
    },
    onSuccess: () => {
      setShowCertificationDialog(false);
      setCertificationChecked(false);
      punchMutation.mutate("OUT");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to certify weekly hours",
        variant: "destructive",
      });
    },
  });

  const handleClockOut = () => {
    const isFriday = fridayCheck?.isFriday || false;
    if (isFriday && dashboard?.currentlyIn) {
      setShowCertificationDialog(true);
      setCertificationChecked(false);
    } else {
      punchMutation.mutate("OUT");
    }
  };

  // History navigation functions
  const navigatePeriod = (direction: "prev" | "next") => {
    const currentDate = new Date(historySelectedDate);
    let newDate: Date;
    
    if (historyPeriodType === "week") {
      newDate = direction === "prev" ? subWeeks(currentDate, 1) : addWeeks(currentDate, 1);
    } else {
      // For pay periods, move by appropriate amount based on pay period type
      const payPeriodType = historyData?.period?.payPeriodType || "bi-weekly";
      if (payPeriodType === "weekly") {
        newDate = direction === "prev" ? subWeeks(currentDate, 1) : addWeeks(currentDate, 1);
      } else if (payPeriodType === "bi-weekly") {
        newDate = direction === "prev" ? subDays(currentDate, 14) : addDays(currentDate, 14);
      } else if (payPeriodType === "semi-monthly") {
        newDate = direction === "prev" ? subDays(currentDate, 15) : addDays(currentDate, 15);
      } else {
        // Monthly - move by 30 days approximately
        newDate = direction === "prev" ? subDays(currentDate, 30) : addDays(currentDate, 30);
      }
    }
    
    setHistorySelectedDate(format(newDate, "yyyy-MM-dd"));
  };

  const goToCurrentPeriod = () => {
    setHistorySelectedDate(format(new Date(), "yyyy-MM-dd"));
  };

  // Redirect to login if not authenticated
  useEffect(() => {
    if (employeeError || dashboardError) {
      window.location.href = "/employee/login";
    }
  }, [employeeError, dashboardError]);

  // Helper to get job name
  const getJobName = (jobId: number | null) => {
    if (!jobId) return null;
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return `Job #${jobId}`;
    return job.code ? `${job.name} (${job.code})` : job.name;
  };

  // Overtime calculation helpers (overtime = hours > 40 per week at 1.5x rate)
  const calculateOvertime = (weeklyHours: number, payRate: number | null) => {
    const regularHours = Math.min(weeklyHours, 40);
    const overtimeHours = Math.max(weeklyHours - 40, 0);
    
    if (!payRate) {
      return { regularHours, overtimeHours, regularPay: null, overtimePay: null, totalPay: null };
    }
    
    const rate = parseFloat(payRate.toString());
    const regularPay = regularHours * rate;
    const overtimePay = overtimeHours * rate * 1.5;
    const totalPay = regularPay + overtimePay;
    
    return {
      regularHours,
      overtimeHours,
      regularPay,
      overtimePay,
      totalPay
    };
  };

  // Job switching mutation (Option B: job_switching mode)
  const switchJobMutation = useMutation({
    mutationFn: async (newJobId: number | null) => {
      const payload: any = {
        type: "OUT",
        jobId: null,
      };
      
      // First punch OUT from current job
      await apiRequest("POST", "/api/employee/punch", payload);
      
      // Then punch IN to new job
      const inPayload: any = {
        type: "IN",
        jobId: newJobId,
      };
      const response = await apiRequest("POST", "/api/employee/punch", inPayload);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employee/dashboard"] });
      toast({
        title: "Job Switched",
        description: "Successfully switched to the new job.",
      });
      setSelectedJobId(null); // Reset selection
    },
    onError: (error: any) => {
      if (error.message?.includes("Not authenticated") || error.message?.includes("401")) {
        window.location.href = "/employee/login";
        return;
      }
      
      toast({
        title: "Error",
        description: error.message || "Failed to switch job",
        variant: "destructive",
      });
    },
  });

  // Punch mutation
  const punchMutation = useMutation({
    mutationFn: async (type: "IN" | "OUT") => {
      // Check if job selection is required (Option A: select_at_punch mode)
      if (dashboard?.jobTrackingMode === "select_at_punch" && !selectedJobId) {
        throw new Error("Please select a job before clocking in/out.");
      }
      
      const response = await apiRequest("POST", "/api/employee/punch", {
        type,
        jobId: selectedJobId,
      });
      return await response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Punch recorded successfully. Logging out...",
      });
      
      // Auto-logout after successful punch
      setTimeout(() => {
        window.location.href = "/employee/login";
      }, 1500); // Give time to see the success message
    },
    onError: (error: any) => {
      // Redirect to login on 401
      if (error.message?.includes("Not authenticated") || error.message?.includes("401")) {
        window.location.href = "/employee/login";
        return;
      }

      if (error.message?.includes("certification required")) {
        setShowCertificationDialog(true);
        setCertificationChecked(false);
        return;
      }
      
      toast({
        title: "Error",
        description: error.message || "Failed to record punch",
        variant: "destructive",
      });
    },
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/employee/logout", {});
    },
    onSuccess: () => {
      window.location.href = "/employee/login";
    },
    onError: () => {
      // Even if logout fails (e.g., 401), still redirect to login
      window.location.href = "/employee/login";
    },
  });

  if (isLoadingEmployee || isLoadingDashboard) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  const employee = employeeData?.employee;
  const currentlyIn = dashboard?.currentlyIn || false;

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold" data-testid="text-employee-name">
              {employee?.displayName}
            </h1>
            <p className="text-muted-foreground">Employee Dashboard</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/employee/help">
              <Button
                variant="ghost"
                data-testid="button-help"
              >
                <HelpCircle className="mr-2 h-4 w-4" />
                Help
              </Button>
            </Link>
            <Button
              variant="ghost"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
              data-testid="button-logout"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>

        {/* Current Status & Clock In/Out */}
        <Card>
          <CardHeader>
            <CardTitle>Time Clock</CardTitle>
            <CardDescription>Clock in and out for your shift</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Current Status */}
            <div className="flex items-center gap-3 p-4 rounded-lg bg-muted">
              <div className="h-12 w-12 rounded-full bg-background flex items-center justify-center">
                {currentlyIn ? (
                  <CheckCircle2 className="h-6 w-6 text-primary" />
                ) : (
                  <XCircle className="h-6 w-6 text-muted-foreground" />
                )}
              </div>
              <div>
                <p className="text-sm font-medium">Current Status</p>
                <p className="text-xl font-bold" data-testid="text-status">
                  {currentlyIn ? "Clocked In" : "Clocked Out"}
                </p>
              </div>
            </div>

            {/* Job Selection (Option A: select_at_punch) - Only when NOT clocked in */}
            {dashboard?.jobTrackingMode === "select_at_punch" && !currentlyIn && jobs.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-muted-foreground" />
                  <label className="text-sm font-medium">Select Job</label>
                </div>
                <Select 
                  value={selectedJobId?.toString() || "none"} 
                  onValueChange={(value) => setSelectedJobId(value === "none" ? null : Number(value))}
                >
                  <SelectTrigger data-testid="select-job">
                    <SelectValue placeholder="Choose a job" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Job Selected</SelectItem>
                    {jobs.map((job) => (
                      <SelectItem key={job.id} value={job.id.toString()}>
                        {job.name} {job.code && `(${job.code})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Clock In/Out Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Button
                size="lg"
                variant={currentlyIn ? "secondary" : "default"}
                className="h-16 text-lg"
                onClick={() => punchMutation.mutate("IN")}
                disabled={currentlyIn || punchMutation.isPending || (dashboard?.jobTrackingMode !== "none" && jobsLoading)}
                data-testid="button-clock-in"
              >
                <Clock className="mr-2 h-5 w-5" />
                {jobsLoading ? "Loading Jobs..." : "Clock In"}
              </Button>

              <Button
                size="lg"
                variant={!currentlyIn ? "secondary" : "destructive"}
                className="h-16 text-lg"
                onClick={handleClockOut}
                disabled={!currentlyIn || punchMutation.isPending || (dashboard?.jobTrackingMode !== "none" && jobsLoading)}
                data-testid="button-clock-out"
              >
                <Clock className="mr-2 h-5 w-5" />
                {jobsLoading ? "Loading Jobs..." : "Clock Out"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Job Switching (Option B: job_switching) - Only when clocked in */}
        {dashboard?.jobTrackingMode === "job_switching" && currentlyIn && jobs.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Briefcase className="h-5 w-5" />
                Switch Job
              </CardTitle>
              <CardDescription>
                Change to a different job without clocking out
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Select 
                value={selectedJobId?.toString() || "none"} 
                onValueChange={(value) => setSelectedJobId(value === "none" ? null : Number(value))}
              >
                <SelectTrigger data-testid="select-switch-job">
                  <SelectValue placeholder="Choose a new job" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Job</SelectItem>
                  {jobs.map((job) => (
                    <SelectItem key={job.id} value={job.id.toString()}>
                      {job.name} {job.code && `(${job.code})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedJobId !== null && (
                <Button
                  className="w-full"
                  size="lg"
                  onClick={() => switchJobMutation.mutate(selectedJobId)}
                  disabled={switchJobMutation.isPending}
                  data-testid="button-switch-job"
                >
                  <Briefcase className="mr-2 h-4 w-4" />
                  {switchJobMutation.isPending ? "Switching..." : "Switch to This Job"}
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* Hours Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Daily Hours */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Today
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold" data-testid="text-daily-hours">
                {formatHours(dashboard?.hours.daily || 0)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {new Date().toLocaleDateString()}
              </p>
            </CardContent>
          </Card>

          {/* Weekly Hours (with Overtime) */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                This Week
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold" data-testid="text-weekly-hours">
                {formatHours(dashboard?.hours.weekly || 0)}
              </p>
              {employee?.payRate && (() => {
                const overtime = calculateOvertime(dashboard?.hours.weekly || 0, parseFloat(employee.payRate));
                return (
                  <>
                    {overtime.overtimeHours > 0 && (
                      <div className="mt-2 space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Regular (40h):</span>
                          <span className="font-mono">${overtime.regularPay?.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">Overtime ({overtime.overtimeHours.toFixed(1)}h @ 1.5x):</span>
                          <span className="font-mono text-primary">${overtime.overtimePay?.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-sm font-semibold border-t pt-1">
                          <span>Total:</span>
                          <span className="text-primary">${overtime.totalPay?.toFixed(2)}</span>
                        </div>
                      </div>
                    )}
                    {overtime.overtimeHours === 0 && overtime.regularPay !== null && (
                      <p className="text-lg font-semibold text-primary mt-2">
                        ${overtime.regularPay.toFixed(2)}
                      </p>
                    )}
                  </>
                );
              })()}
              <p className="text-xs text-muted-foreground mt-1">
                {dashboard?.periods.week.start && new Date(dashboard.periods.week.start).toLocaleDateString()} - {dashboard?.periods.week.end && new Date(dashboard.periods.week.end).toLocaleDateString()}
              </p>
            </CardContent>
          </Card>

          {/* Pay Period Hours (with Overtime if weekly) */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Pay Period
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold" data-testid="text-payperiod-hours">
                {formatHours(dashboard?.hours.payPeriod || 0)}
              </p>
              {employee?.payRate && (() => {
                const isWeeklyPeriod = dashboard?.periods.payPeriod.type === "weekly";
                
                if (isWeeklyPeriod) {
                  // For weekly pay periods, show overtime breakdown
                  const overtime = calculateOvertime(dashboard?.hours.payPeriod || 0, parseFloat(employee.payRate));
                  return (
                    <>
                      {overtime.overtimeHours > 0 && (
                        <div className="mt-2 space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Regular (40h):</span>
                            <span className="font-mono">${overtime.regularPay?.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Overtime ({overtime.overtimeHours.toFixed(1)}h @ 1.5x):</span>
                            <span className="font-mono text-primary">${overtime.overtimePay?.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-sm font-semibold border-t pt-1">
                            <span>Total:</span>
                            <span className="text-primary" data-testid="text-gross-pay">${overtime.totalPay?.toFixed(2)}</span>
                          </div>
                        </div>
                      )}
                      {overtime.overtimeHours === 0 && overtime.regularPay !== null && (
                        <p className="text-lg font-semibold text-primary mt-2" data-testid="text-gross-pay">
                          ${overtime.regularPay.toFixed(2)}
                        </p>
                      )}
                    </>
                  );
                } else {
                  // For non-weekly periods, show simple gross pay
                  return (
                    <p className="text-lg font-semibold text-primary mt-2" data-testid="text-gross-pay">
                      ${((dashboard?.hours.payPeriod || 0) * parseFloat(employee.payRate)).toFixed(2)}
                    </p>
                  );
                }
              })()}
              <p className="text-xs text-muted-foreground mt-1">
                {dashboard?.periods.payPeriod.start && new Date(dashboard.periods.payPeriod.start).toLocaleDateString()} - {dashboard?.periods.payPeriod.end && new Date(dashboard.periods.payPeriod.end).toLocaleDateString()}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Hours by Job (Pay Period) */}
        {dashboard?.jobTrackingMode !== "none" && dashboard?.hoursByJob && Object.keys(dashboard.hoursByJob).length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Briefcase className="h-5 w-5" />
                Hours by Job (Pay Period)
              </CardTitle>
              <CardDescription>
                Time worked on each job from {dashboard?.periods.payPeriod.start && new Date(dashboard.periods.payPeriod.start).toLocaleDateString()} - {dashboard?.periods.payPeriod.end && new Date(dashboard.periods.payPeriod.end).toLocaleDateString()}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.entries(dashboard.hoursByJob)
                  .sort(([, hoursA], [, hoursB]) => hoursB - hoursA) // Sort by hours descending
                  .map(([jobIdStr, hours]) => {
                    const jobId = Number(jobIdStr);
                    const jobName = jobId === 0 ? "No Job" : getJobName(jobId) || `Job #${jobId}`;
                    
                    return (
                      <Card key={jobId} className="bg-muted/30">
                        <CardContent className="pt-6">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                              <Briefcase className="h-5 w-5 text-primary" />
                            </div>
                            <div className="flex-1">
                              <p className="text-sm font-medium text-muted-foreground mb-1">
                                {jobName}
                              </p>
                              <p className="text-2xl font-bold" data-testid={`hours-job-${jobId}`}>
                                {formatHours(hours)}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Recent Punches - Grouped by Day */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Punches</CardTitle>
            <CardDescription>Your recent clock in/out records grouped by day</CardDescription>
          </CardHeader>
          <CardContent>
            {dashboard?.recentPunches && dashboard.recentPunches.length > 0 ? (
              <div className="space-y-6">
                {(() => {
                  // Group punches by day
                  const punchesByDay = dashboard.recentPunches.reduce((acc, punch) => {
                    const punchDate = new Date(punch.at);
                    const dateKey = punchDate.toLocaleDateString('en-US', { 
                      weekday: 'short', 
                      month: 'short', 
                      day: 'numeric',
                      year: 'numeric'
                    });
                    
                    if (!acc[dateKey]) {
                      acc[dateKey] = [];
                    }
                    acc[dateKey].push(punch);
                    return acc;
                  }, {} as Record<string, typeof dashboard.recentPunches>);

                  return Object.entries(punchesByDay).map(([date, punches], dayIndex) => {
                    // Calculate total hours for this day
                    const sortedPunches = [...punches].sort((a, b) => 
                      new Date(a.at).getTime() - new Date(b.at).getTime()
                    );
                    const dailyTotal = calculateHoursFromPunches(sortedPunches);
                    
                    return (
                    <div key={date} className="space-y-3">
                      {/* Day Header with Total */}
                      <div className="flex items-center gap-3">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <h3 className="font-semibold text-sm text-muted-foreground">
                          {date}
                        </h3>
                        <span className="text-sm font-semibold text-muted-foreground">
                          • Total: {formatHours(dailyTotal)}
                        </span>
                      </div>
                      
                      {/* Punches for this day as horizontal blocks */}
                      <div className="flex flex-wrap gap-2">
                        {punches.map((punch, punchIndex) => {
                          // Check if this punch has a missed punch (consecutive same type)
                          const nextPunch = punches[punchIndex + 1];
                          const hasMissedPunch = nextPunch && punch.type === nextPunch.type;
                          const missedType = hasMissedPunch ? (punch.type === "IN" ? "OUT" : "IN") : null;
                          
                          return (
                            <div key={punch.id} className="flex gap-2">
                              <Badge
                                className={`inline-flex items-center gap-2 px-4 py-2 ${
                                  punch.type === "IN" 
                                    ? "bg-primary/10 text-primary border border-primary/20" 
                                    : "bg-destructive/10 text-destructive border border-destructive/20"
                                } no-default-hover-elevate no-default-active-elevate`}
                                data-testid={`punch-${dayIndex}-${punchIndex}`}
                              >
                                {punch.type === "IN" ? (
                                  <CheckCircle2 className="h-4 w-4" />
                                ) : (
                                  <XCircle className="h-4 w-4" />
                                )}
                                <span className="font-medium text-sm">
                                  {punch.type}
                                </span>
                                <span className="text-sm font-semibold">
                                  {formatPunchTime(new Date(punch.at))}
                                </span>
                                {punch.jobId && getJobName(punch.jobId) && (
                                  <span className="flex items-center gap-1 text-xs opacity-75">
                                    <Briefcase className="h-3 w-3" />
                                    {getJobName(punch.jobId)}
                                  </span>
                                )}
                              </Badge>
                              
                              {hasMissedPunch && (
                                <Badge
                                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-muted text-muted-foreground border border-border no-default-hover-elevate no-default-active-elevate"
                                  data-testid={`missed-punch-${dayIndex}-${punchIndex}`}
                                >
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  <span className="text-xs font-medium">
                                    Missed {missedType}
                                  </span>
                                </Badge>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    );
                  });
                })()}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">
                No punches recorded yet
              </p>
            )}
          </CardContent>
        </Card>

        {/* Timesheet History with Period Navigation */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Timesheet History
            </CardTitle>
            <CardDescription>View your hours for previous weeks or pay periods</CardDescription>
          </CardHeader>
          <CardContent>
            {/* Period Type Toggle and Navigation */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
              <Tabs value={historyPeriodType} onValueChange={(v) => setHistoryPeriodType(v as "week" | "pay-period")}>
                <TabsList>
                  <TabsTrigger value="week" data-testid="tab-week">Week</TabsTrigger>
                  <TabsTrigger value="pay-period" data-testid="tab-pay-period">Pay Period</TabsTrigger>
                </TabsList>
              </Tabs>
              
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => navigatePeriod("prev")}
                  data-testid="button-prev-period"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                
                <div className="px-4 py-2 text-sm font-medium min-w-[200px] text-center" data-testid="text-period-range">
                  {historyData?.period ? (
                    <>
                      {new Date(historyData.period.start).toLocaleDateString()} - {new Date(historyData.period.end).toLocaleDateString()}
                    </>
                  ) : (
                    "Loading..."
                  )}
                </div>
                
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => navigatePeriod("next")}
                  data-testid="button-next-period"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={goToCurrentPeriod}
                  data-testid="button-current-period"
                >
                  Today
                </Button>
              </div>
            </div>
            
            {/* Total Hours for Selected Period */}
            <div className="mb-6 p-4 rounded-lg bg-muted/50">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Total Hours</span>
                <span className="text-2xl font-bold" data-testid="text-history-total-hours">
                  {isLoadingHistory ? "..." : formatHours(historyData?.totalHours || 0)}
                </span>
              </div>
            </div>
            
            {/* Hours by Job for Selected Period (if job tracking enabled) */}
            {historyData?.jobTrackingMode !== "none" && historyData?.hoursByJob && Object.keys(historyData.hoursByJob).length > 0 && (
              <div className="mb-6">
                <h4 className="text-sm font-medium mb-3">Hours by Job</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {Object.entries(historyData.hoursByJob)
                    .sort(([, hoursA], [, hoursB]) => hoursB - hoursA)
                    .map(([jobIdStr, hours]) => {
                      const jobId = Number(jobIdStr);
                      const jobName = jobId === 0 ? "No Job" : getJobName(jobId) || `Job #${jobId}`;
                      return (
                        <div key={jobId} className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                          <span className="text-sm text-muted-foreground truncate">{jobName}</span>
                          <span className="font-semibold" data-testid={`history-hours-job-${jobId}`}>{formatHours(hours)}</span>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
            
            {/* Punches for Selected Period */}
            {isLoadingHistory ? (
              <div className="text-center py-8 text-muted-foreground">Loading...</div>
            ) : historyData?.punches && historyData.punches.length > 0 ? (
              <div className="space-y-4">
                <h4 className="text-sm font-medium">Punch Details</h4>
                {(() => {
                  // Group punches by day
                  const punchesByDay = historyData.punches.reduce((acc, punch) => {
                    const punchDate = new Date(punch.at);
                    const dateKey = punchDate.toLocaleDateString('en-US', { 
                      weekday: 'short', 
                      month: 'short', 
                      day: 'numeric',
                      year: 'numeric'
                    });
                    
                    if (!acc[dateKey]) {
                      acc[dateKey] = [];
                    }
                    acc[dateKey].push(punch);
                    return acc;
                  }, {} as Record<string, typeof historyData.punches>);

                  return Object.entries(punchesByDay).map(([date, punches], dayIndex) => {
                    const sortedPunches = [...punches].sort((a, b) => 
                      new Date(a.at).getTime() - new Date(b.at).getTime()
                    );
                    const dailyTotal = calculateHoursFromPunches(sortedPunches);
                    
                    return (
                      <div key={date} className="space-y-2">
                        <div className="flex items-center gap-3">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          <h5 className="font-medium text-sm text-muted-foreground">
                            {date}
                          </h5>
                          <span className="text-sm font-semibold text-muted-foreground">
                            • {formatHours(dailyTotal)}
                          </span>
                        </div>
                        
                        <div className="flex flex-wrap gap-2 pl-7">
                          {sortedPunches.map((punch, punchIndex) => (
                            <Badge
                              key={punch.id}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 ${
                                punch.type === "IN" 
                                  ? "bg-primary/10 text-primary border border-primary/20" 
                                  : "bg-destructive/10 text-destructive border border-destructive/20"
                              } no-default-hover-elevate no-default-active-elevate`}
                              data-testid={`history-punch-${dayIndex}-${punchIndex}`}
                            >
                              {punch.type === "IN" ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <XCircle className="h-3 w-3" />
                              )}
                              <span className="text-xs font-medium">
                                {punch.type} {formatPunchTime(new Date(punch.at))}
                              </span>
                              {punch.jobId && getJobName(punch.jobId) && (
                                <span className="text-xs opacity-75">
                                  ({getJobName(punch.jobId)})
                                </span>
                              )}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">
                No punches recorded for this period
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={showCertificationDialog} onOpenChange={(open) => {
        setShowCertificationDialog(open);
        if (!open) setCertificationChecked(false);
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5" />
              Weekly Hours Certification
            </DialogTitle>
            <DialogDescription>
              Please review and certify your weekly hours before clocking out.
            </DialogDescription>
          </DialogHeader>

          {isLoadingSummary ? (
            <div className="py-8 text-center text-muted-foreground">Loading weekly summary...</div>
          ) : weeklySummary ? (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground">
                Week of {new Date(weeklySummary.weekStart).toLocaleDateString()} - {new Date(weeklySummary.weekEnd).toLocaleDateString()}
              </div>

              <div className="rounded-lg border">
                {weeklySummary.dailyBreakdown.map((day, i) => (
                  <div
                    key={day.date}
                    className={`flex items-center justify-between gap-4 px-4 py-2 ${
                      i < weeklySummary.dailyBreakdown.length - 1 ? "border-b" : ""
                    }`}
                    data-testid={`cert-day-${day.day.toLowerCase()}`}
                  >
                    <span className="text-sm font-medium">{day.day}</span>
                    <span className="text-sm text-muted-foreground">
                      {new Date(day.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                    <span className="text-sm font-mono font-semibold ml-auto">
                      {formatHours(day.hours)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-muted">
                <span className="font-semibold">Total Weekly Hours</span>
                <span className="text-xl font-bold font-mono" data-testid="text-cert-total">
                  {formatHours(weeklySummary.totalHours)}
                </span>
              </div>

              <div className="flex items-start gap-3 pt-2">
                <Checkbox
                  id="certify-hours"
                  checked={certificationChecked}
                  onCheckedChange={(checked) => setCertificationChecked(checked === true)}
                  data-testid="checkbox-certify"
                />
                <label htmlFor="certify-hours" className="text-sm leading-relaxed cursor-pointer">
                  I certify that the weekly hours shown above are accurate and complete to the best of my knowledge.
                </label>
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setShowCertificationDialog(false);
                    setCertificationChecked(false);
                  }}
                  data-testid="button-cancel-cert"
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1"
                  disabled={!certificationChecked || certifyMutation.isPending}
                  onClick={() => certifyMutation.mutate()}
                  data-testid="button-confirm-cert"
                >
                  {certifyMutation.isPending ? "Certifying..." : "Certify & Clock Out"}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
