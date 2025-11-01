import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Loader2 } from "lucide-react";
import { format } from "date-fns";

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

interface Job {
  id: number;
  name: string;
  code: string | null;
  active: boolean;
}

interface EditPunchDialogProps {
  punch: Punch | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const editPunchSchema = z.object({
  type: z.enum(["IN", "OUT"]),
  datetime: z.string().min(1, "Date and time are required"),
  jobId: z.string().optional(),
  reason: z.string().max(500).optional(),
});

type EditPunchForm = z.infer<typeof editPunchSchema>;

export function EditPunchDialog({ punch, open, onOpenChange }: EditPunchDialogProps) {
  const { toast } = useToast();
  
  // Fetch jobs for dropdown
  const { data: jobsResponse } = useQuery<{ jobs: Job[] }>({
    queryKey: ["/api/admin/jobs"],
    enabled: open,
  });

  const jobs = jobsResponse?.jobs || [];

  const form = useForm<EditPunchForm>({
    resolver: zodResolver(editPunchSchema),
    defaultValues: {
      type: punch?.type || "IN",
      datetime: "",
      jobId: punch?.jobId ? String(punch.jobId) : "none",
      reason: "",
    },
  });

  // Update form when punch changes
  useEffect(() => {
    if (punch) {
      // Convert UTC timestamp to local datetime-local format
      const date = new Date(punch.at);
      const localDatetime = format(date, "yyyy-MM-dd'T'HH:mm");
      
      form.reset({
        type: punch.type,
        datetime: localDatetime,
        jobId: punch.jobId ? String(punch.jobId) : "none",
        reason: "",
      });
    }
  }, [punch, form]);

  const updatePunchMutation = useMutation({
    mutationFn: async (data: EditPunchForm) => {
      if (!punch) return;
      
      const updateData: any = {
        type: data.type,
        at: new Date(data.datetime).toISOString(),
      };
      
      // Handle jobId
      if (data.jobId && data.jobId !== "none" && data.jobId !== "") {
        updateData.jobId = parseInt(data.jobId);
      } else {
        updateData.jobId = null;
      }
      
      // Include reason if provided
      if (data.reason && data.reason.trim()) {
        updateData.reason = data.reason.trim();
      }

      return await apiRequest("PUT", `/api/admin/punches/${punch.id}`, updateData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/punches"] });
      toast({
        title: "Punch Updated",
        description: "The punch record has been updated successfully.",
      });
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: error.message || "Failed to update punch record.",
      });
    },
  });

  const handleSubmit = (data: EditPunchForm) => {
    updatePunchMutation.mutate(data);
  };

  if (!punch) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="dialog-edit-punch">
        <DialogHeader>
          <DialogTitle>Edit Punch Record</DialogTitle>
          <DialogDescription>
            Make corrections to this punch record. Changes will be logged in the activity log.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Punch Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-punch-type">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="IN">Clock In</SelectItem>
                      <SelectItem value="OUT">Clock Out</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="datetime"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date & Time</FormLabel>
                  <FormControl>
                    <Input
                      type="datetime-local"
                      {...field}
                      data-testid="input-datetime"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="jobId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Job (Optional)</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-job">
                        <SelectValue placeholder="No job assigned" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">No job assigned</SelectItem>
                      {jobs.filter(j => j.active).map((job) => (
                        <SelectItem key={job.id} value={String(job.id)}>
                          {job.code ? `${job.name} (${job.code})` : job.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason for Change (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="e.g., Employee forgot to clock out"
                      className="resize-none"
                      rows={3}
                      {...field}
                      data-testid="textarea-reason"
                    />
                  </FormControl>
                  <FormMessage />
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
              <Button
                type="submit"
                disabled={updatePunchMutation.isPending}
                data-testid="button-save"
              >
                {updatePunchMutation.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
