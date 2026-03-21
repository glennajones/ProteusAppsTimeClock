import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Building2, MapPin, Settings, Loader2, Activity, Database, Clock, AlertCircle, CheckCircle, FileText, Briefcase, Key, Shield } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { SitesManagement } from "@/components/sites-management";
import { JobsManagement } from "@/components/jobs-management";
import type { Company, SystemSettings } from "@shared/schema";
import { useState } from "react";

// Company settings form schema
const companySettingsSchema = z.object({
  payPeriodType: z.enum(["weekly", "bi-weekly", "semi-monthly", "monthly"]),
  payPeriodStartDate: z.string(),
  weekStartDay: z.coerce.number().int().min(0).max(6),
  jobTrackingMode: z.enum(["none", "select_at_punch", "job_switching"]),
  requireWeeklyCertification: z.boolean(),
});

type CompanySettingsForm = z.infer<typeof companySettingsSchema>;

function CompanySettingsTab() {
  const { toast } = useToast();

  // Fetch company settings
  const { data: company, isLoading } = useQuery<Company>({
    queryKey: ["/api/admin/company/settings"],
  });

  // Form setup
  const form = useForm<CompanySettingsForm>({
    resolver: zodResolver(companySettingsSchema),
    values: company ? {
      payPeriodType: company.payPeriodType,
      payPeriodStartDate: company.payPeriodStartDate ? new Date(company.payPeriodStartDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      weekStartDay: company.weekStartDay,
      jobTrackingMode: company.jobTrackingMode,
      requireWeeklyCertification: company.requireWeeklyCertification,
    } : undefined,
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async (data: CompanySettingsForm) => {
      return await apiRequest("PUT", "/api/admin/company/settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/company/settings"] });
      toast({
        title: "Settings Updated",
        description: "Company settings have been updated successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: CompanySettingsForm) => {
    updateMutation.mutate(data);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Company Settings</CardTitle>
          <CardDescription>Configure pay period and general company settings</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Company Settings</CardTitle>
        <CardDescription>Configure pay period and general company settings</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Pay Period Type */}
            <FormField
              control={form.control}
              name="payPeriodType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Pay Period Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-pay-period-type">
                        <SelectValue placeholder="Select pay period type" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="bi-weekly">Bi-Weekly</SelectItem>
                      <SelectItem value="semi-monthly">Semi-Monthly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    How often your company pays employees
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Pay Period Start Date */}
            <FormField
              control={form.control}
              name="payPeriodStartDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Pay Period Start Date</FormLabel>
                  <FormControl>
                    <Input
                      type="date"
                      {...field}
                      data-testid="input-pay-period-start-date"
                    />
                  </FormControl>
                  <FormDescription>
                    Anchor date for calculating pay periods (e.g., first day of a bi-weekly cycle)
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Week Start Day */}
            <FormField
              control={form.control}
              name="weekStartDay"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Week Start Day</FormLabel>
                  <Select onValueChange={(value) => field.onChange(Number(value))} value={field.value?.toString()}>
                    <FormControl>
                      <SelectTrigger data-testid="select-week-start-day">
                        <SelectValue placeholder="Select week start day" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="0">Sunday</SelectItem>
                      <SelectItem value="1">Monday</SelectItem>
                      <SelectItem value="2">Tuesday</SelectItem>
                      <SelectItem value="3">Wednesday</SelectItem>
                      <SelectItem value="4">Thursday</SelectItem>
                      <SelectItem value="5">Friday</SelectItem>
                      <SelectItem value="6">Saturday</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    First day of the work week for weekly calculations
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Job Tracking Mode */}
            <FormField
              control={form.control}
              name="jobTrackingMode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Job Tracking Mode</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-job-tracking-mode">
                        <SelectValue placeholder="Select job tracking mode" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">No Job Tracking</SelectItem>
                      <SelectItem value="select_at_punch">Select Job at Punch (Option A)</SelectItem>
                      <SelectItem value="job_switching">Job Switching (Option B)</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    <strong>None:</strong> No job tracking.<br/>
                    <strong>Option A:</strong> Employees select a job when clocking in/out.<br/>
                    <strong>Option B:</strong> Employees can switch jobs without clocking out.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Weekly Certification Requirement */}
            <FormField
              control={form.control}
              name="requireWeeklyCertification"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel>Require Weekly Certification</FormLabel>
                    <FormDescription>
                      Employees must certify their weekly hours on Fridays before clocking out
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="switch-require-weekly-certification"
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={updateMutation.isPending}
              data-testid="button-save-company-settings"
            >
              {updateMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

// System settings form schema
const systemSettingsSchema = z.object({
  maintenanceMode: z.boolean(),
  maintenanceModeMessage: z.string().optional(),
  alertPunchFailures: z.boolean(),
  alertGeofenceViolations: z.boolean(),
  alertEmail: z.string().email().optional().or(z.literal("")),
});

type SystemSettingsForm = z.infer<typeof systemSettingsSchema>;

function SystemSettingsTab() {
  const { toast } = useToast();

  // Fetch system settings
  const { data: settingsData, isLoading: settingsLoading } = useQuery<{ settings: SystemSettings }>({
    queryKey: ["/api/admin/system-settings"],
  });

  // Fetch system health
  const { data: healthData, isLoading: healthLoading } = useQuery<{ 
    health: { 
      status: string; 
      version: string; 
      database: { connected: boolean; status: string };
      uptime: { seconds: number; display: string };
      activity: { totalEmployees: number; punchesLast24h: number };
    } 
  }>({
    queryKey: ["/api/admin/system-health"],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Fetch activity logs
  const { data: logsData } = useQuery<{ 
    logs: Array<{
      id: number;
      action: string;
      employeeName: string;
      details: string | null;
      createdAt: string;
      entityType: string | null;
    }>
  }>({
    queryKey: ["/api/admin/activity-logs"],
  });

  const settings = settingsData?.settings;
  const health = healthData?.health;
  const logs = logsData?.logs || [];

  // Form setup
  const form = useForm<SystemSettingsForm>({
    resolver: zodResolver(systemSettingsSchema),
    values: settings ? {
      maintenanceMode: settings.maintenanceMode,
      maintenanceModeMessage: settings.maintenanceModeMessage || "",
      alertPunchFailures: settings.alertPunchFailures,
      alertGeofenceViolations: settings.alertGeofenceViolations,
      alertEmail: settings.alertEmail || "",
    } : undefined,
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async (data: SystemSettingsForm) => {
      return await apiRequest("PUT", "/api/admin/system-settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/system-settings"] });
      toast({
        title: "Settings Updated",
        description: "System settings have been updated successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: SystemSettingsForm) => {
    updateMutation.mutate(data);
  };

  if (settingsLoading || healthLoading) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>System Health</CardTitle>
            <CardDescription>Monitor system status and performance</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* System Health Dashboard */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            System Health
          </CardTitle>
          <CardDescription>Monitor system status and performance</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Status */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                {health?.status === "healthy" ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-yellow-600" />
                )}
                <p className="text-sm font-medium">System Status</p>
              </div>
              <Badge 
                variant={health?.status === "healthy" ? "default" : "destructive"}
                data-testid="badge-system-status"
              >
                {health?.status || "Unknown"}
              </Badge>
              <p className="text-xs text-muted-foreground">Version {health?.version || "N/A"}</p>
            </div>

            {/* Database */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4" />
                <p className="text-sm font-medium">Database</p>
              </div>
              <Badge 
                variant={health?.database?.connected ? "default" : "destructive"}
                data-testid="badge-database-status"
              >
                {health?.database?.status || "Unknown"}
              </Badge>
              <p className="text-xs text-muted-foreground">
                {health?.database?.connected ? "Connected" : "Disconnected"}
              </p>
            </div>

            {/* Uptime */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                <p className="text-sm font-medium">Uptime</p>
              </div>
              <p className="text-lg font-semibold" data-testid="text-uptime">
                {health?.uptime?.display || "N/A"}
              </p>
              <p className="text-xs text-muted-foreground">
                {health?.uptime?.seconds ? `${health.uptime.seconds}s` : ""}
              </p>
            </div>

            {/* Activity */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4" />
                <p className="text-sm font-medium">Activity (24h)</p>
              </div>
              <p className="text-lg font-semibold" data-testid="text-punches-24h">
                {health?.activity?.punchesLast24h || 0} punches
              </p>
              <p className="text-xs text-muted-foreground">
                {health?.activity?.totalEmployees || 0} employees
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* System Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Operational Settings</CardTitle>
          <CardDescription>Configure maintenance mode and system alerts</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Maintenance Mode */}
              <FormField
                control={form.control}
                name="maintenanceMode"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Maintenance Mode</FormLabel>
                      <FormDescription>
                        Temporarily disable kiosk access for system maintenance. Admin access remains enabled.
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-maintenance-mode"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              {/* Maintenance Mode Message */}
              <FormField
                control={form.control}
                name="maintenanceModeMessage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Maintenance Message</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="System is currently under maintenance..."
                        data-testid="input-maintenance-message"
                      />
                    </FormControl>
                    <FormDescription>
                      Message shown to users when maintenance mode is enabled
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Alert: Punch Failures */}
              <FormField
                control={form.control}
                name="alertPunchFailures"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Alert on Punch Failures</FormLabel>
                      <FormDescription>
                        Receive notifications when punch attempts fail
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-alert-punch-failures"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              {/* Alert: Geofence Violations */}
              <FormField
                control={form.control}
                name="alertGeofenceViolations"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Alert on Geofence Violations</FormLabel>
                      <FormDescription>
                        Receive notifications when employees attempt to punch outside geofence boundaries
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-alert-geofence-violations"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              {/* Alert Email */}
              <FormField
                control={form.control}
                name="alertEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Alert Email</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="email"
                        placeholder="admin@company.com"
                        data-testid="input-alert-email"
                      />
                    </FormControl>
                    <FormDescription>
                      Email address to receive system alerts (when alerts are enabled)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={updateMutation.isPending}
                data-testid="button-save-system-settings"
              >
                {updateMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Settings
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Activity Logs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Recent Activity
          </CardTitle>
          <CardDescription>Audit trail of admin configuration changes (last 50)</CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No activity logs yet
            </div>
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between p-3 rounded-lg border hover-elevate"
                  data-testid={`activity-log-${log.id}`}
                >
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" data-testid={`badge-action-${log.id}`}>
                        {log.action}
                      </Badge>
                      {log.entityType && (
                        <span className="text-xs text-muted-foreground">
                          {log.entityType}
                        </span>
                      )}
                    </div>
                    <p className="text-sm" data-testid={`text-employee-${log.id}`}>
                      <span className="font-medium">{log.employeeName}</span>
                      {log.details && (
                        <span className="text-muted-foreground"> • {log.details}</span>
                      )}
                    </p>
                  </div>
                  <div className="text-xs text-muted-foreground whitespace-nowrap ml-4" data-testid={`text-date-${log.id}`}>
                    {new Date(log.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function LicensingTab() {
  const { toast } = useToast();
  const [licenseKey, setLicenseKey] = useState("");

  const { data: features, isLoading } = useQuery<{ features: Array<{ id: number; featureName: string; licenseKey: string; activatedAt: string }> }>({
    queryKey: ["/api/admin/features"],
  });

  const activateMutation = useMutation({
    mutationFn: async (key: string) => {
      return await apiRequest("POST", "/api/admin/features/activate", { licenseKey: key });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/features"] });
      setLicenseKey("");
      toast({
        title: "License Activated",
        description: `Successfully activated: ${data.featureName}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Activation Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleActivate = (e: React.FormEvent) => {
    e.preventDefault();
    if (licenseKey.trim()) {
      activateMutation.mutate(licenseKey.trim());
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            <CardTitle>Premium Features</CardTitle>
          </div>
          <CardDescription>
            Activate premium features by entering your license key
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleActivate} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="licenseKey" className="text-sm font-medium">
                License Key
              </label>
              <div className="flex gap-2">
                <Input
                  id="licenseKey"
                  type="text"
                  value={licenseKey}
                  onChange={(e) => setLicenseKey(e.target.value)}
                  placeholder="Enter your license key"
                  disabled={activateMutation.isPending}
                  data-testid="input-license-key"
                />
                <Button
                  type="submit"
                  disabled={!licenseKey.trim() || activateMutation.isPending}
                  data-testid="button-activate-license"
                >
                  {activateMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Activate
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                Enter the license key provided by your vendor to unlock premium features
              </p>
            </div>
          </form>

          <div className="space-y-4">
            <h3 className="text-sm font-medium">Active Features</h3>
            {isLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : !features || features.features.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground border rounded-lg" data-testid="no-features">
                <Key className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No premium features activated</p>
                <p className="text-sm">Enter a license key above to unlock premium capabilities</p>
              </div>
            ) : (
              <div className="space-y-2">
                {features.features.map((feature) => (
                  <div
                    key={feature.id}
                    className="flex items-center justify-between p-4 border rounded-lg"
                    data-testid={`feature-${feature.id}`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                        <span className="font-medium" data-testid={`text-feature-name-${feature.id}`}>
                          {feature.featureName}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1" data-testid={`text-activated-${feature.id}`}>
                        Activated on {new Date(feature.activatedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant="outline" data-testid={`badge-active-${feature.id}`}>
                      Active
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Available Premium Features</CardTitle>
          <CardDescription>
            Enhance your TimeClock Kit with these premium capabilities
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="border rounded-lg p-4">
              <h3 className="font-medium">API Integration</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Connect external HR and payroll systems via secure REST API endpoints with webhook support
              </p>
              <ul className="text-sm text-muted-foreground mt-2 space-y-1">
                <li>• Generate API keys for external system access</li>
                <li>• Configure webhooks for real-time event notifications</li>
                <li>• Comprehensive API documentation and testing tools</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminSettings() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight" data-testid="text-page-title">
          Settings
        </h1>
        <p className="text-muted-foreground">
          Configure company, site, and system settings
        </p>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="company" className="space-y-6">
        <TabsList>
          <TabsTrigger value="company" data-testid="tab-company">
            <Building2 className="h-4 w-4 mr-2" />
            Company Settings
          </TabsTrigger>
          <TabsTrigger value="sites" data-testid="tab-sites">
            <MapPin className="h-4 w-4 mr-2" />
            Sites Management
          </TabsTrigger>
          <TabsTrigger value="jobs" data-testid="tab-jobs">
            <Briefcase className="h-4 w-4 mr-2" />
            Jobs
          </TabsTrigger>
          <TabsTrigger value="licensing" data-testid="tab-licensing">
            <Shield className="h-4 w-4 mr-2" />
            Licensing
          </TabsTrigger>
          <TabsTrigger value="system" data-testid="tab-system">
            <Settings className="h-4 w-4 mr-2" />
            System Settings
          </TabsTrigger>
        </TabsList>

        {/* Company Settings Tab */}
        <TabsContent value="company">
          <CompanySettingsTab />
        </TabsContent>

        {/* Sites Management Tab */}
        <TabsContent value="sites">
          <SitesManagement />
        </TabsContent>

        {/* Jobs Tab */}
        <TabsContent value="jobs">
          <JobsManagement />
        </TabsContent>

        {/* Licensing Tab */}
        <TabsContent value="licensing">
          <LicensingTab />
        </TabsContent>

        {/* System Settings Tab */}
        <TabsContent value="system">
          <SystemSettingsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
