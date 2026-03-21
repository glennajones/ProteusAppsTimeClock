import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Clock, Delete, CheckCircle2, XCircle, MapPin, AlertCircle, Camera, RotateCw, ScanFace, Briefcase, KeyRound, UserCircle, ClipboardCheck } from "lucide-react";
import { formatPunchTime, formatHours } from "@shared/rules";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Employee, Site as BaseSite, Punch, Company, Job } from "@shared/schema";
import { Link } from "wouter";

type WeeklySummary = {
  weekStart: string;
  weekEnd: string;
  dailyBreakdown: { day: string; date: string; hours: number }[];
  totalHours: number;
  alreadyCertified: boolean;
};

// Extend Site type to include authMethod from company
type Site = BaseSite & {
  authMethod?: "pin" | "face_recognition";
};

export default function KioskPage() {
  const [pin, setPin] = useState("");
  const [siteId] = useState(1); // Default site for MVP
  const [verifiedEmployee, setVerifiedEmployee] = useState<Employee | null>(null);
  const [showAdminChoice, setShowAdminChoice] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showCertification, setShowCertification] = useState(false);
  const [certificationChecked, setCertificationChecked] = useState(false);
  const [kioskToken, setKioskToken] = useState("");
  const [lastPunchType, setLastPunchType] = useState<"IN" | "OUT" | null>(null);
  const [capturedFaceImage, setCapturedFaceImage] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: string; lng: string } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { toast } = useToast();

  // Fetch site info
  const { data: site } = useQuery<Site>({
    queryKey: [`/api/sites/${siteId}`],
    enabled: !!siteId,
  });

  // Fetch company settings to get job tracking mode
  const { data: company } = useQuery<Company>({
    queryKey: ["/api/admin/company/settings"],
  });

  // Fetch active jobs ONLY after employee verification (uses verified employee's siteId)
  const { data: activeJobs = [], isLoading: jobsLoading } = useQuery<Job[]>({
    queryKey: ["/api/kiosk/jobs", verifiedEmployee?.siteId],
    queryFn: async () => {
      if (!verifiedEmployee) return [];
      const response = await fetch(`/api/kiosk/jobs?siteId=${verifiedEmployee.siteId}`);
      if (!response.ok) throw new Error("Failed to fetch jobs");
      return response.json();
    },
    enabled: !!verifiedEmployee && company?.jobTrackingMode !== "none",
  });

  // Fetch employee status after verification
  const { data: employeeStatus } = useQuery<{ currentlyIn: boolean; lastPunch: Punch | null }>({
    queryKey: [`/api/employees/${verifiedEmployee?.id}/status`],
    enabled: !!verifiedEmployee,
  });

  // Determine auth method (default to "pin" if not specified)
  const authMethod = site?.authMethod || "pin";

  // PIN verification mutation
  const verifyPinMutation = useMutation({
    mutationFn: async (pinValue: string) => {
      const response = await apiRequest("POST", "/api/kiosk/verify-pin", {
        pin: pinValue,
        siteId,
      });
      return await response.json();
    },
    onSuccess: (data: { employee: Employee; kioskToken?: string }) => {
      setVerifiedEmployee(data.employee);
      if (data.kioskToken) setKioskToken(data.kioskToken);
      queryClient.invalidateQueries({ queryKey: [`/api/employees/${data.employee.id}/status`] });
      
      // Check if employee is admin - if so, show choice screen
      if (data.employee.role === "admin" || data.employee.role === "payroll_admin") {
        setShowAdminChoice(true);
      }
    },
    onError: (error: any) => {
      // Check if this is a maintenance mode error (503)
      if (error?.message?.toLowerCase().includes("maintenance")) {
        toast({
          title: "System Maintenance",
          description: error.message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Invalid PIN",
          description: "Please try again",
          variant: "destructive",
        });
      }
      setPin("");
    },
  });

  // Face recognition verification mutation
  const verifyFaceMutation = useMutation({
    mutationFn: async (faceImageData: string) => {
      const response = await apiRequest("POST", "/api/kiosk/verify-face", {
        faceImageData,
        siteId,
      });
      return await response.json();
    },
    onSuccess: (data: { employee: Employee; kioskToken?: string }) => {
      setVerifiedEmployee(data.employee);
      if (data.kioskToken) setKioskToken(data.kioskToken);
      queryClient.invalidateQueries({ queryKey: [`/api/employees/${data.employee.id}/status`] });
      stopCamera(); // Stop camera after successful verification
      
      // Check if employee is admin - if so, show choice screen
      if (data.employee.role === "admin" || data.employee.role === "payroll_admin") {
        setShowAdminChoice(true);
      }
    },
    onError: (error: any) => {
      // Check if this is a maintenance mode error (503)
      if (error?.message?.toLowerCase().includes("maintenance")) {
        toast({
          title: "System Maintenance",
          description: error.message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Face Not Recognized",
          description: "Please try again",
          variant: "destructive",
        });
      }
      setCapturedFaceImage(null);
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

  // Start camera for face recognition mode
  const startCamera = async () => {
    try {
      setCameraError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 },
        audio: false,
      });
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (error: any) {
      console.error("Camera error:", error);
      setCameraError(error.message || "Camera access denied");
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
  };

  // Capture photo from video stream
  const capturePhoto = (): string | null => {
    if (!videoRef.current || !canvasRef.current) return null;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    
    if (!context) return null;
    
    // Set canvas dimensions to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    // Draw current video frame to canvas
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Convert to base64 JPEG (smaller file size than PNG)
    return canvas.toDataURL("image/jpeg", 0.8);
  };

  // Start camera for face recognition mode (entry screen)
  useEffect(() => {
    if (authMethod === "face_recognition" && !verifiedEmployee && !showSuccess) {
      startCamera();
    } else {
      stopCamera();
    }
    
    return () => stopCamera();
  }, [authMethod, verifiedEmployee, showSuccess]);

  // Job switching mutation (Option B: job_switching mode)
  const switchJobMutation = useMutation({
    mutationFn: async (newJobId: number | null) => {
      if (!verifiedEmployee) throw new Error("No employee verified");
      
      const payload: any = {
        employeeId: verifiedEmployee.id,
        siteId,
        jobId: newJobId,
      };
      
      // Add authentication data based on method
      if (authMethod === "pin") {
        payload.pin = pin;
      } else if (authMethod === "face_recognition" && capturedFaceImage) {
        payload.faceImageData = capturedFaceImage;
      }
      
      const response = await apiRequest("POST", "/api/kiosk/switch-job", payload);
      return await response.json();
    },
    onSuccess: () => {
      toast({
        title: "Job Switched",
        description: "You are now working on a different job.",
      });
      if (verifiedEmployee) {
        queryClient.invalidateQueries({ queryKey: [`/api/employees/${verifiedEmployee.id}/status`] });
      }
      setSelectedJobId(null);
    },
    onError: (error: any) => {
      toast({
        title: "Job Switch Failed",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  // Check if today is Friday
  const isFriday = (() => {
    const tz = "America/New_York";
    const now = new Date();
    const dayFormatter = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
    });
    return dayFormatter.format(now) === "Fri";
  })();

  // Fetch weekly summary for certification
  const { data: kioskWeeklySummary, isLoading: isLoadingKioskSummary } = useQuery<WeeklySummary>({
    queryKey: ["/api/kiosk/weekly-summary", verifiedEmployee?.id],
    queryFn: async () => {
      if (!verifiedEmployee) throw new Error("No employee");
      const response = await apiRequest("POST", "/api/kiosk/weekly-summary", {
        employeeId: verifiedEmployee.id,
        kioskToken,
      });
      if (!response.ok) throw new Error("Failed to fetch");
      return response.json();
    },
    enabled: showCertification && !!verifiedEmployee && !!kioskToken,
  });

  // Kiosk certification mutation
  const kioskCertifyMutation = useMutation({
    mutationFn: async () => {
      if (!verifiedEmployee) throw new Error("No employee verified");
      const response = await apiRequest("POST", "/api/kiosk/certify-week", {
        employeeId: verifiedEmployee.id,
        kioskToken,
      });
      return await response.json();
    },
    onSuccess: () => {
      setShowCertification(false);
      setCertificationChecked(false);
      punchMutation.mutate("OUT");
    },
    onError: (error: any) => {
      toast({
        title: "Certification Failed",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  // Punch mutation
  const punchMutation = useMutation({
    mutationFn: async (type: "IN" | "OUT") => {
      if (!verifiedEmployee) throw new Error("No employee verified");
      
      // Check if location is required but not available
      if (site?.geofenceType !== "none" && !location) {
        throw new Error("Location is required for this site. Please enable location services.");
      }

      // Check if job selection is required (Option A: select_at_punch mode)
      if (company?.jobTrackingMode === "select_at_punch" && !selectedJobId) {
        throw new Error("Please select a job before clocking in/out.");
      }
      
      // Build request payload based on auth method
      const payload: any = {
        employeeId: verifiedEmployee.id,
        siteId,
        type,
        lat: location?.lat,
        lng: location?.lng,
        jobId: selectedJobId,
      };
      
      // Add authentication data based on method
      if (authMethod === "pin") {
        payload.pin = pin;
      } else if (authMethod === "face_recognition" && capturedFaceImage) {
        payload.faceImageData = capturedFaceImage;
      }
      
      const response = await apiRequest("POST", "/api/kiosk/punch", payload);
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

  const handleCaptureFace = () => {
    const faceImage = capturePhoto();
    if (faceImage) {
      setCapturedFaceImage(faceImage);
      verifyFaceMutation.mutate(faceImage);
    } else {
      toast({
        title: "Camera Error",
        description: "Unable to capture photo. Please try again.",
        variant: "destructive",
      });
    }
  };

  const resetKiosk = () => {
    setPin("");
    setKioskToken("");
    setVerifiedEmployee(null);
    setShowSuccess(false);
    setShowCertification(false);
    setCertificationChecked(false);
    setLastPunchType(null);
    setCapturedFaceImage(null);
    setSelectedJobId(null);
    setShowAdminChoice(false);
    stopCamera();
  };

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
    if (type === "OUT" && isFriday && employeeStatus?.currentlyIn) {
      setShowCertification(true);
      setCertificationChecked(false);
      return;
    }
    punchMutation.mutate(type);
  };

  // Weekly certification screen for kiosk
  if (showCertification && verifiedEmployee) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-lg">
          <CardHeader className="text-center">
            <CardTitle className="flex items-center justify-center gap-2 text-xl">
              <ClipboardCheck className="h-6 w-6" />
              Weekly Hours Certification
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {verifiedEmployee.firstName} {verifiedEmployee.lastName} — Please review and certify your hours.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoadingKioskSummary ? (
              <div className="py-8 text-center text-muted-foreground">Loading weekly summary...</div>
            ) : kioskWeeklySummary ? (
              <>
                <div className="text-sm text-muted-foreground text-center">
                  Week of {new Date(kioskWeeklySummary.weekStart).toLocaleDateString()} - {new Date(kioskWeeklySummary.weekEnd).toLocaleDateString()}
                </div>

                <div className="rounded-lg border">
                  {kioskWeeklySummary.dailyBreakdown.map((day, i) => (
                    <div
                      key={day.date}
                      className={`flex items-center justify-between gap-4 px-4 py-3 ${
                        i < kioskWeeklySummary.dailyBreakdown.length - 1 ? "border-b" : ""
                      }`}
                      data-testid={`kiosk-cert-day-${day.day.toLowerCase()}`}
                    >
                      <span className="text-sm font-medium">{day.day}</span>
                      <span className="text-sm text-muted-foreground">
                        {new Date(day.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </span>
                      <span className="text-sm font-mono font-semibold ml-auto">
                        {formatHours(day.hours)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg bg-muted">
                  <span className="font-semibold text-lg">Total</span>
                  <span className="text-2xl font-bold font-mono" data-testid="text-kiosk-cert-total">
                    {formatHours(kioskWeeklySummary.totalHours)}
                  </span>
                </div>

                <div className="flex items-start gap-3 pt-2">
                  <Checkbox
                    id="kiosk-certify-hours"
                    checked={certificationChecked}
                    onCheckedChange={(checked) => setCertificationChecked(checked === true)}
                    data-testid="checkbox-kiosk-certify"
                  />
                  <label htmlFor="kiosk-certify-hours" className="text-sm leading-relaxed cursor-pointer">
                    I certify that the weekly hours shown above are accurate and complete to the best of my knowledge.
                  </label>
                </div>

                <div className="flex gap-3 pt-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      setShowCertification(false);
                      setCertificationChecked(false);
                    }}
                    data-testid="button-kiosk-cancel-cert"
                  >
                    Cancel
                  </Button>
                  <Button
                    className="flex-1"
                    disabled={!certificationChecked || kioskCertifyMutation.isPending}
                    onClick={() => kioskCertifyMutation.mutate()}
                    data-testid="button-kiosk-confirm-cert"
                  >
                    {kioskCertifyMutation.isPending ? "Certifying..." : "Certify & Clock Out"}
                  </Button>
                </div>
              </>
            ) : (
              <div className="py-8 text-center text-muted-foreground">Unable to load weekly summary.</div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // Success confirmation screen
  if (showSuccess && lastPunchType) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-xl">
          <CardContent className="pt-12 pb-12 text-center">
            {/* Photo thumbnail for face recognition */}
            {capturedFaceImage && authMethod === "face_recognition" && (
              <div className="flex justify-center mb-6">
                <img
                  src={capturedFaceImage}
                  alt="Punch photo"
                  className="w-32 h-32 rounded-full object-cover border-4 border-primary"
                  data-testid="img-punch-photo"
                />
              </div>
            )}
            
            {(!capturedFaceImage || authMethod === "pin") && (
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
            )}
            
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

  // Admin choice screen (for admin users after verification)
  if (showAdminChoice && verifiedEmployee) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <Card className="shadow-xl">
            <CardHeader className="text-center pb-6">
              <div className="flex justify-center mb-4">
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8 text-primary" />
                </div>
              </div>
              <CardTitle className="text-2xl font-bold">Welcome, {verifiedEmployee.displayName}</CardTitle>
              <p className="text-muted-foreground mt-2">
                Choose an option to continue
              </p>
            </CardHeader>
            
            <CardContent className="space-y-4">
              {/* Clock In/Out Option */}
              <Button
                size="lg"
                variant="default"
                className="w-full h-20 text-xl font-semibold"
                onClick={() => setShowAdminChoice(false)}
                data-testid="button-choose-kiosk"
              >
                <Clock className="mr-3 h-6 w-6" />
                Clock In / Out
              </Button>
              
              {/* Admin Panel Option */}
              <Button
                size="lg"
                variant="outline"
                className="w-full h-20 text-xl font-semibold"
                onClick={() => {
                  // Store admin info in localStorage for UI purposes
                  // (Backend session was already created during PIN verification)
                  localStorage.setItem("admin", JSON.stringify({
                    id: verifiedEmployee.id,
                    displayName: verifiedEmployee.displayName,
                    email: verifiedEmployee.email,
                    role: verifiedEmployee.role,
                  }));
                  // Navigate to admin panel
                  window.location.href = "/admin/employees";
                }}
                data-testid="button-choose-admin"
              >
                <svg className="mr-3 h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                Admin Panel
              </Button>
              
              {/* Different User Button */}
              <Button
                variant="ghost"
                size="sm"
                className="w-full mt-4"
                onClick={resetKiosk}
                data-testid="button-different-user"
              >
                Different User
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Clock in/out screen (after verification)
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

          {/* Job Selection (Option A: select_at_punch) */}
          {company?.jobTrackingMode === "select_at_punch" && activeJobs.length > 0 && (
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5 text-primary" />
                    <label className="text-sm font-medium">Select Job</label>
                  </div>
                  <Select 
                    value={selectedJobId?.toString() || "none"} 
                    onValueChange={(value) => setSelectedJobId(value === "none" ? null : Number(value))}
                  >
                    <SelectTrigger data-testid="select-job">
                      <SelectValue placeholder="Choose a job" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Job Selected</SelectItem>
                      {activeJobs.map((job) => (
                        <SelectItem key={job.id} value={job.id.toString()}>
                          {job.name} {job.code && `(${job.code})`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Job Switching (Option B: job_switching) - Only when clocked in */}
          {company?.jobTrackingMode === "job_switching" && currentlyIn && activeJobs.length > 0 && (
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-5 w-5 text-primary" />
                    <label className="text-sm font-medium">Switch Job</label>
                  </div>
                  <Select 
                    value={selectedJobId?.toString() || "none"} 
                    onValueChange={(value) => setSelectedJobId(value === "none" ? null : Number(value))}
                  >
                    <SelectTrigger data-testid="select-switch-job">
                      <SelectValue placeholder="Choose a new job" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Job</SelectItem>
                      {activeJobs.map((job) => (
                        <SelectItem key={job.id} value={job.id.toString()}>
                          {job.name} {job.code && `(${job.code})`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedJobId !== null && (
                    <Button
                      className="w-full"
                      onClick={() => switchJobMutation.mutate(selectedJobId)}
                      disabled={switchJobMutation.isPending}
                      data-testid="button-switch-job"
                    >
                      <Briefcase className="mr-2 h-4 w-4" />
                      {switchJobMutation.isPending ? "Switching..." : "Switch to This Job"}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Clock in/out buttons */}
          <div className="grid grid-cols-1 gap-4">
            <Button
              size="lg"
              variant={currentlyIn ? "secondary" : "default"}
              className="h-24 text-2xl font-semibold"
              onClick={() => handlePunch("IN")}
              disabled={currentlyIn || punchMutation.isPending || (company?.jobTrackingMode !== "none" && jobsLoading)}
              data-testid="button-clock-in"
            >
              <Clock className="mr-3 h-8 w-8" />
              {jobsLoading ? "Loading Jobs..." : "Clock In"}
            </Button>
            
            <Button
              size="lg"
              variant={!currentlyIn ? "secondary" : "destructive"}
              className="h-24 text-2xl font-semibold"
              onClick={() => handlePunch("OUT")}
              disabled={!currentlyIn || punchMutation.isPending || (company?.jobTrackingMode !== "none" && jobsLoading)}
              data-testid="button-clock-out"
            >
              <Clock className="mr-3 h-8 w-8" />
              {jobsLoading ? "Loading Jobs..." : "Clock Out"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Face Recognition entry screen
  if (authMethod === "face_recognition") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <Card className="shadow-xl">
            <CardHeader className="text-center pb-6">
              <div className="flex justify-center mb-4">
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <ScanFace className="h-8 w-8 text-primary" />
                </div>
              </div>
              <CardTitle className="text-3xl font-bold">TimeClock</CardTitle>
              <p className="text-muted-foreground mt-2" data-testid="text-site-display">
                {site?.name || "Kiosk"}
              </p>
            </CardHeader>
            
            <CardContent className="space-y-6">
              {/* Instructions */}
              <div className="text-center">
                <p className="text-sm font-medium text-muted-foreground mb-3">
                  Position your face in the camera
                </p>
              </div>

              {/* Camera preview */}
              <div className="relative rounded-lg overflow-hidden bg-muted">
                {cameraStream ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-64 object-cover"
                      data-testid="video-camera-preview"
                    />
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-48 h-48 border-4 border-primary rounded-full opacity-50" />
                    </div>
                    <div className="absolute top-2 right-2">
                      <div className="bg-primary/90 text-primary-foreground px-2 py-1 rounded text-xs font-medium flex items-center gap-1">
                        <Camera className="h-3 w-3" />
                        Camera Active
                      </div>
                    </div>
                  </>
                ) : cameraError ? (
                  <div className="flex flex-col items-center justify-center h-64 gap-3">
                    <AlertCircle className="h-8 w-8 text-destructive" />
                    <div className="text-center px-4">
                      <p className="text-sm font-medium text-destructive">Camera Unavailable</p>
                      <p className="text-xs text-muted-foreground mt-1" data-testid="text-camera-error">
                        {cameraError}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={startCamera}
                      data-testid="button-retry-camera"
                    >
                      <RotateCw className="h-4 w-4 mr-2" />
                      Retry Camera
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-64 gap-2">
                    <Camera className="h-6 w-6 text-muted-foreground animate-pulse" />
                    <p className="text-sm text-muted-foreground">Starting camera...</p>
                  </div>
                )}
              </div>

              {/* Hidden canvas for photo capture */}
              <canvas ref={canvasRef} className="hidden" />

              {/* Capture button */}
              <Button
                size="lg"
                className="w-full h-16 text-xl font-semibold"
                onClick={handleCaptureFace}
                disabled={!cameraStream || verifyFaceMutation.isPending}
                data-testid="button-capture-face"
              >
                <ScanFace className="mr-3 h-6 w-6" />
                {verifyFaceMutation.isPending ? "Verifying..." : "Scan Face"}
              </Button>

              {verifyFaceMutation.isPending && (
                <p className="text-center text-sm text-muted-foreground" data-testid="text-verifying">
                  Verifying face...
                </p>
              )}
            </CardContent>
          </Card>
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
              <div className="flex justify-center gap-3" data-testid="pin-display">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-4 w-4 rounded-full border-2 border-primary transition-colors"
                    style={{
                      backgroundColor: i < pin.length ? "hsl(var(--primary))" : "transparent",
                    }}
                  />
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
                  className="h-16 text-2xl font-semibold hover-elevate active-elevate-2 shadow-md bg-gradient-to-b from-background to-muted/30 border-b-2 active:shadow-sm active:translate-y-px"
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
                className="h-16 hover-elevate active-elevate-2 shadow-md bg-gradient-to-b from-background to-muted/30 border-b-2 active:shadow-sm active:translate-y-px"
                onClick={handleClear}
                disabled={verifyPinMutation.isPending}
                data-testid="button-clear"
              >
                <XCircle className="h-6 w-6" />
              </Button>
              
              <Button
                variant="outline"
                size="lg"
                className="h-16 text-2xl font-semibold hover-elevate active-elevate-2 shadow-md bg-gradient-to-b from-background to-muted/30 border-b-2 active:shadow-sm active:translate-y-px"
                onClick={() => handleNumberClick("0")}
                disabled={verifyPinMutation.isPending}
                data-testid="button-pin-0"
              >
                0
              </Button>
              
              <Button
                variant="outline"
                size="lg"
                className="h-16 hover-elevate active-elevate-2 shadow-md bg-gradient-to-b from-background to-muted/30 border-b-2 active:shadow-sm active:translate-y-px"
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

        {/* Dev Quick Links */}
        <div className="mt-4 flex gap-2 justify-center">
          <Link href="/admin/login">
            <Button variant="outline" size="sm" data-testid="link-admin-login">
              <KeyRound className="h-4 w-4 mr-2" />
              Admin Login
            </Button>
          </Link>
          <Link href="/">
            <Button variant="outline" size="sm" data-testid="link-employee-login">
              <UserCircle className="h-4 w-4 mr-2" />
              Employee Login
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
