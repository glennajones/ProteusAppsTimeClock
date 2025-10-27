import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Clock, Delete, CheckCircle2, XCircle, MapPin, AlertCircle } from "lucide-react";
import { formatPunchTime } from "@shared/rules";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Employee, Site, Punch } from "@shared/schema";

export default function KioskPage() {
  const [pin, setPin] = useState("");
  const [siteId] = useState(1); // Default site for MVP
  const [verifiedEmployee, setVerifiedEmployee] = useState<Employee | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [lastPunchType, setLastPunchType] = useState<"IN" | "OUT" | null>(null);
  const [location, setLocation] = useState<{ lat: string; lng: string } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const { toast } = useToast();

  // Fetch site info
  const { data: site } = useQuery<Site>({
    queryKey: [`/api/sites/${siteId}`],
    enabled: !!siteId,
  });

  // Fetch employee status after verification
  const { data: employeeStatus } = useQuery<{ currentlyIn: boolean; lastPunch: Punch | null }>({
    queryKey: [`/api/employees/${verifiedEmployee?.id}/status`],
    enabled: !!verifiedEmployee,
  });

  // PIN verification mutation
  const verifyPinMutation = useMutation({
    mutationFn: async (pinValue: string) => {
      const response = await apiRequest("POST", "/api/kiosk/verify-pin", {
        pin: pinValue,
        siteId,
      });
      return await response.json();
    },
    onSuccess: (data: { employee: Employee }) => {
      setVerifiedEmployee(data.employee);
      queryClient.invalidateQueries({ queryKey: [`/api/employees/${data.employee.id}/status`] });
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

  // Capture GPS location
  const captureLocation = () => {
    if ("geolocation" in navigator) {
      // Clear previous location to force fresh capture
      setLocation(null);
      setLocationError(null);
      
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            lat: position.coords.latitude.toString(),
            lng: position.coords.longitude.toString(),
          });
          setLocationError(null);
        },
        (error) => {
          console.error("Geolocation error:", error);
          setLocationError(error.message);
          setLocation(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      );
    }
  };

  // Capture GPS on mount and when employee verifies
  useEffect(() => {
    if (site) {
      captureLocation();
    }
  }, [site, verifiedEmployee]);

  // Punch mutation
  const punchMutation = useMutation({
    mutationFn: async (type: "IN" | "OUT") => {
      if (!verifiedEmployee) throw new Error("No employee verified");
      
      // Check if location is required but not available
      if (site?.geofenceType !== "none" && !location) {
        throw new Error("Location is required for this site. Please enable location services.");
      }
      
      const response = await apiRequest("POST", "/api/kiosk/punch", {
        employeeId: verifiedEmployee.id,
        siteId,
        type,
        pin,
        lat: location?.lat,
        lng: location?.lng,
      });
      return await response.json();
    },
    onSuccess: (data: { punch: Punch }) => {
      setLastPunchType(data.punch.type);
      setShowSuccess(true);
      if (verifiedEmployee) {
        queryClient.invalidateQueries({ queryKey: [`/api/employees/${verifiedEmployee.id}/status`] });
      }
      
      // Auto-logout after 3 seconds
      setTimeout(() => {
        resetKiosk();
      }, 3000);
    },
    onError: (error: any) => {
      const errorMessage = error.message || "Please try again";
      toast({
        title: "Punch Failed",
        description: errorMessage,
        variant: "destructive",
      });
      
      // Only reset kiosk on error if it's not a location error
      // Location errors allow retry
      if (!errorMessage.toLowerCase().includes("location")) {
        setTimeout(() => {
          resetKiosk();
        }, 2000);
      } else {
        // Retry location capture for location errors
        captureLocation();
      }
    },
  });

  const handleNumberClick = (num: string) => {
    if (pin.length < 4) {
      const newPin = pin + num;
      setPin(newPin);
      
      // Auto-verify when 4 digits entered
      if (newPin.length === 4) {
        verifyPinMutation.mutate(newPin);
      }
    }
  };

  const handleBackspace = () => {
    setPin(pin.slice(0, -1));
  };

  const handleClear = () => {
    setPin("");
  };

  const resetKiosk = () => {
    setPin("");
    setVerifiedEmployee(null);
    setShowSuccess(false);
    setLastPunchType(null);
  };

  // Note: PIN is kept in state temporarily for punch re-verification
  // It will be cleared after successful punch or on timeout/error

  // Auto-logout after 30 seconds of inactivity (security measure)
  // Don't logout if waiting for GPS or there's a location error
  useEffect(() => {
    if (!verifiedEmployee || showSuccess) return;
    
    // If geofencing is enabled and we're acquiring GPS or have an error, don't start timeout
    if (site?.geofenceType !== "none" && (!location || locationError)) {
      return; // Don't set timeout while waiting for/retrying GPS
    }

    const timeoutId = setTimeout(() => {
      toast({
        title: "Session Timeout",
        description: "Please log in again",
      });
      resetKiosk();
    }, 30000); // 30 seconds

    return () => clearTimeout(timeoutId);
  }, [verifiedEmployee, showSuccess, location, locationError, site]);

  const handlePunch = (type: "IN" | "OUT") => {
    punchMutation.mutate(type);
  };

  // Success confirmation screen
  if (showSuccess && lastPunchType) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-xl">
          <CardContent className="pt-12 pb-12 text-center">
            <div className="flex justify-center mb-6">
              {lastPunchType === "IN" ? (
                <div className="h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center">
                  <CheckCircle2 className="h-12 w-12 text-primary" data-testid="icon-success" />
                </div>
              ) : (
                <div className="h-24 w-24 rounded-full bg-muted flex items-center justify-center">
                  <CheckCircle2 className="h-12 w-12 text-muted-foreground" data-testid="icon-success" />
                </div>
              )}
            </div>
            
            <h2 className="text-3xl font-bold mb-2" data-testid="text-success-title">
              Clocked {lastPunchType === "IN" ? "In" : "Out"}
            </h2>
            
            <p className="text-muted-foreground text-lg mb-4" data-testid="text-employee-name">
              {verifiedEmployee?.displayName}
            </p>
            
            <p className="text-4xl font-mono font-bold mb-2" data-testid="text-punch-time">
              {formatPunchTime(new Date())}
            </p>
            
            <p className="text-sm text-muted-foreground" data-testid="text-site-name">
              {site?.name}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Clock in/out screen (after PIN verification)
  if (verifiedEmployee) {
    const currentlyIn = employeeStatus?.currentlyIn || false;
    
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-lg space-y-6">
          {/* Employee info */}
          <Card className="shadow-lg">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-2xl" data-testid="text-employee-display">
                    {verifiedEmployee.displayName}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground mt-1" data-testid="text-site-info">
                    {site?.name}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetKiosk}
                  data-testid="button-logout"
                >
                  Different User
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3 p-4 rounded-lg bg-muted">
                <Clock className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Current Status</p>
                  <p className="text-lg font-semibold" data-testid="text-status">
                    {currentlyIn ? "Clocked In" : "Clocked Out"}
                  </p>
                  {employeeStatus?.lastPunch && (
                    <p className="text-xs text-muted-foreground" data-testid="text-last-punch">
                      Last punch: {formatPunchTime(new Date(employeeStatus.lastPunch.at))}
                    </p>
                  )}
                </div>
              </div>

              {/* Location status */}
              {site?.geofenceType !== "none" && (
                <div className="flex items-center justify-between gap-3 p-4 rounded-lg bg-muted">
                  <div className="flex items-center gap-3">
                    {location ? (
                      <>
                        <MapPin className="h-5 w-5 text-primary" />
                        <div>
                          <p className="text-sm font-medium">Location Verified</p>
                          <p className="text-xs text-muted-foreground" data-testid="text-location-status">
                            GPS coordinates captured
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="h-5 w-5 text-destructive" />
                        <div>
                          <p className="text-sm font-medium text-destructive">Location Required</p>
                          <p className="text-xs text-muted-foreground" data-testid="text-location-error">
                            {locationError || "Acquiring GPS..."}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                  {locationError && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={captureLocation}
                      data-testid="button-retry-location"
                    >
                      Retry
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Clock in/out buttons */}
          <div className="grid grid-cols-1 gap-4">
            <Button
              size="lg"
              variant={currentlyIn ? "secondary" : "default"}
              className="h-24 text-2xl font-semibold"
              onClick={() => handlePunch("IN")}
              disabled={currentlyIn || punchMutation.isPending}
              data-testid="button-clock-in"
            >
              <Clock className="mr-3 h-8 w-8" />
              Clock In
            </Button>
            
            <Button
              size="lg"
              variant={!currentlyIn ? "secondary" : "destructive"}
              className="h-24 text-2xl font-semibold"
              onClick={() => handlePunch("OUT")}
              disabled={!currentlyIn || punchMutation.isPending}
              data-testid="button-clock-out"
            >
              <Clock className="mr-3 h-8 w-8" />
              Clock Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // PIN entry screen
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card className="shadow-xl">
          <CardHeader className="text-center pb-6">
            <div className="flex justify-center mb-4">
              <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                <Clock className="h-8 w-8 text-primary" />
              </div>
            </div>
            <CardTitle className="text-3xl font-bold">TimeClock</CardTitle>
            <p className="text-muted-foreground mt-2" data-testid="text-site-display">
              {site?.name || "Kiosk"}
            </p>
          </CardHeader>
          
          <CardContent className="space-y-6">
            {/* PIN display */}
            <div className="text-center">
              <p className="text-sm font-medium text-muted-foreground mb-3">Enter Your PIN</p>
              <div className="flex justify-center gap-4" data-testid="pin-display">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-14 w-14 rounded-lg border-2 flex items-center justify-center bg-card"
                  >
                    {pin[i] ? (
                      <div className="h-3 w-3 rounded-full bg-foreground" />
                    ) : (
                      <div className="h-3 w-3 rounded-full border-2 border-muted" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Number pad */}
            <div className="grid grid-cols-3 gap-3">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                <Button
                  key={num}
                  variant="outline"
                  size="lg"
                  className="h-16 text-2xl font-semibold hover-elevate active-elevate-2"
                  onClick={() => handleNumberClick(num)}
                  disabled={verifyPinMutation.isPending}
                  data-testid={`button-pin-${num}`}
                >
                  {num}
                </Button>
              ))}
              
              <Button
                variant="outline"
                size="lg"
                className="h-16 hover-elevate active-elevate-2"
                onClick={handleClear}
                disabled={verifyPinMutation.isPending}
                data-testid="button-clear"
              >
                <XCircle className="h-6 w-6" />
              </Button>
              
              <Button
                variant="outline"
                size="lg"
                className="h-16 text-2xl font-semibold hover-elevate active-elevate-2"
                onClick={() => handleNumberClick("0")}
                disabled={verifyPinMutation.isPending}
                data-testid="button-pin-0"
              >
                0
              </Button>
              
              <Button
                variant="outline"
                size="lg"
                className="h-16 hover-elevate active-elevate-2"
                onClick={handleBackspace}
                disabled={verifyPinMutation.isPending}
                data-testid="button-backspace"
              >
                <Delete className="h-6 w-6" />
              </Button>
            </div>

            {verifyPinMutation.isPending && (
              <p className="text-center text-sm text-muted-foreground" data-testid="text-verifying">
                Verifying...
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
