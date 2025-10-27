import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings } from "lucide-react";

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

      {/* Placeholder */}
      <Card>
        <CardHeader>
          <CardTitle>Company & Site Configuration</CardTitle>
          <CardDescription>
            Manage company information, sites, and geofencing settings
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 space-y-3">
            <div className="flex justify-center">
              <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
                <Settings className="h-8 w-8 text-muted-foreground" />
              </div>
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-lg">Coming Soon</p>
              <p className="text-muted-foreground max-w-md mx-auto">
                Settings for company branding, authentication method configuration, site management,
                and geofencing setup will be available in a future update.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
