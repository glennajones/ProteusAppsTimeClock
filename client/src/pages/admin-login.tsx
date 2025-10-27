import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Lock, Shield } from "lucide-react";

export default function AdminLogin() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [pin, setPin] = useState("");
  const companyId = 1; // Hardcoded for demo - in production, this would come from config

  const loginMutation = useMutation({
    mutationFn: async ({ pin, companyId }: { pin: string; companyId: number }) => {
      const response = await apiRequest("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin, companyId }),
      });
      return response;
    },
    onSuccess: (data: any) => {
      // Store admin session in localStorage
      localStorage.setItem("admin", JSON.stringify({
        id: data.admin.id,
        displayName: data.admin.displayName,
        email: data.admin.email,
        role: data.admin.role,
        companyId: data.admin.companyId,
      }));
      
      toast({
        title: "Login successful",
        description: `Welcome back, ${data.admin.displayName}`,
      });
      
      setLocation("/admin/dashboard");
    },
    onError: (error: any) => {
      toast({
        title: "Login failed",
        description: error.message || "Invalid PIN or insufficient permissions",
        variant: "destructive",
      });
      setPin("");
    },
  });

  const handlePinInput = (digit: string) => {
    if (pin.length < 4) {
      setPin(pin + digit);
    }
  };

  const handleBackspace = () => {
    setPin(pin.slice(0, -1));
  };

  const handleClear = () => {
    setPin("");
  };

  const handleSubmit = () => {
    if (pin.length === 4) {
      loginMutation.mutate({ pin, companyId });
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center mb-4">
            <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Shield className="h-8 w-8 text-primary" />
            </div>
          </div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-admin-login-title">
            Admin Login
          </h1>
          <p className="text-muted-foreground">
            Enter your admin PIN to access the portal
          </p>
        </div>

        {/* PIN Entry Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              Enter Admin PIN
            </CardTitle>
            <CardDescription>
              Enter your 4-digit admin PIN
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* PIN Display */}
            <div className="flex justify-center">
              <Input
                type="password"
                value={pin}
                readOnly
                placeholder="••••"
                className="text-center text-2xl font-mono tracking-widest h-14 max-w-[200px]"
                maxLength={4}
                data-testid="input-admin-pin"
              />
            </div>

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
                <Button
                  key={digit}
                  variant="outline"
                  size="lg"
                  onClick={() => handlePinInput(String(digit))}
                  disabled={loginMutation.isPending}
                  className="h-14 text-xl font-semibold"
                  data-testid={`button-digit-${digit}`}
                >
                  {digit}
                </Button>
              ))}
              <Button
                variant="outline"
                size="lg"
                onClick={handleClear}
                disabled={loginMutation.isPending}
                className="h-14"
                data-testid="button-clear"
              >
                Clear
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => handlePinInput("0")}
                disabled={loginMutation.isPending}
                className="h-14 text-xl font-semibold"
                data-testid="button-digit-0"
              >
                0
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={handleBackspace}
                disabled={loginMutation.isPending}
                className="h-14"
                data-testid="button-backspace"
              >
                ←
              </Button>
            </div>

            {/* Submit Button */}
            <Button
              onClick={handleSubmit}
              disabled={pin.length !== 4 || loginMutation.isPending}
              className="w-full h-12"
              data-testid="button-login"
            >
              {loginMutation.isPending ? "Logging in..." : "Login"}
            </Button>

            {/* Back to Kiosk */}
            <div className="text-center">
              <Button
                variant="ghost"
                onClick={() => setLocation("/")}
                className="text-sm text-muted-foreground hover:text-foreground"
                data-testid="link-back-to-kiosk"
              >
                Back to Kiosk
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Info */}
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-6">
            <p className="text-sm text-center">
              <span className="font-semibold">Admin Access:</span> Only employees with admin or payroll_admin role can log in here.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
