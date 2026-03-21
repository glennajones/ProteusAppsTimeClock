import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { User, Delete } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { Employee } from "@shared/schema";

export default function EmployeeLoginPage() {
  const [pin, setPin] = useState("");
  const { toast } = useToast();

  const loginMutation = useMutation({
    mutationFn: async (pinValue: string) => {
      const response = await apiRequest("POST", "/api/employee/login", {
        pin: pinValue,
      });
      return await response.json();
    },
    onSuccess: () => {
      // Redirect to employee dashboard
      window.location.href = "/employee/dashboard";
    },
    onError: () => {
      toast({
        title: "Invalid PIN",
        description: "Please try again",
        variant: "destructive",
      });
      setPin("");
    },
  });

  const handlePinClick = (digit: string) => {
    if (pin.length < 4) {
      const newPin = pin + digit;
      setPin(newPin);

      // Auto-submit when 4 digits entered
      if (newPin.length === 4) {
        loginMutation.mutate(newPin);
      }
    }
  };

  const handleClear = () => {
    setPin("");
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card className="shadow-xl">
          <CardHeader className="text-center pb-6">
            <div className="flex justify-center mb-4">
              <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                <User className="h-8 w-8 text-primary" />
              </div>
            </div>
            <CardTitle className="text-3xl font-bold">Employee Portal</CardTitle>
            <p className="text-muted-foreground mt-2">
              Enter your PIN to access your dashboard
            </p>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* PIN display */}
            <div className="flex justify-center mb-6">
              <div className="flex gap-3">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-4 w-4 rounded-full border-2 border-primary transition-colors"
                    style={{
                      backgroundColor: i < pin.length ? "hsl(var(--primary))" : "transparent",
                    }}
                    data-testid={`pin-dot-${i}`}
                  />
                ))}
              </div>
            </div>

            {/* Number pad */}
            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                <Button
                  key={num}
                  size="lg"
                  variant="outline"
                  className="h-16 text-2xl font-semibold hover-elevate active-elevate-2 shadow-md bg-gradient-to-b from-background to-muted/30 border-b-2 active:shadow-sm active:translate-y-px"
                  onClick={() => handlePinClick(num.toString())}
                  disabled={loginMutation.isPending || pin.length >= 4}
                  data-testid={`button-${num}`}
                >
                  {num}
                </Button>
              ))}

              <div />
              <Button
                size="lg"
                variant="outline"
                className="h-16 text-2xl font-semibold hover-elevate active-elevate-2 shadow-md bg-gradient-to-b from-background to-muted/30 border-b-2 active:shadow-sm active:translate-y-px"
                onClick={() => handlePinClick("0")}
                disabled={loginMutation.isPending || pin.length >= 4}
                data-testid="button-0"
              >
                0
              </Button>

              <Button
                size="lg"
                variant="ghost"
                className="h-16"
                onClick={handleClear}
                disabled={loginMutation.isPending || pin.length === 0}
                data-testid="button-clear"
              >
                <Delete className="h-6 w-6" />
              </Button>
            </div>

            {loginMutation.isPending && (
              <p className="text-center text-sm text-muted-foreground">
                Verifying...
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
