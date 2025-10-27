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
import { AdminLayout } from "@/components/admin-layout";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={KioskPage} />
      <Route path="/kiosk" component={KioskPage} />
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin/dashboard">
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
