import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ArrowDown, ArrowUp, Clock, Briefcase, Edit, AlertTriangle } from "lucide-react";
import { format, subDays } from "date-fns";
import { EditPunchDialog } from "@/components/edit-punch-dialog";
import { useLocation } from "wouter";

interface Punch {
  id: number;
  employeeId: number;
  siteId: number;
  type: "IN" | "OUT";
  at: string;
  lat: string | null;
  lng: string | null;
  deviceId: string | null;
  jobId: number | null;
}

interface Employee {
  id: number;
  displayName: string;
  email: string;
}

interface Job {
  id: number;
  name: string;
  code: string | null;
  active: boolean;
}

// Helper to initialize state from URL params
function getInitialFilters() {
  const params = new URLSearchParams(window.location.search);
  return {
    employeeId: params.get('employeeId') || "all",
    startDate: params.get('startDate') || format(subDays(new Date(), 30), "yyyy-MM-dd"),
    endDate: params.get('endDate') || format(new Date(), "yyyy-MM-dd"),
  };
}

export default function AdminPunches() {
  const { admin } = useAdminAuth();
  const [location] = useLocation();
  
  // Initialize state from URL params
  const initialFilters = getInitialFilters();
  const [filterEmployeeId, setFilterEmployeeId] = useState<string>(initialFilters.employeeId);
  const [startDate, setStartDate] = useState<string>(initialFilters.startDate);
  const [endDate, setEndDate] = useState<string>(initialFilters.endDate);
  const [selectedPunch, setSelectedPunch] = useState<Punch | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  // Update filters when URL changes (e.g., when navigating from Reports)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const employeeId = params.get('employeeId');
    const urlStartDate = params.get('startDate');
    const urlEndDate = params.get('endDate');
    
    if (employeeId) {
      setFilterEmployeeId(employeeId);
    }
    if (urlStartDate) {
      setStartDate(urlStartDate);
    }
    if (urlEndDate) {
      setEndDate(urlEndDate);
    }
  }, [location]);

  const handlePunchClick = (punch: Punch) => {
    setSelectedPunch(punch);
    setIsEditDialogOpen(true);
  };

  // Fetch employees for filter
  const { data: employeesData } = useQuery<{ employees: Employee[] }>({
    queryKey: ["/api/admin/employees"],
    enabled: !!admin,
  });

  const employees = employeesData?.employees || [];

  // Fetch jobs for display
  const { data: jobsResponse } = useQuery<{ jobs: Job[] }>({
    queryKey: ["/api/admin/jobs"],
    enabled: !!admin,
  });

  const jobs = jobsResponse?.jobs || [];

  // Fetch punches with filter
  const { data: punchesData, isLoading } = useQuery({
    queryKey: ["/api/admin/punches", filterEmployeeId, startDate, endDate],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filterEmployeeId !== "all") {
        params.append("employeeId", filterEmployeeId);
      }
      if (startDate) {
        params.append("startDate", startDate);
      }
      if (endDate) {
        params.append("endDate", endDate);
      }
      params.append("limit", "100");
      
      const response = await fetch(`/api/admin/punches?${params}`, {
        credentials: "include",
      });
      
      if (!response.ok) {
        throw new Error("Failed to fetch punches");
      }
      
      return response.json();
    },
    enabled: !!admin,
  });

  const punches = punchesData?.punches || [];

  const getEmployeeName = (employeeId: number) => {
    const employee = employees.find((e: Employee) => e.id === employeeId);
    return employee?.displayName || `Employee #${employeeId}`;
  };

  const getJobName = (jobId: number | null) => {
    if (!jobId) return null;
    const job = jobs.find((j: Job) => j.id === jobId);
    if (!job) return `Job #${jobId}`;
    return job.code ? `${job.name} (${job.code})` : job.name;
  };

  // Detect if a punch is missing the opposite type before it
  const hasMissedPunch = (currentPunch: Punch, index: number): { missed: boolean; missedType: "IN" | "OUT" | null } => {
    if (index === 0) return { missed: false, missedType: null };
    
    // Find the previous punch for the same employee
    let prevPunchIndex = index - 1;
    while (prevPunchIndex >= 0) {
      const prevPunch = punches[prevPunchIndex];
      if (prevPunch.employeeId === currentPunch.employeeId) {
        // Found previous punch for this employee
        if (prevPunch.type === currentPunch.type) {
          // Same type means a punch was missed
          const missedType = currentPunch.type === "IN" ? "OUT" : "IN";
          return { missed: true, missedType };
        }
        // Different type means sequence is correct
        return { missed: false, missedType: null };
      }
      prevPunchIndex--;
    }
    
    // No previous punch for this employee
    return { missed: false, missedType: null };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight" data-testid="text-page-title">
          Punch History
        </h1>
        <p className="text-muted-foreground">
          View and filter employee clock in/out records
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filters</CardTitle>
          <CardDescription>Filter punch records by employee and date range</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="start-date-filter">Start Date</Label>
              <Input
                id="start-date-filter"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                data-testid="input-start-date-filter"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="end-date-filter">End Date</Label>
              <Input
                id="end-date-filter"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                data-testid="input-end-date-filter"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="employee-filter">Employee</Label>
              <Select value={filterEmployeeId} onValueChange={setFilterEmployeeId}>
                <SelectTrigger id="employee-filter" data-testid="select-employee-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Employees</SelectItem>
                  {employees.map((emp: Employee) => (
                    <SelectItem key={emp.id} value={String(emp.id)}>
                      {emp.displayName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Punches Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Punches</CardTitle>
          <CardDescription>
            Showing {punches.length} punch record{punches.length !== 1 ? "s" : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground" data-testid="loading-punches">
              Loading punch records...
            </div>
          ) : punches.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground" data-testid="no-punches">
              No punch records found. Employees will create records when they clock in/out.
            </div>
          ) : (
            <div className="border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Job</TableHead>
                    <TableHead>Date & Time</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Device</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {punches.map((punch: Punch, index: number) => {
                    const missedPunchInfo = hasMissedPunch(punch, index);
                    
                    return (
                      <TableRow 
                        key={punch.id} 
                        data-testid={`row-punch-${punch.id}`}
                        className="cursor-pointer hover-elevate active-elevate-2"
                        onClick={() => handlePunchClick(punch)}
                      >
                        <TableCell className="font-medium" data-testid={`text-employee-${punch.id}`}>
                          <div className="flex items-center gap-2">
                            <Edit className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            {getEmployeeName(punch.employeeId)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {punch.type === "IN" ? (
                              <Badge className="bg-primary/10 text-primary border border-primary/20 no-default-hover-elevate no-default-active-elevate" data-testid={`badge-type-${punch.id}`}>
                                <ArrowDown className="h-3 w-3 mr-1" />
                                Clock In
                              </Badge>
                            ) : (
                              <Badge className="bg-destructive/10 text-destructive border border-destructive/20 no-default-hover-elevate no-default-active-elevate" data-testid={`badge-type-${punch.id}`}>
                                <ArrowUp className="h-3 w-3 mr-1" />
                                Clock Out
                              </Badge>
                            )}
                            {missedPunchInfo.missed && (
                              <Badge 
                                variant="outline" 
                                className="bg-muted text-muted-foreground border-muted-foreground/20 no-default-hover-elevate no-default-active-elevate"
                                data-testid={`badge-missed-${punch.id}`}
                              >
                                <AlertTriangle className="h-3 w-3 mr-1" />
                                Missed {missedPunchInfo.missedType}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell data-testid={`text-job-${punch.id}`}>
                          {getJobName(punch.jobId) ? (
                            <div className="flex items-center gap-2 text-sm">
                              <Briefcase className="h-3 w-3 text-muted-foreground" />
                              <span>{getJobName(punch.jobId)}</span>
                            </div>
                          ) : (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell data-testid={`text-time-${punch.id}`}>
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <span className="font-mono text-sm">
                              {format(new Date(punch.at), "MMM d, yyyy h:mm a")}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground" data-testid={`text-location-${punch.id}`}>
                          {punch.lat && punch.lng
                            ? `${parseFloat(punch.lat).toFixed(4)}, ${parseFloat(punch.lng).toFixed(4)}`
                            : "No location"}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground font-mono" data-testid={`text-device-${punch.id}`}>
                          {punch.deviceId || "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Punch Dialog */}
      <EditPunchDialog
        punch={selectedPunch}
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
      />
    </div>
  );
}
