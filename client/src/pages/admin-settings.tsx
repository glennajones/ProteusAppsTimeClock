import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Building2, MapPin, Settings, Loader2 } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { SitesManagement } from "@/components/sites-management";
import type { Company } from "@shared/schema";

// Company settings form schema
const companySettingsSchema = z.object({
  payPeriodType: z.enum(["weekly", "bi-weekly", "semi-monthly", "monthly"]),
  payPeriodStartDate: z.string(),
  weekStartDay: z.coerce.number().int().min(0).max(6),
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

        {/* System Settings Tab */}
        <TabsContent value="system">
          <Card>
            <CardHeader>
              <CardTitle>System Settings</CardTitle>
              <CardDescription>
                Configure authentication method and system-wide settings
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12 space-y-3">
                <p className="text-muted-foreground">System settings coming soon...</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
