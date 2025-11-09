import { Users, Clock, BarChart3, Settings, LogOut, KeyRound, UserCircle, Plug, HelpCircle } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useAdminAuth } from "@/hooks/use-admin-auth";

export function AdminSidebar() {
  const [location] = useLocation();
  const { admin, logout } = useAdminAuth();

  const menuItems = [
    {
      title: "Employee Management",
      url: "/admin/employees",
      icon: Users,
    },
    {
      title: "Punch History",
      url: "/admin/punches",
      icon: Clock,
    },
    {
      title: "Reports",
      url: "/admin/reports",
      icon: BarChart3,
    },
    {
      title: "API Integration",
      url: "/admin/api-integration",
      icon: Plug,
    },
    {
      title: "Settings",
      url: "/admin/settings",
      icon: Settings,
    },
    {
      title: "Help Guide",
      url: "/admin/help",
      icon: HelpCircle,
    },
  ];

  return (
    <Sidebar>
      <SidebarHeader className="border-b">
        <div className="p-4 space-y-1">
          <h2 className="text-lg font-semibold" data-testid="text-admin-sidebar-title">
            TimeClock Admin
          </h2>
          {admin && (
            <p className="text-sm text-muted-foreground" data-testid="text-admin-name">
              {admin.displayName}
            </p>
          )}
        </div>
      </SidebarHeader>
      
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Management</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url}>
                    <Link href={item.url} data-testid={`link-${item.title.toLowerCase().replace(/\s+/g, '-')}`}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Quick Links (Dev)</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location === "/admin/login"}>
                  <Link href="/admin/login" data-testid="link-admin-login">
                    <KeyRound className="h-4 w-4" />
                    <span>Admin Login</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={location === "/"}>
                  <Link href="/" data-testid="link-employee-login">
                    <UserCircle className="h-4 w-4" />
                    <span>Employee Login</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t">
        <div className="p-4">
          <Button
            variant="ghost"
            className="w-full justify-start"
            onClick={logout}
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Logout
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
