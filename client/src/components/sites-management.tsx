import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Edit2, Trash2, MapPin, Loader2, Globe } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Site } from "@shared/schema";

// Common timezones list
const TIMEZONES = [
  "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
  "America/Phoenix", "America/Anchorage", "Pacific/Honolulu",
  "Europe/London", "Europe/Paris", "Europe/Berlin", "Europe/Rome",
  "Asia/Tokyo", "Asia/Shanghai", "Asia/Hong_Kong", "Asia/Singapore",
  "Asia/Dubai", "Australia/Sydney", "Pacific/Auckland",
].sort();

// Site form schema
const siteFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  tz: z.string().min(1, "Timezone is required"),
  address: z.string().optional(),
  geofenceType: z.enum(["none", "radius", "polygon"]),
  geofenceCenter: z.string().optional(),
  geofenceRadiusM: z.string().optional(),
  geofencePolygon: z.string().optional(),
  active: z.boolean().default(true),
});

type SiteFormValues = z.infer<typeof siteFormSchema>;

export function SitesManagement() {
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingSite, setEditingSite] = useState<Site | null>(null);
  const [deletingSite, setDeletingSite] = useState<Site | null>(null);

  // Fetch sites
  const { data, isLoading } = useQuery<{ sites: Site[] }>({
    queryKey: ["/api/admin/sites"],
  });

  const sites = data?.sites || [];

  // Create site mutation
  const createMutation = useMutation({
    mutationFn: async (data: SiteFormValues) => {
      return await apiRequest("POST", "/api/admin/sites", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/sites"] });
      setIsCreateOpen(false);
      toast({
        title: "Site Created",
        description: "The site has been created successfully.",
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

  // Update site mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: SiteFormValues }) => {
      return await apiRequest("PUT", `/api/admin/sites/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/sites"] });
      setEditingSite(null);
      toast({
        title: "Site Updated",
        description: "The site has been updated successfully.",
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

  // Delete site mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/admin/sites/${id}`, undefined);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/sites"] });
      setDeletingSite(null);
      toast({
        title: "Site Deleted",
        description: "The site has been deleted successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Deletion Failed",
        description: error.message,
        variant: "destructive",
      });
      setDeletingSite(null);
    },
  });

  const handleCreate = (data: SiteFormValues) => {
    createMutation.mutate(data);
  };

  const handleUpdate = (data: SiteFormValues) => {
    if (editingSite) {
      updateMutation.mutate({ id: editingSite.id, data });
    }
  };

  const handleDelete = () => {
    if (deletingSite) {
      deleteMutation.mutate(deletingSite.id);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Sites Management</CardTitle>
              <CardDescription>Manage locations, timezones, and geofencing</CardDescription>
            </div>
            <Button onClick={() => setIsCreateOpen(true)} data-testid="button-create-site">
              <Plus className="h-4 w-4 mr-2" />
              Add Site
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : sites.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <div className="flex justify-center">
                <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
                  <MapPin className="h-8 w-8 text-muted-foreground" />
                </div>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-lg">No Sites Yet</p>
                <p className="text-muted-foreground max-w-md mx-auto">
                  Create your first site to start tracking employee time at different locations.
                </p>
              </div>
              <Button onClick={() => setIsCreateOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Your First Site
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {sites.map((site) => (
                <div
                  key={site.id}
                  className="flex items-start justify-between p-4 border rounded-lg"
                  data-testid={`site-${site.id}`}
                >
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-lg">{site.name}</h3>
                      <Badge variant="outline" className="gap-1">
                        <Globe className="h-3 w-3" />
                        {site.tz}
                      </Badge>
                      {site.geofenceType !== "none" && (
                        <Badge variant="secondary">
                          {site.geofenceType === "radius" ? "Radius Geofence" : "Polygon Geofence"}
                        </Badge>
                      )}
                      {!site.active && (
                        <Badge variant="destructive">Inactive</Badge>
                      )}
                    </div>
                    {site.address && (
                      <p className="text-sm text-muted-foreground">{site.address}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setEditingSite(site)}
                      data-testid={`button-edit-site-${site.id}`}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setDeletingSite(site)}
                      data-testid={`button-delete-site-${site.id}`}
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

      {/* Create Dialog */}
      <SiteFormDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSubmit={handleCreate}
        isSubmitting={createMutation.isPending}
        title="Create New Site"
        description="Add a new location for employee time tracking"
      />

      {/* Edit Dialog */}
      {editingSite && (
        <SiteFormDialog
          open={!!editingSite}
          onOpenChange={(open) => !open && setEditingSite(null)}
          onSubmit={handleUpdate}
          isSubmitting={updateMutation.isPending}
          title="Edit Site"
          description="Update site information and configuration"
          defaultValues={editingSite}
        />
      )}

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingSite} onOpenChange={(open) => !open && setDeletingSite(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Site?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingSite?.name}"? This action cannot be undone.
              Sites with punch history or assigned employees cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

interface SiteFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: SiteFormValues) => void;
  isSubmitting: boolean;
  title: string;
  description: string;
  defaultValues?: Partial<Site>;
}

function SiteFormDialog({ open, onOpenChange, onSubmit, isSubmitting, title, description, defaultValues }: SiteFormDialogProps) {
  const form = useForm<SiteFormValues>({
    resolver: zodResolver(siteFormSchema),
    values: defaultValues ? {
      name: defaultValues.name || "",
      tz: defaultValues.tz || "",
      address: defaultValues.address || "",
      geofenceType: defaultValues.geofenceType || "none",
      geofenceCenter: defaultValues.geofenceCenter || "",
      geofenceRadiusM: defaultValues.geofenceRadiusM || "",
      geofencePolygon: defaultValues.geofencePolygon || "",
      active: defaultValues.active !== undefined ? defaultValues.active : true,
    } : {
      name: "",
      tz: "",
      address: "",
      geofenceType: "none",
      geofenceCenter: "",
      geofenceRadiusM: "",
      geofencePolygon: "",
      active: true,
    },
  });

  const geofenceType = form.watch("geofenceType");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Site Name */}
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Site Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g., Main Office, Warehouse" {...field} data-testid="input-site-name" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Timezone */}
            <FormField
              control={form.control}
              name="tz"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Timezone</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-timezone">
                        <SelectValue placeholder="Select timezone" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {TIMEZONES.map((tz) => (
                        <SelectItem key={tz} value={tz}>
                          {tz}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>The timezone for this location</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Address */}
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address (Optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="123 Main St, City, State" {...field} data-testid="input-site-address" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Active Status */}
            <FormField
              control={form.control}
              name="active"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <FormLabel className="text-base">Active Status</FormLabel>
                    <FormDescription>
                      Inactive sites are hidden from employee selection and cannot be used for new punches
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="switch-site-active"
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            {/* Geofence Type */}
            <FormField
              control={form.control}
              name="geofenceType"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Geofence Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-geofence-type">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      <SelectItem value="radius">Radius (GPS Circle)</SelectItem>
                      <SelectItem value="polygon">Polygon (GPS Boundary)</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    {geofenceType === "none" && "No location validation required"}
                    {geofenceType === "radius" && "Require employees within a circular area"}
                    {geofenceType === "polygon" && "Require employees within a custom boundary"}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Radius Geofence Fields */}
            {geofenceType === "radius" && (
              <>
                <FormField
                  control={form.control}
                  name="geofenceCenter"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Center Coordinates</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., 40.7128,-74.0060 (latitude,longitude)"
                          {...field}
                          data-testid="input-geofence-center"
                        />
                      </FormControl>
                      <FormDescription>
                        Format: latitude,longitude (no spaces)
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="geofenceRadiusM"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Radius (meters)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="e.g., 100"
                          {...field}
                          data-testid="input-geofence-radius"
                        />
                      </FormControl>
                      <FormDescription>
                        Distance in meters from center point
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            )}

            {/* Polygon Geofence Field */}
            {geofenceType === "polygon" && (
              <FormField
                control={form.control}
                name="geofencePolygon"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Polygon Coordinates</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder='[{"lat":40.7128,"lng":-74.0060},{"lat":40.7129,"lng":-74.0061}]'
                        {...field}
                        rows={5}
                        data-testid="input-geofence-polygon"
                      />
                    </FormControl>
                    <FormDescription>
                      JSON array of coordinate objects with lat/lng properties
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} data-testid="button-save-site">
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {defaultValues ? "Update Site" : "Create Site"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
