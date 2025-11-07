import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Key, Webhook, FileText, Plus, Trash2, Copy, CheckCircle, XCircle, Loader2, Shield, AlertTriangle } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

interface ApiKey {
  id: number;
  name: string;
  keyPrefix: string;
  lastUsed: string | null;
  active: boolean;
  createdAt: string;
}

export default function AdminApiIntegration() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [newKeyName, setNewKeyName] = useState("");
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<ApiKey | null>(null);

  const { data: features, isLoading: featuresLoading } = useQuery<{ features: Array<{ featureName: string }> }>({
    queryKey: ["/api/admin/features"],
  });

  const { data: apiKeys, isLoading: keysLoading } = useQuery<{ apiKeys: ApiKey[] }>({
    queryKey: ["/api/admin/api-keys"],
    enabled: !!features?.features.some(f => f.featureName === "api_integration"),
  });

  const createKeyMutation = useMutation({
    mutationFn: async (name: string) => {
      return await apiRequest("POST", "/api/admin/api-keys", { name }) as { apiKey: string };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/api-keys"] });
      setGeneratedKey(data.apiKey);
      setNewKeyName("");
      toast({
        title: "API Key Created",
        description: "Your API key has been generated. Copy it now - it won't be shown again!",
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

  const deleteKeyMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/admin/api-keys/${id}`, undefined);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/api-keys"] });
      setDeletingKey(null);
      toast({
        title: "API Key Deleted",
        description: "The API key has been deleted successfully.",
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

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied",
      description: "API key copied to clipboard",
    });
  };

  const hasFeature = features?.features.some(f => f.featureName === "api_integration");

  if (featuresLoading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!hasFeature) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-page-title">
            API Integration
          </h1>
          <p className="text-muted-foreground">
            Premium feature for external system integration
          </p>
        </div>

        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Shield className="h-16 w-16 text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">Premium Feature Required</h2>
            <p className="text-muted-foreground text-center mb-6 max-w-md">
              API Integration is a premium feature. Activate your license key to unlock API access, webhook support, and integration capabilities.
            </p>
            <Button onClick={() => setLocation("/admin/settings")} data-testid="button-activate-license">
              <Key className="h-4 w-4 mr-2" />
              Activate License
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight" data-testid="text-page-title">
          API Integration
        </h1>
        <p className="text-muted-foreground">
          Manage API keys, webhooks, and external integrations
        </p>
      </div>

      <Tabs defaultValue="api-keys" className="space-y-6">
        <TabsList>
          <TabsTrigger value="api-keys" data-testid="tab-api-keys">
            <Key className="h-4 w-4 mr-2" />
            API Keys
          </TabsTrigger>
          <TabsTrigger value="webhooks" data-testid="tab-webhooks">
            <Webhook className="h-4 w-4 mr-2" />
            Webhooks
          </TabsTrigger>
          <TabsTrigger value="documentation" data-testid="tab-documentation">
            <FileText className="h-4 w-4 mr-2" />
            Documentation
          </TabsTrigger>
        </TabsList>

        <TabsContent value="api-keys" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Generate API Key</CardTitle>
              <CardDescription>
                Create API keys for external systems to access your TimeClock data
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <div className="flex-1">
                  <Label htmlFor="keyName">Key Name</Label>
                  <Input
                    id="keyName"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="e.g., Payroll System Integration"
                    disabled={createKeyMutation.isPending}
                    data-testid="input-key-name"
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    onClick={() => createKeyMutation.mutate(newKeyName)}
                    disabled={!newKeyName.trim() || createKeyMutation.isPending}
                    data-testid="button-generate-key"
                  >
                    {createKeyMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <Plus className="h-4 w-4 mr-2" />
                    Generate Key
                  </Button>
                </div>
              </div>

              {generatedKey && (
                <div className="border rounded-lg p-4 bg-muted/50">
                  <div className="flex items-start gap-2 mb-2">
                    <AlertTriangle className="h-5 w-5 text-orange-500 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="font-medium text-sm">Save this API key now!</p>
                      <p className="text-sm text-muted-foreground">
                        You won't be able to see it again. Store it securely.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Input
                      value={generatedKey}
                      readOnly
                      className="font-mono text-sm"
                      data-testid="input-generated-key"
                    />
                    <Button
                      variant="outline"
                      onClick={() => copyToClipboard(generatedKey)}
                      data-testid="button-copy-key"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Active API Keys</CardTitle>
              <CardDescription>
                Manage your existing API keys
              </CardDescription>
            </CardHeader>
            <CardContent>
              {keysLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : !apiKeys || apiKeys.apiKeys.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground" data-testid="no-keys">
                  No API keys created yet. Generate one above to get started.
                </div>
              ) : (
                <div className="space-y-2">
                  {apiKeys.apiKeys.map((key) => (
                    <div
                      key={key.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                      data-testid={`api-key-${key.id}`}
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium" data-testid={`text-key-name-${key.id}`}>
                            {key.name}
                          </span>
                          {key.active ? (
                            <Badge variant="outline" data-testid={`badge-active-${key.id}`}>
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Active
                            </Badge>
                          ) : (
                            <Badge variant="destructive" data-testid={`badge-inactive-${key.id}`}>
                              <XCircle className="h-3 w-3 mr-1" />
                              Inactive
                            </Badge>
                          )}
                        </div>
                        <div className="text-sm text-muted-foreground mt-1">
                          <span className="font-mono">{key.keyPrefix}...</span>
                          <span className="mx-2">•</span>
                          {key.lastUsed ? (
                            <span>Last used: {new Date(key.lastUsed).toLocaleDateString()}</span>
                          ) : (
                            <span>Never used</span>
                          )}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeletingKey(key)}
                        data-testid={`button-delete-key-${key.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="webhooks">
          <Card>
            <CardHeader>
              <CardTitle>Webhook Configuration</CardTitle>
              <CardDescription>
                Configure webhooks to receive real-time notifications about punch events
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <Webhook className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="font-medium">Webhook configuration coming soon</p>
                <p className="text-sm">Configure webhook endpoints to receive notifications for punch in/out events</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documentation">
          <Card>
            <CardHeader>
              <CardTitle>API Documentation</CardTitle>
              <CardDescription>
                Integration guide and API reference
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h3 className="font-semibold mb-2">Authentication</h3>
                <p className="text-sm text-muted-foreground mb-2">
                  Include your API key in the Authorization header of all requests:
                </p>
                <pre className="bg-muted p-3 rounded-md text-sm font-mono overflow-x-auto">
                  Authorization: Bearer YOUR_API_KEY
                </pre>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Base URL</h3>
                <pre className="bg-muted p-3 rounded-md text-sm font-mono overflow-x-auto">
                  {window.location.origin}/api/integration
                </pre>
              </div>

              <div>
                <h3 className="font-semibold mb-2">Available Endpoints</h3>
                <div className="space-y-3">
                  <div className="border rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="outline">GET</Badge>
                      <code className="text-sm font-mono">/employees</code>
                    </div>
                    <p className="text-sm text-muted-foreground">List all employees with pay rates</p>
                  </div>

                  <div className="border rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="outline">GET</Badge>
                      <code className="text-sm font-mono">/punches</code>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Get punch records. Supports date range filtering with ?startDate and ?endDate
                    </p>
                  </div>

                  <div className="border rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="outline">POST</Badge>
                      <code className="text-sm font-mono">/employees/:id/pay-rate</code>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Update employee pay rate (requires payroll_admin role)
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AlertDialog open={!!deletingKey} onOpenChange={(open) => !open && setDeletingKey(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete API Key</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingKey?.name}"? Any applications using this key will lose access immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingKey && deleteKeyMutation.mutate(deletingKey.id)}
              data-testid="button-confirm-delete"
            >
              {deleteKeyMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
