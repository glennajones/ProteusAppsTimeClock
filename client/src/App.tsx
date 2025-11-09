import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import KioskPage from "@/pages/kiosk";
import AdminLogin from "@/pages/admin-login";
import AdminEmployees from "@/pages/admin-employees";
import AdminPunches from "@/pages/admin-punches";
import AdminReports from "@/pages/admin-reports";
import AdminSettings from "@/pages/admin-settings";
import AdminApiIntegration from "@/pages/admin-api-integration";
import AdminHelp from "@/pages/admin-help";
import EmployeeLogin from "@/pages/employee-login";
import EmployeeDashboard from "@/pages/employee-dashboard";
import EmployeeHelp from "@/pages/employee-help";
import { AdminLayout } from "@/components/admin-layout";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={EmployeeLogin} />
      <Route path="/kiosk" component={KioskPage} />
      <Route path="/employee/login" component={EmployeeLogin} />
      <Route path="/employee/dashboard" component={EmployeeDashboard} />
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin/employees">
        <AdminLayout>
          <AdminEmployees />
        </AdminLayout>
      </Route>
      <Route path="/admin/punches">
        <AdminLayout>
          <AdminPunches />
        </AdminLayout>
      </Route>
      <Route path="/admin/reports">
        <AdminLayout>
          <AdminReports />
        </AdminLayout>
      </Route>
      <Route path="/admin/settings">
        <AdminLayout>
          <AdminSettings />
        </AdminLayout>
      </Route>
      <Route path="/admin/api-integration">
        <AdminLayout>
          <AdminApiIntegration />
        </AdminLayout>
      </Route>
      <Route path="/admin/help">
        <AdminLayout>
          <AdminHelp />
        </AdminLayout>
      </Route>
      <Route path="/employee/help" component={EmployeeHelp} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
