import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Edit2, Trash2, Briefcase, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import type { Job } from "@shared/schema";

const jobFormSchema = z.object({
  name: z.string().min(1, "Job name is required"),
  code: z.string().max(16).optional(),
  active: z.boolean().default(true),
  defaultPayRate: z.string().optional(),
});

type JobFormValues = z.infer<typeof jobFormSchema>;

export function JobsManagement() {
  const { toast } = useToast();
  const { admin } = useAdminAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [deletingJob, setDeletingJob] = useState<Job | null>(null);

  const { data, isLoading } = useQuery<{ jobs: Job[] }>({
    queryKey: ["/api/admin/jobs"],
  });

  const jobs = data?.jobs || [];

  const createMutation = useMutation({
    mutationFn: async (data: JobFormValues) => {
      return await apiRequest("POST", "/api/admin/jobs", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/jobs"] });
      setIsCreateOpen(false);
      toast({
        title: "Job Created",
        description: "The job has been created successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Creation Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: JobFormValues }) => {
      return await apiRequest("PUT", `/api/admin/jobs/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/jobs"] });
      setEditingJob(null);
      toast({
        title: "Job Updated",
        description: "The job has been updated successfully.",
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

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/admin/jobs/${id}`, undefined);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/jobs"] });
      setDeletingJob(null);
      toast({
        title: "Job Deleted",
        description: "The job has been deleted successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Deletion Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Briefcase className="h-5 w-5" />
                Jobs Management
              </CardTitle>
              <CardDescription>
                Create and manage job codes for time tracking
              </CardDescription>
            </div>
            <Button onClick={() => setIsCreateOpen(true)} data-testid="button-create-job">
              <Plus className="h-4 w-4 mr-2" />
              Add Job
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : jobs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No jobs created yet. Click "Add Job" to create your first job code.
            </div>
          ) : (
            <div className="space-y-2">
              {jobs.map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover-elevate"
                  data-testid={`job-item-${job.id}`}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium" data-testid={`text-job-name-${job.id}`}>
                        {job.name}
                      </h3>
                      {job.code && (
                        <Badge variant="outline" data-testid={`badge-job-code-${job.id}`}>
                          {job.code}
                        </Badge>
                      )}
                      {!job.active && (
                        <Badge variant="destructive" data-testid={`badge-inactive-${job.id}`}>
                          Inactive
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setEditingJob(job)}
                      data-testid={`button-edit-job-${job.id}`}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeletingJob(job)}
                      data-testid={`button-delete-job-${job.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <JobFormDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSubmit={(data) => createMutation.mutate(data)}
        isPending={createMutation.isPending}
        title="Create Job"
        description="Add a new job code for time tracking"
        showPayRate={!!(admin && (admin.role === "admin" || admin.role === "payroll_admin"))}
      />

      {editingJob && (
        <JobFormDialog
          open={!!editingJob}
          onOpenChange={(open) => !open && setEditingJob(null)}
          onSubmit={(data) => updateMutation.mutate({ id: editingJob.id, data })}
          isPending={updateMutation.isPending}
          title="Edit Job"
          description="Update job information"
          defaultValues={editingJob}
          showPayRate={!!(admin && (admin.role === "admin" || admin.role === "payroll_admin"))}
        />
      )}

      <AlertDialog open={!!deletingJob} onOpenChange={(open) => !open && setDeletingJob(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Job</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingJob?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingJob && deleteMutation.mutate(deletingJob.id)}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function JobFormDialog({
  open,
  onOpenChange,
  onSubmit,
  isPending,
  title,
  description,
  defaultValues,
  showPayRate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: JobFormValues) => void;
  isPending: boolean;
  title: string;
  description: string;
  defaultValues?: Partial<JobFormValues>;
  showPayRate?: boolean;
}) {
  const form = useForm<JobFormValues>({
    resolver: zodResolver(jobFormSchema),
    defaultValues: {
      name: defaultValues?.name || "",
      code: defaultValues?.code || "",
      active: defaultValues?.active !== undefined ? defaultValues.active : true,
      defaultPayRate: defaultValues?.defaultPayRate || "",
    },
  });

  const handleSubmit = (data: JobFormValues) => {
    onSubmit(data);
    form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="dialog-job-form">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Job Name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g., Cashier, Stock Room, Delivery"
                      data-testid="input-job-name"
                    />
                  </FormControl>
                  <FormDescription>
                    The name of the job or activity
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Job Code (Optional)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g., CASH, STOCK, DEL"
                      maxLength={16}
                      data-testid="input-job-code"
                    />
                  </FormControl>
                  <FormDescription>
                    Short code for quick identification (max 16 characters)
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {showPayRate && (
              <FormField
                control={form.control}
                name="defaultPayRate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Default Pay Rate</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="18.00"
                        data-testid="input-default-pay-rate"
                      />
                    </FormControl>
                    <FormDescription>
                      Default hourly rate for employees assigned to this job
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="active"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Active</FormLabel>
                    <FormDescription>
                      Inactive jobs will not appear in job selection
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="switch-job-active"
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} data-testid="button-submit">
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {defaultValues ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
