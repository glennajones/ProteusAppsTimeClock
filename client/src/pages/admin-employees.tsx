import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useAdminAuth } from "@/hooks/use-admin-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UserPlus, Edit2, CheckCircle2, XCircle } from "lucide-react";

interface Employee {
  id: number;
  displayName: string;
  email: string;
  role: string;
  active: boolean;
  siteId?: number | null;
  faceTemplateUrl?: string | null;
  payRate?: string | null;
}

interface Site {
  id: number;
  name: string;
  tz: string;
}

export default function AdminEmployees() {
  const { admin } = useAdminAuth();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  
  // Form state
  const [formData, setFormData] = useState({
    displayName: "",
    email: "",
    pin: "",
    role: "employee",
    siteId: "",
    active: true,
    payRate: "",
  });

  // Fetch employees
  const { data, isLoading } = useQuery({
    queryKey: ["/api/admin/employees"],
    enabled: !!admin,
  });

  // Fetch sites for dropdown
  const { data: sitesData } = useQuery<{ sites: Site[] }>({
    queryKey: ["/api/admin/sites"],
    enabled: !!admin,
  });

  const employees = data?.employees || [];
  const sites = sitesData?.sites || [];

  // Create employee mutation
  const createMutation = useMutation({
    mutationFn: async (employeeData: any) => {
      const response = await fetch("/api/admin/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(employeeData),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to create employee");
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/employees"] });
      toast({
        title: "Employee created",
        description: "New employee has been added successfully",
      });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Update employee mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const response = await fetch(`/api/admin/employees/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to update employee");
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/employees"] });
      toast({
        title: "Employee updated",
        description: "Employee information has been updated successfully",
      });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      displayName: "",
      email: "",
      pin: "",
      role: "employee",
      siteId: "none",
      active: true,
      payRate: "",
    });
    setEditingEmployee(null);
  };

  const handleOpenDialog = (employee?: Employee) => {
    if (employee) {
      setEditingEmployee(employee);
      setFormData({
        displayName: employee.displayName,
        email: employee.email,
        pin: "",
        role: employee.role,
        siteId: employee.siteId ? String(employee.siteId) : "none",
        active: employee.active,
        payRate: employee.payRate || "",
      });
    } else {
      resetForm();
    }
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingEmployee) {
      // Update existing employee (only send PIN if provided)
      const updateData: any = {
        displayName: formData.displayName,
        email: formData.email,
        role: formData.role,
        siteId: formData.siteId && formData.siteId !== "none" ? parseInt(formData.siteId) : null,
        active: formData.active,
      };
      
      if (formData.pin) {
        updateData.pin = formData.pin;
      }
      
      // Handle pay rate if admin/payroll_admin
      if (admin && (admin.role === "admin" || admin.role === "payroll_admin")) {
        // Check if pay rate has changed (including clearing it)
        const currentRate = editingEmployee.payRate || "";
        if (formData.payRate !== currentRate) {
          // Determine new rate value
          let newRate: number | null = null;
          if (formData.payRate && formData.payRate.trim()) {
            const parsed = parseFloat(formData.payRate);
            if (!isNaN(parsed)) {
              newRate = parsed;
            }
          }
          
          // Call pay rate update endpoint separately for audit trail
          try {
            await fetch(`/api/admin/employees/${editingEmployee.id}/pay-rate`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ payRate: newRate }),
            });
          } catch (error) {
            console.error("Pay rate update error:", error);
            toast({
              title: "Pay Rate Update Warning",
              description: "Employee updated but pay rate change may have failed",
              variant: "destructive",
            });
          }
        }
      }
      
      updateMutation.mutate({ id: editingEmployee.id, data: updateData });
    } else {
      // Create new employee (PIN required)
      const createData: any = {
        ...formData,
        siteId: formData.siteId && formData.siteId !== "none" ? parseInt(formData.siteId) : null,
      };
      
      // Include pay rate for new employees if admin/payroll_admin
      if (admin && (admin.role === "admin" || admin.role === "payroll_admin") && formData.payRate) {
        const rate = parseFloat(formData.payRate);
        if (!isNaN(rate)) {
          createData.payRate = rate.toString();
        }
      }
      
      createMutation.mutate(createData);
    }
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "admin":
        return "default";
      case "payroll_admin":
        return "secondary";
      default:
        return "outline";
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-page-title">
            Employee Management
          </h1>
          <p className="text-muted-foreground">
            Manage employee accounts, roles, and access
          </p>
        </div>
        
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()} data-testid="button-add-employee">
              <UserPlus className="h-4 w-4 mr-2" />
              Add Employee
            </Button>
          </DialogTrigger>
          <DialogContent data-testid="dialog-employee-form">
            <DialogHeader>
              <DialogTitle>
                {editingEmployee ? "Edit Employee" : "Add New Employee"}
              </DialogTitle>
              <DialogDescription>
                {editingEmployee 
                  ? "Update employee information and access settings" 
                  : "Create a new employee account with PIN and role assignment"}
              </DialogDescription>
            </DialogHeader>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="displayName">Display Name *</Label>
                <Input
                  id="displayName"
                  value={formData.displayName}
                  onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                  placeholder="John Smith"
                  required
                  data-testid="input-display-name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="john@example.com"
                  required
                  data-testid="input-email"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="pin">
                  PIN {editingEmployee ? "(leave blank to keep current)" : "*"}
                </Label>
                <Input
                  id="pin"
                  type="password"
                  value={formData.pin}
                  onChange={(e) => setFormData({ ...formData, pin: e.target.value })}
                  placeholder="4-digit PIN"
                  maxLength={4}
                  required={!editingEmployee}
                  data-testid="input-pin"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="role">Role *</Label>
                <Select
                  value={formData.role}
                  onValueChange={(value) => setFormData({ ...formData, role: value })}
                >
                  <SelectTrigger data-testid="select-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="employee">Employee</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="payroll_admin">Payroll Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="siteId">Assigned Site</Label>
                <Select
                  value={formData.siteId}
                  onValueChange={(value) => setFormData({ ...formData, siteId: value })}
                >
                  <SelectTrigger data-testid="select-site">
                    <SelectValue placeholder="Select a site (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Site Assigned</SelectItem>
                    {sites.map((site) => (
                      <SelectItem key={site.id} value={String(site.id)}>
                        {site.name} ({site.tz})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {admin && (admin.role === "admin" || admin.role === "payroll_admin") && (
                <div className="space-y-2">
                  <Label htmlFor="payRate">Hourly Pay Rate</Label>
                  <Input
                    id="payRate"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.payRate}
                    onChange={(e) => setFormData({ ...formData, payRate: e.target.value })}
                    placeholder="25.00"
                    data-testid="input-pay-rate"
                  />
                  <p className="text-sm text-muted-foreground">
                    Optional hourly rate for gross pay calculations
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="active">Status *</Label>
                <Select
                  value={formData.active ? "true" : "false"}
                  onValueChange={(value) => setFormData({ ...formData, active: value === "true" })}
                >
                  <SelectTrigger data-testid="select-active">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">Active</SelectItem>
                    <SelectItem value="false">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-2 pt-4">
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="flex-1"
                  data-testid="button-submit-employee"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? "Saving..."
                    : editingEmployee
                    ? "Update Employee"
                    : "Create Employee"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setDialogOpen(false);
                    resetForm();
                  }}
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Employees Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Employees</CardTitle>
          <CardDescription>
            {employees.length} employee{employees.length !== 1 ? "s" : ""} total
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground" data-testid="loading-employees">
              Loading employees...
            </div>
          ) : employees.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground" data-testid="no-employees">
              No employees found. Add your first employee to get started.
            </div>
          ) : (
            <div className="border rounded-md">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employees.map((employee: Employee) => (
                    <TableRow key={employee.id} data-testid={`row-employee-${employee.id}`}>
                      <TableCell className="font-medium" data-testid={`text-name-${employee.id}`}>
                        {employee.displayName}
                      </TableCell>
                      <TableCell data-testid={`text-email-${employee.id}`}>
                        {employee.email}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getRoleBadgeVariant(employee.role)} data-testid={`badge-role-${employee.id}`}>
                          {employee.role.replace(/_/g, " ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {employee.active ? (
                          <div className="flex items-center gap-1 text-green-600 dark:text-green-400" data-testid={`status-active-${employee.id}`}>
                            <CheckCircle2 className="h-4 w-4" />
                            <span className="text-sm">Active</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-muted-foreground" data-testid={`status-inactive-${employee.id}`}>
                            <XCircle className="h-4 w-4" />
                            <span className="text-sm">Inactive</span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenDialog(employee)}
                          data-testid={`button-edit-${employee.id}`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
