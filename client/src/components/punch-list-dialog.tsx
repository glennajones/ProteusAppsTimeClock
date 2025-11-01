import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Edit2, Clock, Calendar, MapPin, Briefcase } from "lucide-react";
import { format } from "date-fns";
import { EditPunchDialog } from "./edit-punch-dialog";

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

interface PunchListDialogProps {
  employeeId: number | null;
  employeeName: string;
  startDate: string;
  endDate: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PunchListDialog({
  employeeId,
  employeeName,
  startDate,
  endDate,
  open,
  onOpenChange,
}: PunchListDialogProps) {
  const [selectedPunch, setSelectedPunch] = useState<Punch | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  // Fetch punches for this employee in the date range
  const { data: punchesData, isLoading } = useQuery<{ punches: Punch[] }>({
    queryKey: ["/api/admin/punches", employeeId, startDate, endDate],
    queryFn: async () => {
      const params = new URLSearchParams({
        startDate,
        endDate,
      });
      if (employeeId) {
        params.append("employeeId", String(employeeId));
      }
      const response = await fetch(`/api/admin/punches?${params}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch punches");
      return response.json();
    },
    enabled: open && !!employeeId,
  });

  // Fetch jobs for display
  const { data: jobsResponse } = useQuery<{ jobs: Job[] }>({
    queryKey: ["/api/admin/jobs"],
    enabled: open,
  });

  const punches = punchesData?.punches || [];
  const jobs = jobsResponse?.jobs || [];

  const getJobName = (jobId: number | null) => {
    if (!jobId) return null;
    const job = jobs.find((j) => j.id === jobId);
    return job ? job.name : null;
  };

  const handleEditPunch = (punch: Punch) => {
    setSelectedPunch(punch);
    setEditDialogOpen(true);
  };

  const handleEditDialogClose = (wasOpen: boolean) => {
    setEditDialogOpen(wasOpen);
    if (!wasOpen) {
      setSelectedPunch(null);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle data-testid="text-punch-list-title">
              Punch Records - {employeeName}
            </DialogTitle>
            <DialogDescription>
              Showing punches from {format(new Date(startDate), "MMM d, yyyy")} to{" "}
              {format(new Date(endDate), "MMM d, yyyy")}
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="h-[500px] pr-4">
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </div>
            ) : punches.length === 0 ? (
              <div className="text-center py-12 space-y-3">
                <div className="flex justify-center">
                  <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
                    <Clock className="h-8 w-8 text-muted-foreground" />
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-lg">No Punches Found</p>
                  <p className="text-muted-foreground max-w-md mx-auto">
                    No punch records found for this employee in the selected date range.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {punches.map((punch) => {
                  const punchDate = new Date(punch.at);
                  const jobName = getJobName(punch.jobId);

                  return (
                    <div
                      key={punch.id}
                      className="border rounded-lg p-4 hover-elevate active-elevate-2 cursor-pointer transition-colors"
                      onClick={() => handleEditPunch(punch)}
                      data-testid={`punch-item-${punch.id}`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant={punch.type === "IN" ? "default" : "secondary"}
                              data-testid={`badge-type-${punch.id}`}
                            >
                              {punch.type}
                            </Badge>
                            {jobName && (
                              <Badge variant="outline" className="gap-1">
                                <Briefcase className="h-3 w-3" />
                                {jobName}
                              </Badge>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Calendar className="h-4 w-4" />
                              <span>{format(punchDate, "MMM d, yyyy")}</span>
                            </div>
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Clock className="h-4 w-4" />
                              <span className="font-mono">
                                {format(punchDate, "h:mm:ss a")}
                              </span>
                            </div>
                          </div>

                          {(punch.lat || punch.lng) && (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <MapPin className="h-4 w-4" />
                              <span className="font-mono text-xs">
                                {punch.lat}, {punch.lng}
                              </span>
                            </div>
                          )}
                        </div>

                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditPunch(punch);
                          }}
                          data-testid={`button-edit-${punch.id}`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <EditPunchDialog
        punch={selectedPunch}
        open={editDialogOpen}
        onOpenChange={handleEditDialogClose}
      />
    </>
  );
}
