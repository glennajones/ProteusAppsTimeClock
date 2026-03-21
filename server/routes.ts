import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import bcrypt from "bcrypt";
import { roundPunch, hasOpenShift, validatePunchSequence, validateGeofence, getWeekRange } from "@shared/rules";
import { punchRequestSchema, pinVerificationSchema, type Punch, updatePayRateSchema, activateLicenseSchema, createApiKeySchema, updateApiIntegrationPayRatesSchema } from "@shared/schema";
import { validateLicenseKey, isFeatureEnabled } from "@shared/licensing";
import crypto from "crypto";
import { emitPunchEvent, emitJobSwitchEvent, emitPunchEditedEvent } from "./event-emitter";
import { requireProteusAuth } from "./trust-boundary";

const kioskVerificationTokens = new Map<string, { employeeId: number; expiresAt: number }>();

function generateKioskToken(employeeId: number): string {
  const token = crypto.randomBytes(32).toString("hex");
  kioskVerificationTokens.set(token, {
    employeeId,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });
  for (const [k, v] of kioskVerificationTokens) {
    if (v.expiresAt < Date.now()) kioskVerificationTokens.delete(k);
  }
  return token;
}

function validateKioskToken(token: string, employeeId: number): boolean {
  const entry = kioskVerificationTokens.get(token);
  if (!entry) return false;
  if (entry.expiresAt < Date.now()) {
    kioskVerificationTokens.delete(token);
    return false;
  }
  return entry.employeeId === employeeId;
}

// Authentication middleware for admin routes
function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.adminId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  next();
}

// Authentication middleware for payroll admin or admin routes
function requirePayrollAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.adminId) {
    return res.status(401).json({ message: "Authentication required" });
  }
  if (req.session.adminRole !== "admin" && req.session.adminRole !== "payroll_admin") {
    return res.status(403).json({ message: "Insufficient permissions. Payroll admin access required." });
  }
  next();
}

/**
 * Simple face image comparison for basic face recognition
 * Returns similarity score between 0 and 1
 * In production, this would use Azure Face API or similar service
 */
function compareFaceImages(liveImage: string, templateImage: string): number {
  // Simple implementation: compare image data lengths and prefixes
  // This is a placeholder for real face recognition
  // Real implementation would:
  // 1. Decode base64 images
  // 2. Extract facial features using ML model
  // 3. Compare feature vectors
  // 4. Return confidence score
  
  if (liveImage === templateImage) {
    return 1.0; // Exact match (for testing)
  }
  
  // For now, return a mock score based on image similarity
  // In real implementation, integrate with Azure Face API
  const livePrefix = liveImage.substring(0, 100);
  const templatePrefix = templateImage.substring(0, 100);
  
  if (livePrefix === templatePrefix) {
    return 0.9; // High similarity
  }
  
  return 0.5; // Default medium similarity for testing
}

export async function registerRoutes(app: Express): Promise<Server> {
  // POST /api/kiosk/verify-pin - Verify employee PIN
  app.post("/api/kiosk/verify-pin", async (req, res) => {
    try {
      const { pin, siteId } = pinVerificationSchema.parse(req.body);

      // Get site to find company
      const site = await storage.getSite(siteId);
      if (!site) {
        return res.status(404).json({ message: "Site not found" });
      }

      // Check maintenance mode (but allow admin override after verification)
      const settings = await storage.getSystemSettings(site.companyId);
      
      // Get all active employees for this company
      const activeEmployees = await storage.getActiveEmployees(site.companyId);

      // Find employee with matching PIN
      let matchedEmployee = null;
      for (const employee of activeEmployees) {
        const isMatch = await bcrypt.compare(pin, employee.pinHash);
        if (isMatch) {
          matchedEmployee = employee;
          break;
        }
      }

      if (!matchedEmployee) {
        return res.status(401).json({ message: "Invalid PIN" });
      }

      // Check maintenance mode - block non-admin users
      if (settings && settings.maintenanceMode) {
        if (matchedEmployee.role !== "admin" && matchedEmployee.role !== "payroll_admin") {
          return res.status(503).json({ 
            message: settings.maintenanceModeMessage || "System is currently under maintenance. Please try again later.",
            maintenanceMode: true
          });
        }
      }

      // If employee is admin, also create admin session for seamless admin panel access
      if (matchedEmployee.role === "admin" || matchedEmployee.role === "payroll_admin") {
        req.session.adminId = matchedEmployee.id;
        req.session.adminRole = matchedEmployee.role;
      }

      const kioskToken = generateKioskToken(matchedEmployee.id);
      res.json({ employee: matchedEmployee, kioskToken });
    } catch (error: any) {
      console.error("PIN verification error:", error);
      res.status(400).json({ message: error.message || "Verification failed" });
    }
  });

  // POST /api/kiosk/verify-face - Verify employee by face recognition
  app.post("/api/kiosk/verify-face", async (req, res) => {
    try {
      const { faceImageData, siteId } = req.body;

      if (!faceImageData) {
        return res.status(400).json({ message: "Face image is required" });
      }

      if (!siteId) {
        return res.status(400).json({ message: "Site ID is required" });
      }

      // Get site to find company
      const site = await storage.getSite(siteId);
      if (!site) {
        return res.status(404).json({ message: "Site not found" });
      }

      // Check maintenance mode (but allow admin override after verification)
      const settings = await storage.getSystemSettings(site.companyId);

      // Get all active employees for this company
      const activeEmployees = await storage.getActiveEmployees(site.companyId);

      // Find employee with matching face
      let matchedEmployee = null;
      let highestScore = 0;

      for (const employee of activeEmployees) {
        if (!employee.faceTemplateUrl) {
          continue; // Skip employees not enrolled for face recognition
        }

        const similarityScore = compareFaceImages(faceImageData, employee.faceTemplateUrl);
        
        if (similarityScore > highestScore && similarityScore >= 0.8) {
          highestScore = similarityScore;
          matchedEmployee = employee;
        }
      }

      if (!matchedEmployee) {
        return res.status(401).json({ message: "Face not recognized. Please try again or contact admin." });
      }

      // Check maintenance mode - block non-admin users
      if (settings && settings.maintenanceMode) {
        if (matchedEmployee.role !== "admin" && matchedEmployee.role !== "payroll_admin") {
          return res.status(503).json({ 
            message: settings.maintenanceModeMessage || "System is currently under maintenance. Please try again later.",
            maintenanceMode: true
          });
        }
      }

      // If employee is admin, also create admin session for seamless admin panel access
      if (matchedEmployee.role === "admin" || matchedEmployee.role === "payroll_admin") {
        req.session.adminId = matchedEmployee.id;
        req.session.adminRole = matchedEmployee.role;
      }

      const kioskToken = generateKioskToken(matchedEmployee.id);
      res.json({ employee: matchedEmployee, kioskToken });
    } catch (error: any) {
      console.error("Face verification error:", error);
      res.status(400).json({ message: error.message || "Verification failed" });
    }
  });

  // POST /api/kiosk/punch - Record a punch
  app.post("/api/kiosk/punch", async (req, res) => {
    try {
      const { employeeId, siteId, type, pin, faceImageData, deviceId, lat, lng, jobId } = punchRequestSchema.parse(req.body);

      // Verify employee exists and is active
      const employee = await storage.getEmployee(employeeId);
      if (!employee || !employee.active) {
        return res.status(404).json({ message: "Employee not found or inactive" });
      }

      // Get site and company to check auth method
      const site = await storage.getSite(siteId);
      if (!site) {
        return res.status(404).json({ message: "Site not found" });
      }

      const company = await storage.getCompany(site.companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }

      // Verify authentication based on company's auth method
      if (company.authMethod === "pin") {
        if (!pin) {
          return res.status(400).json({ message: "PIN is required for this company" });
        }
        const isPinValid = await bcrypt.compare(pin, employee.pinHash);
        if (!isPinValid) {
          return res.status(401).json({ message: "Invalid PIN" });
        }
      } else if (company.authMethod === "face_recognition") {
        if (!faceImageData) {
          return res.status(400).json({ message: "Face image is required for this company" });
        }
        if (!employee.faceTemplateUrl) {
          return res.status(400).json({ message: "Employee not enrolled for face recognition" });
        }
        // Simple face matching - compare image data similarity
        // In production, this would use Azure Face API or similar
        const similarityScore = compareFaceImages(faceImageData, employee.faceTemplateUrl);
        if (similarityScore < 0.8) { // 80% similarity threshold
          return res.status(401).json({ message: "Face not recognized. Please try again or contact admin." });
        }
      }

      // Validate geofence if coordinates provided
      if (lat && lng) {
        const geofenceValidation = validateGeofence(
          parseFloat(lat),
          parseFloat(lng),
          site.geofenceType,
          site.geofenceCenter,
          site.geofenceRadiusM,
          site.geofencePolygon
        );

        if (!geofenceValidation.valid) {
          return res.status(403).json({ message: geofenceValidation.error });
        }
      } else if (site.geofenceType !== "none") {
        // If geofence is configured but no coordinates provided, reject
        return res.status(400).json({ message: "Location is required for this site" });
      }

      // Get last punches to check current status
      const recentPunches = await storage.getPunchesByEmployee(employeeId, 1);
      const currentlyIn = hasOpenShift(recentPunches);

      // Validate punch sequence
      const validation = validatePunchSequence(currentlyIn, type);
      if (!validation.valid) {
        return res.status(400).json({ message: validation.error });
      }

      if (type === "OUT" && company.requireWeeklyCertification) {
        const tz = "America/New_York";
        const punchNow = new Date();
        const dayFormatter = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" });
        const dayName = dayFormatter.format(punchNow);
        if (dayName === "Fri") {
          const weekRange = getWeekRange(company.weekStartDay, tz);
          const existingCert = await storage.getWeeklyCertification(employeeId, weekRange.start);
          if (!existingCert) {
            return res.status(403).json({ message: "Weekly hours certification required before clocking out on Friday.", requiresCertification: true });
          }
        }
      }

      // Create punch with rounded timestamp
      const now = new Date();
      const roundedTime = roundPunch(now);

      // Ensure deviceId is present
      const finalDeviceId = deviceId || "kiosk-default";

      // Debug visibility
      console.log("[TIMECLOCK] Kiosk punch received:", {
        employeeId,
        type,
        siteId,
        finalDeviceId,
        time: new Date().toISOString()
      });

      const punch = await storage.createPunch({
        employeeId,
        siteId,
        type,
        at: roundedTime,
        deviceId: finalDeviceId,
        lat,
        lng,
        jobId: jobId ?? null,
      });

      // Emit PUNCH_RECORDED event to EPOCH after successful punch
      emitPunchEvent(punch, employee).catch(err => {
        console.error("Failed to emit punch event:", err);
      });

      res.json({ punch });
    } catch (error: any) {
      console.error("Punch error:", error);
      res.status(400).json({ message: error.message || "Punch failed" });
    }
  });

  // GET /api/kiosk/jobs - Get active jobs for a specific site (public endpoint for kiosk/employee portal)
  app.get("/api/kiosk/jobs", async (req, res) => {
    try {
      const siteId = parseInt(req.query.siteId as string);
      
      if (!siteId || isNaN(siteId)) {
        return res.status(400).json({ message: "siteId query parameter is required" });
      }
      
      // Get site to determine companyId
      const site = await storage.getSite(siteId);
      if (!site) {
        return res.status(404).json({ message: "Site not found" });
      }
      
      // Get all jobs for this company
      const companyJobs = await storage.getJobsByCompany(site.companyId);
      
      // Filter to only active jobs for kiosk use
      const activeJobs = companyJobs.filter((job: any) => job.active);
      
      // Return as array (not wrapped in object) for kiosk compatibility
      res.json(activeJobs);
    } catch (error: any) {
      console.error("Get kiosk jobs error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch jobs" });
    }
  });

  // POST /api/kiosk/switch-job - Switch job while clocked in (Option B: job_switching mode)
  app.post("/api/kiosk/switch-job", async (req, res) => {
    try {
      const { employeeId, siteId, jobId, pin, faceImageData } = req.body;

      // Verify employee exists and is active
      const employee = await storage.getEmployee(employeeId);
      if (!employee || !employee.active) {
        return res.status(404).json({ message: "Employee not found or inactive" });
      }

      // Get site and company
      const site = await storage.getSite(siteId);
      if (!site) {
        return res.status(404).json({ message: "Site not found" });
      }

      const company = await storage.getCompany(site.companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }

      // Verify job tracking mode is job_switching
      if (company.jobTrackingMode !== "job_switching") {
        return res.status(400).json({ message: "Job switching is not enabled for this company" });
      }

      // Verify authentication
      if (company.authMethod === "pin") {
        if (!pin) {
          return res.status(400).json({ message: "PIN is required" });
        }
        const isPinValid = await bcrypt.compare(pin, employee.pinHash);
        if (!isPinValid) {
          return res.status(401).json({ message: "Invalid PIN" });
        }
      } else if (company.authMethod === "face_recognition") {
        if (!faceImageData) {
          return res.status(400).json({ message: "Face image is required" });
        }
        if (!employee.faceTemplateUrl) {
          return res.status(400).json({ message: "Employee not enrolled for face recognition" });
        }
        const similarityScore = compareFaceImages(faceImageData, employee.faceTemplateUrl);
        if (similarityScore < 0.8) {
          return res.status(401).json({ message: "Face not recognized" });
        }
      }

      // Check if employee is currently clocked in
      const recentPunches = await storage.getPunchesByEmployee(employeeId, 1);
      const currentlyIn = hasOpenShift(recentPunches);

      if (!currentlyIn) {
        return res.status(400).json({ message: "You must be clocked in to switch jobs" });
      }

      // Create OUT punch for current job
      const now = new Date();
      const roundedTime = roundPunch(now);
      const lastPunch = recentPunches[0];

      const outPunch = await storage.createPunch({
        employeeId,
        siteId,
        type: "OUT",
        at: roundedTime,
        jobId: lastPunch?.jobId ?? null,
      });

      // Create IN punch for new job
      const inPunch = await storage.createPunch({
        employeeId,
        siteId,
        type: "IN",
        at: roundedTime,
        jobId: jobId ?? null,
      });

      // Emit job switch event to EPOCH
      const fromJob = lastPunch?.jobId ? await storage.getJob(lastPunch.jobId) : null;
      const toJob = jobId ? await storage.getJob(jobId) : null;
      if (toJob) {
        emitJobSwitchEvent(outPunch, inPunch, employee, fromJob || null, toJob).catch(err => {
          console.error("Failed to emit job switch event:", err);
        });
      }

      res.json({ punch: inPunch, message: "Job switched successfully" });
    } catch (error: any) {
      console.error("Job switch error:", error);
      res.status(400).json({ message: error.message || "Job switch failed" });
    }
  });

  // GET /api/employees/:id/status - Get employee current clock status
  app.get("/api/employees/:id/status", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.id);
      const recentPunches = await storage.getPunchesByEmployee(employeeId, 1);
      
      const currentlyIn = hasOpenShift(recentPunches);
      const lastPunch = recentPunches[0] || null;

      res.json({ currentlyIn, lastPunch });
    } catch (error: any) {
      console.error("Status check error:", error);
      res.status(400).json({ message: error.message || "Status check failed" });
    }
  });

  // GET /api/sites/:id - Get site information with company auth method
  app.get("/api/sites/:id", async (req, res) => {
    try {
      const siteId = parseInt(req.params.id);
      const site = await storage.getSite(siteId);
      
      if (!site) {
        return res.status(404).json({ message: "Site not found" });
      }

      // Get company to include auth method
      const company = await storage.getCompany(site.companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }

      res.json({ ...site, authMethod: company.authMethod });
    } catch (error: any) {
      console.error("Site fetch error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch site" });
    }
  });

  // GET /api/employees/:id - Get employee information
  app.get("/api/employees/:id", async (req, res) => {
    try {
      const employeeId = parseInt(req.params.id);
      const employee = await storage.getEmployee(employeeId);
      
      if (!employee) {
        return res.status(404).json({ message: "Employee not found" });
      }

      // Don't send PIN hash to client
      const { pinHash, ...employeeData } = employee;
      res.json(employeeData);
    } catch (error: any) {
      console.error("Employee fetch error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch employee" });
    }
  });

  // === ADMIN ENDPOINTS ===

  // POST /api/admin/login - Admin PIN authentication
  app.post("/api/admin/login", async (req, res) => {
    try {
      const { pin } = req.body;

      if (!pin) {
        return res.status(400).json({ message: "PIN required" });
      }

      // Single-tenant: Get all active employees from the only company
      const companyId = 1;
      const activeEmployees = await storage.getActiveEmployees(companyId);

      // Find employee with matching PIN and admin role
      let matchedAdmin = null;
      for (const employee of activeEmployees) {
        if (employee.role !== "admin" && employee.role !== "payroll_admin") {
          continue; // Skip non-admin employees
        }

        const isMatch = await bcrypt.compare(pin, employee.pinHash);
        if (isMatch) {
          matchedAdmin = employee;
          break;
        }
      }

      if (!matchedAdmin) {
        return res.status(401).json({ message: "Invalid PIN or insufficient permissions" });
      }

      // Create admin session
      req.session.adminId = matchedAdmin.id;
      req.session.adminRole = matchedAdmin.role as "admin" | "payroll_admin";

      // Return admin employee data (without PIN hash and companyId)
      const { pinHash, companyId: _, ...adminData } = matchedAdmin;
      res.json({ admin: adminData });
    } catch (error: any) {
      console.error("Admin login error:", error);
      res.status(400).json({ message: error.message || "Login failed" });
    }
  });

  // POST /api/admin/logout - Admin logout
  app.post("/api/admin/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "Logout failed" });
      }
      res.json({ message: "Logged out successfully" });
    });
  });

  // GET /api/admin/employees - Get all employees for admin
  app.get("/api/admin/employees", requireAdmin, async (req, res) => {
    try {
      // Single-tenant: Get employees from the only company
      const companyId = 1;
      const employees = await storage.getEmployeesByCompany(companyId);
      
      // Remove PIN hashes and companyId from response (single-tenant doesn't need it)
      const employeesData = employees.map(({ pinHash, companyId: _, ...emp }) => emp);
      res.json({ employees: employeesData });
    } catch (error: any) {
      console.error("Fetch employees error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch employees" });
    }
  });

  // POST /api/admin/employees - Create new employee
  app.post("/api/admin/employees", requireAdmin, async (req, res) => {
    try {
      const { displayName, email, pin, role, siteId, faceTemplateUrl, active } = req.body;

      // Validate required fields
      if (!displayName || !email || !pin) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      // Check if email already exists
      const existingEmployee = await storage.getEmployeeByEmail(email);
      if (existingEmployee) {
        return res.status(409).json({ message: "Email already exists" });
      }

      // Hash PIN
      const pinHash = await bcrypt.hash(pin, 10);

      // Create employee - Single-tenant: always use companyId=1
      const employee = await storage.createEmployee({
        companyId: 1,
        displayName,
        email,
        pinHash,
        role: role || "employee",
        siteId: siteId || null,
        faceTemplateUrl: faceTemplateUrl || null,
        active: active !== undefined ? active : true,
      });

      // Return without PIN hash and companyId (single-tenant doesn't need it)
      const { pinHash: _, companyId: __, ...employeeData } = employee;
      res.json({ employee: employeeData });
    } catch (error: any) {
      console.error("Create employee error:", error);
      res.status(400).json({ message: error.message || "Failed to create employee" });
    }
  });

  // PATCH /api/admin/employees/:id - Update employee
  app.patch("/api/admin/employees/:id", requireAdmin, async (req, res) => {
    try {
      const employeeId = parseInt(req.params.id);
      const { displayName, email, pin, role, siteId, faceTemplateUrl, active } = req.body;

      const updateData: any = {};
      
      if (displayName !== undefined) updateData.displayName = displayName;
      if (email !== undefined) updateData.email = email;
      if (role !== undefined) updateData.role = role;
      if (siteId !== undefined) updateData.siteId = siteId;
      if (faceTemplateUrl !== undefined) updateData.faceTemplateUrl = faceTemplateUrl;
      if (active !== undefined) updateData.active = active;
      
      // Hash new PIN if provided
      if (pin) {
        updateData.pinHash = await bcrypt.hash(pin, 10);
      }

      const employee = await storage.updateEmployee(employeeId, updateData);
      
      if (!employee) {
        return res.status(404).json({ message: "Employee not found" });
      }

      // Return without PIN hash and companyId (single-tenant doesn't need it)
      const { pinHash: _, companyId: __, ...employeeData } = employee;
      res.json({ employee: employeeData });
    } catch (error: any) {
      console.error("Update employee error:", error);
      res.status(400).json({ message: error.message || "Failed to update employee" });
    }
  });

  // GET /api/admin/punches - Get punches for admin with optional filters
  app.get("/api/admin/punches", requireAdmin, async (req, res) => {
    try {
      const { employeeId, siteId, limit } = req.query;

      let punches: Punch[] = [];

      if (employeeId) {
        // Get punches for specific employee
        punches = await storage.getPunchesByEmployee(
          parseInt(employeeId as string), 
          limit ? parseInt(limit as string) : 100
        );
      } else if (siteId) {
        // Get punches for specific site
        punches = await storage.getPunchesBySite(
          parseInt(siteId as string),
          limit ? parseInt(limit as string) : 100
        );
      } else {
        // Get all punches for the company
        punches = await storage.getPunchesByCompany(
          1,  // Single-tenant: always use companyId=1
          limit ? parseInt(limit as string) : 100
        );
      }

      res.json({ punches });
    } catch (error: any) {
      console.error("Fetch punches error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch punches" });
    }
  });

  // PUT /api/admin/punches/:id - Update a punch
  app.put("/api/admin/punches/:id", requireAdmin, async (req, res) => {
    try {
      const punchId = parseInt(req.params.id);
      if (isNaN(punchId)) {
        return res.status(400).json({ message: "Invalid punch ID" });
      }

      const { updatePunchSchema } = await import("@shared/schema");
      const validatedData = updatePunchSchema.parse(req.body);

      // Get the existing punch to verify it exists and capture original values
      const existingPunch = await storage.getPunch(punchId);
      if (!existingPunch) {
        return res.status(404).json({ message: "Punch not found" });
      }

      // Build update data
      const updateData: any = {};
      if (validatedData.type !== undefined) updateData.type = validatedData.type;
      if (validatedData.at !== undefined) updateData.at = new Date(validatedData.at);
      if (validatedData.jobId !== undefined) updateData.jobId = validatedData.jobId;

      // Create audit history record BEFORE updating
      await storage.createPunchAuditHistory({
        punchId,
        changedBy: req.session.adminId!,
        originalType: existingPunch.type,
        originalAt: existingPunch.at,
        originalJobId: existingPunch.jobId,
        newType: validatedData.type ?? existingPunch.type,
        newAt: validatedData.at ? new Date(validatedData.at) : existingPunch.at,
        newJobId: validatedData.jobId !== undefined ? validatedData.jobId : existingPunch.jobId,
        reason: validatedData.reason || null,
      });

      // Update the punch
      const updatedPunch = await storage.updatePunch(punchId, updateData);
      
      if (!updatedPunch) {
        return res.status(404).json({ message: "Failed to update punch" });
      }

      // Log the activity
      await storage.createActivityLog({
        companyId: 1,
        employeeId: req.session.adminId!,
        action: "UPDATE_PUNCH",
        entityType: "punches",
        entityId: punchId,
        details: `Updated punch for employee ${existingPunch.employeeId}`,
      });

      // Emit punch edited event to EPOCH
      const employee = await storage.getEmployee(existingPunch.employeeId);
      if (employee) {
        const changes: { field: string; oldValue: string | null; newValue: string | null }[] = [];
        if (validatedData.type !== undefined && validatedData.type !== existingPunch.type) {
          changes.push({ field: "type", oldValue: existingPunch.type, newValue: validatedData.type });
        }
        if (validatedData.at !== undefined && new Date(validatedData.at).toISOString() !== existingPunch.at.toISOString()) {
          changes.push({ field: "at", oldValue: existingPunch.at.toISOString(), newValue: validatedData.at });
        }
        if (validatedData.jobId !== undefined && validatedData.jobId !== existingPunch.jobId) {
          changes.push({ field: "jobId", oldValue: String(existingPunch.jobId), newValue: String(validatedData.jobId) });
        }
        if (changes.length > 0) {
          emitPunchEditedEvent(updatedPunch, employee, req.session.adminId!, changes, validatedData.reason).catch(err => {
            console.error("Failed to emit punch edited event:", err);
          });
        }
      }

      res.json({ punch: updatedPunch });
    } catch (error: any) {
      console.error("Update punch error:", error);
      res.status(400).json({ message: error.message || "Failed to update punch" });
    }
  });

  // GET /api/admin/company/settings - Get company settings
  app.get("/api/admin/company/settings", requireAdmin, async (req, res) => {
    try {
      // Single-tenant: always use companyId=1
      const company = await storage.getCompany(1);
      
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      res.json(company);
    } catch (error: any) {
      console.error("Fetch company settings error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch company settings" });
    }
  });

  // PUT /api/admin/company/settings - Update company settings
  app.put("/api/admin/company/settings", requireAdmin, async (req, res) => {
    try {
      const { payPeriodType, payPeriodStartDate, weekStartDay, jobTrackingMode, requireWeeklyCertification } = req.body;
      
      const updateData: Partial<any> = {};
      
      if (payPeriodType !== undefined) updateData.payPeriodType = payPeriodType;
      if (payPeriodStartDate !== undefined) updateData.payPeriodStartDate = new Date(payPeriodStartDate);
      if (weekStartDay !== undefined) updateData.weekStartDay = parseInt(weekStartDay);
      if (jobTrackingMode !== undefined) updateData.jobTrackingMode = jobTrackingMode;
      if (requireWeeklyCertification !== undefined) updateData.requireWeeklyCertification = requireWeeklyCertification;
      
      // Single-tenant: always use companyId=1
      const company = await storage.updateCompany(1, updateData);
      
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      res.json(company);
    } catch (error: any) {
      console.error("Update company settings error:", error);
      res.status(400).json({ message: error.message || "Failed to update company settings" });
    }
  });

  // GET /api/admin/sites - Get all sites
  app.get("/api/admin/sites", requireAdmin, async (req, res) => {
    try {
      // Single-tenant: always use companyId=1
      const sites = await storage.getSitesByCompany(1);
      res.json({ sites });
    } catch (error: any) {
      console.error("Fetch sites error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch sites" });
    }
  });

  // POST /api/admin/sites - Create new site
  app.post("/api/admin/sites", requireAdmin, async (req, res) => {
    try {
      const { name, tz, address, geofenceType, geofenceCenter, geofenceRadiusM, geofencePolygon } = req.body;
      
      if (!name || !tz) {
        return res.status(400).json({ message: "Name and timezone are required" });
      }
      
      const site = await storage.createSite({
        companyId: 1,
        name,
        tz,
        address: address || null,
        geofenceType: geofenceType || "none",
        geofenceCenter: geofenceCenter || null,
        geofenceRadiusM: geofenceRadiusM || null,
        geofencePolygon: geofencePolygon || null,
      });
      
      res.json({ site });
    } catch (error: any) {
      console.error("Create site error:", error);
      res.status(400).json({ message: error.message || "Failed to create site" });
    }
  });

  // PUT /api/admin/sites/:id - Update site
  app.put("/api/admin/sites/:id", requireAdmin, async (req, res) => {
    try {
      const siteId = parseInt(req.params.id);
      const { name, tz, address, geofenceType, geofenceCenter, geofenceRadiusM, geofencePolygon, active } = req.body;
      
      const updateData: Partial<any> = {};
      
      if (name !== undefined) updateData.name = name;
      if (tz !== undefined) updateData.tz = tz;
      if (address !== undefined) updateData.address = address || null;
      if (geofenceType !== undefined) updateData.geofenceType = geofenceType;
      if (geofenceCenter !== undefined) updateData.geofenceCenter = geofenceCenter || null;
      if (geofenceRadiusM !== undefined) updateData.geofenceRadiusM = geofenceRadiusM || null;
      if (geofencePolygon !== undefined) updateData.geofencePolygon = geofencePolygon || null;
      if (active !== undefined) updateData.active = active;
      
      const site = await storage.updateSite(siteId, updateData);
      
      if (!site) {
        return res.status(404).json({ message: "Site not found" });
      }
      
      res.json({ site });
    } catch (error: any) {
      console.error("Update site error:", error);
      res.status(400).json({ message: error.message || "Failed to update site" });
    }
  });

  // DELETE /api/admin/sites/:id - Delete site
  app.delete("/api/admin/sites/:id", requireAdmin, async (req, res) => {
    try {
      const siteId = parseInt(req.params.id);
      
      // Check if site has any punch history
      const punches = await storage.getPunchesBySite(siteId, 1);
      if (punches.length > 0) {
        return res.status(400).json({ message: "Cannot delete site with punch history" });
      }
      
      // Check if site has any employees assigned
      const employees = await storage.getEmployeesBySite(siteId);
      if (employees.length > 0) {
        return res.status(400).json({ message: "Cannot delete site with assigned employees. Please reassign employees first." });
      }
      
      const deleted = await storage.deleteSite(siteId);
      
      if (!deleted) {
        return res.status(404).json({ message: "Site not found" });
      }
      
      res.json({ message: "Site deleted successfully" });
    } catch (error: any) {
      console.error("Delete site error:", error);
      res.status(400).json({ message: error.message || "Failed to delete site" });
    }
  });

  // ==================== ADMIN JOBS ROUTES ====================

  // GET /api/admin/jobs - Get all jobs for company
  app.get("/api/admin/jobs", requireAdmin, async (req, res) => {
    try {
      const companyId = 1; // Single-tenant
      const jobs = await storage.getJobsByCompany(companyId);
      
      // Log activity
      await storage.createActivityLog({
        companyId,
        employeeId: req.session.adminId!,
        action: "VIEW_JOBS",
        entityType: "jobs",
      });
      
      res.json({ jobs });
    } catch (error: any) {
      console.error("Fetch jobs error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch jobs" });
    }
  });

  // POST /api/admin/jobs - Create new job
  app.post("/api/admin/jobs", requireAdmin, async (req, res) => {
    try {
      const { name, code } = req.body;
      
      if (!name) {
        return res.status(400).json({ message: "Job name is required" });
      }
      
      const job = await storage.createJob({
        companyId: 1, // Single-tenant
        name,
        code: code || null,
        active: true,
      });
      
      // Log activity
      await storage.createActivityLog({
        companyId: 1,
        employeeId: req.session.adminId!,
        action: "CREATE_JOB",
        entityType: "jobs",
        entityId: job.id,
        details: `Created job: ${name}`,
      });
      
      res.json({ job });
    } catch (error: any) {
      console.error("Create job error:", error);
      res.status(400).json({ message: error.message || "Failed to create job" });
    }
  });

  // PUT /api/admin/jobs/:id - Update job
  app.put("/api/admin/jobs/:id", requireAdmin, async (req, res) => {
    try {
      const jobId = parseInt(req.params.id);
      const { name, code, active } = req.body;
      
      const job = await storage.updateJob(jobId, { name, code, active });
      
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }
      
      // Log activity
      await storage.createActivityLog({
        companyId: 1,
        employeeId: req.session.adminId!,
        action: "UPDATE_JOB",
        entityType: "jobs",
        entityId: job.id,
        details: `Updated job: ${name}`,
      });
      
      res.json({ job });
    } catch (error: any) {
      console.error("Update job error:", error);
      res.status(400).json({ message: error.message || "Failed to update job" });
    }
  });

  // DELETE /api/admin/jobs/:id - Delete job
  app.delete("/api/admin/jobs/:id", requireAdmin, async (req, res) => {
    try {
      const jobId = parseInt(req.params.id);
      
      const deleted = await storage.deleteJob(jobId);
      
      if (!deleted) {
        return res.status(404).json({ message: "Job not found" });
      }
      
      // Log activity
      await storage.createActivityLog({
        companyId: 1,
        employeeId: req.session.adminId!,
        action: "DELETE_JOB",
        entityType: "jobs",
        entityId: jobId,
        details: `Deleted job`,
      });
      
      res.json({ message: "Job deleted successfully" });
    } catch (error: any) {
      console.error("Delete job error:", error);
      res.status(400).json({ message: error.message || "Failed to delete job" });
    }
  });

  // ==================== PAY RATE MANAGEMENT ROUTES (BASIC TIER) ====================

  // PUT /api/admin/employees/:id/pay-rate - Update employee pay rate
  app.put("/api/admin/employees/:id/pay-rate", requirePayrollAdmin, async (req, res) => {
    try {
      const employeeId = parseInt(req.params.id);
      const { payRate, reason } = updatePayRateSchema.parse(req.body);
      
      // Get current employee to log old rate
      const currentEmployee = await storage.getEmployee(employeeId);
      if (!currentEmployee) {
        return res.status(404).json({ message: "Employee not found" });
      }

      // Update pay rate
      const employee = await storage.updateEmployee(employeeId, { payRate: payRate ? payRate.toString() : null });
      
      if (!employee) {
        return res.status(404).json({ message: "Employee not found" });
      }

      // Create audit trail
      await storage.createPayRateAuditHistory({
        companyId: 1,
        employeeId,
        changedBy: req.session.adminId!,
        oldRate: currentEmployee.payRate,
        newRate: payRate ? payRate.toString() : null,
        reason,
        source: "manual",
      });

      // Log activity
      await storage.createActivityLog({
        companyId: 1,
        employeeId: req.session.adminId!,
        action: "UPDATE_PAY_RATE",
        entityType: "employees",
        entityId: employeeId,
        details: `Updated pay rate for ${employee.displayName}`,
      });
      
      res.json({ employee });
    } catch (error: any) {
      console.error("Update pay rate error:", error);
      res.status(400).json({ message: error.message || "Failed to update pay rate" });
    }
  });

  // PUT /api/admin/jobs/:id/pay-rate - Update job default pay rate
  app.put("/api/admin/jobs/:id/pay-rate", requirePayrollAdmin, async (req, res) => {
    try {
      const jobId = parseInt(req.params.id);
      const { payRate, reason } = updatePayRateSchema.parse(req.body);
      
      // Get current job to log old rate
      const currentJob = await storage.getJob(jobId);
      if (!currentJob) {
        return res.status(404).json({ message: "Job not found" });
      }

      // Update default pay rate
      const job = await storage.updateJob(jobId, { defaultPayRate: payRate ? payRate.toString() : null });
      
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }

      // Create audit trail
      await storage.createPayRateAuditHistory({
        companyId: 1,
        jobId,
        changedBy: req.session.adminId!,
        oldRate: currentJob.defaultPayRate,
        newRate: payRate ? payRate.toString() : null,
        reason,
        source: "manual",
      });

      // Log activity
      await storage.createActivityLog({
        companyId: 1,
        employeeId: req.session.adminId!,
        action: "UPDATE_JOB_PAY_RATE",
        entityType: "jobs",
        entityId: jobId,
        details: `Updated default pay rate for job ${job.name}`,
      });
      
      res.json({ job });
    } catch (error: any) {
      console.error("Update job pay rate error:", error);
      res.status(400).json({ message: error.message || "Failed to update job pay rate" });
    }
  });

  // GET /api/admin/pay-rate-history/:employeeId - Get pay rate audit history for employee
  app.get("/api/admin/pay-rate-history/:employeeId", requirePayrollAdmin, async (req, res) => {
    try {
      const employeeId = parseInt(req.params.employeeId);
      const history = await storage.getPayRateAuditHistory(1, employeeId);
      res.json({ history });
    } catch (error: any) {
      console.error("Get pay rate history error:", error);
      res.status(400).json({ message: error.message || "Failed to get pay rate history" });
    }
  });

  // ==================== LICENSING & PREMIUM FEATURES ROUTES ====================

  // GET /api/admin/features - Get all company features/licenses
  app.get("/api/admin/features", requireAdmin, async (req, res) => {
    try {
      const features = await storage.getCompanyFeatures(1);
      res.json({ features });
    } catch (error: any) {
      console.error("Get features error:", error);
      res.status(400).json({ message: error.message || "Failed to get features" });
    }
  });

  // POST /api/admin/features/activate - Activate a premium feature with license key
  app.post("/api/admin/features/activate", requireAdmin, async (req, res) => {
    try {
      const { featureKey, licenseKey } = activateLicenseSchema.parse(req.body);
      
      // Validate license key
      const validation = validateLicenseKey(licenseKey, featureKey as any, 1);
      
      if (!validation.valid) {
        return res.status(400).json({ message: validation.error || "Invalid license key" });
      }

      // Check if feature already exists
      const existingFeature = await storage.getCompanyFeature(1, featureKey);
      
      if (existingFeature) {
        // Update existing feature
        await storage.updateCompanyFeature(existingFeature.id, {
          enabled: true,
          licenseKey,
          activatedAt: new Date(),
          activatedBy: req.session.adminId!,
          expiresAt: validation.expiresAt || null,
        });
      } else {
        // Create new feature
        await storage.createCompanyFeature({
          companyId: 1,
          featureKey,
          enabled: true,
          licenseKey,
          activatedAt: new Date(),
          activatedBy: req.session.adminId!,
          expiresAt: validation.expiresAt || null,
        });
      }

      // Log activity
      await storage.createActivityLog({
        companyId: 1,
        employeeId: req.session.adminId!,
        action: "ACTIVATE_FEATURE",
        entityType: "company_features",
        details: `Activated feature: ${featureKey}`,
      });

      res.json({ message: "Feature activated successfully", featureKey, expiresAt: validation.expiresAt });
    } catch (error: any) {
      console.error("Activate feature error:", error);
      res.status(400).json({ message: error.message || "Failed to activate feature" });
    }
  });

  // ==================== API INTEGRATION ROUTES (PREMIUM) ====================

  // GET /api/admin/integration/keys - Get all API keys
  app.get("/api/admin/integration/keys", requireAdmin, async (req, res) => {
    try {
      // Check if API integration feature is enabled
      const features = await storage.getCompanyFeatures(1);
      if (!isFeatureEnabled("api_integration", features)) {
        return res.status(403).json({ message: "API integration feature not enabled. Please activate with a license key." });
      }

      const keys = await storage.getApiIntegrationKeys(1);
      res.json({ keys });
    } catch (error: any) {
      console.error("Get API keys error:", error);
      res.status(400).json({ message: error.message || "Failed to get API keys" });
    }
  });

  // POST /api/admin/integration/keys - Create new API integration key
  app.post("/api/admin/integration/keys", requireAdmin, async (req, res) => {
    try {
      // Check if API integration feature is enabled
      const features = await storage.getCompanyFeatures(1);
      if (!isFeatureEnabled("api_integration", features)) {
        return res.status(403).json({ message: "API integration feature not enabled. Please activate with a license key." });
      }

      const { name } = createApiKeySchema.parse(req.body);
      
      // Generate random API key
      const apiKey = `tk_${crypto.randomBytes(32).toString("hex")}`;
      const keyHash = await bcrypt.hash(apiKey, 10);

      const key = await storage.createApiIntegrationKey({
        companyId: 1,
        name,
        keyHash,
        createdBy: req.session.adminId!,
        active: true,
      });

      // Log activity
      await storage.createActivityLog({
        companyId: 1,
        employeeId: req.session.adminId!,
        action: "CREATE_API_KEY",
        entityType: "api_integration_keys",
        entityId: key.id,
        details: `Created API key: ${name}`,
      });

      // Return the plain key ONLY once
      res.json({ key: { ...key, plainKey: apiKey } });
    } catch (error: any) {
      console.error("Create API key error:", error);
      res.status(400).json({ message: error.message || "Failed to create API key" });
    }
  });

  // DELETE /api/admin/integration/keys/:id - Revoke API key
  app.delete("/api/admin/integration/keys/:id", requireAdmin, async (req, res) => {
    try {
      // Check if API integration feature is enabled
      const features = await storage.getCompanyFeatures(1);
      if (!isFeatureEnabled("api_integration", features)) {
        return res.status(403).json({ message: "API integration feature not enabled" });
      }

      const keyId = parseInt(req.params.id);
      const deleted = await storage.deleteApiIntegrationKey(keyId);

      if (!deleted) {
        return res.status(404).json({ message: "API key not found" });
      }

      // Log activity
      await storage.createActivityLog({
        companyId: 1,
        employeeId: req.session.adminId!,
        action: "DELETE_API_KEY",
        entityType: "api_integration_keys",
        entityId: keyId,
        details: `Revoked API key`,
      });

      res.json({ message: "API key revoked successfully" });
    } catch (error: any) {
      console.error("Delete API key error:", error);
      res.status(400).json({ message: error.message || "Failed to delete API key" });
    }
  });

  // ==================== PUBLIC API INTEGRATION ENDPOINTS (PREMIUM) ====================

  // PUT /api/integration/pay-rates - Bulk update pay rates via API (for HR system integration)
  app.put("/api/integration/pay-rates", async (req, res) => {
    try {
      const { updates, apiKey } = updateApiIntegrationPayRatesSchema.parse(req.body);

      // Validate API key
      const keyHash = await bcrypt.hash(apiKey, 10);
      const apiKeyRecord = await storage.getApiIntegrationKeyByHash(keyHash);

      if (!apiKeyRecord) {
        return res.status(401).json({ message: "Invalid API key" });
      }

      // Check if API integration feature is enabled
      const features = await storage.getCompanyFeatures(apiKeyRecord.companyId);
      if (!isFeatureEnabled("api_integration", features)) {
        return res.status(403).json({ message: "API integration feature not enabled" });
      }

      // Update last used timestamp
      await storage.updateApiIntegrationKey(apiKeyRecord.id, { lastUsedAt: new Date() });

      // Process each update
      const results = [];
      for (const update of updates) {
        try {
          if (update.employeeId) {
            // Update employee pay rate
            const currentEmployee = await storage.getEmployee(update.employeeId);
            if (!currentEmployee) {
              results.push({ employeeId: update.employeeId, success: false, error: "Employee not found" });
              continue;
            }

            await storage.updateEmployee(update.employeeId, { payRate: update.payRate ? update.payRate.toString() : null });

            // Create audit trail
            await storage.createPayRateAuditHistory({
              companyId: apiKeyRecord.companyId,
              employeeId: update.employeeId,
              changedBy: apiKeyRecord.createdBy,
              oldRate: currentEmployee.payRate,
              newRate: update.payRate ? update.payRate.toString() : null,
              source: "api_integration",
            });

            results.push({ employeeId: update.employeeId, success: true });
          } else if (update.jobId) {
            // Update job default pay rate
            const currentJob = await storage.getJob(update.jobId);
            if (!currentJob) {
              results.push({ jobId: update.jobId, success: false, error: "Job not found" });
              continue;
            }

            await storage.updateJob(update.jobId, { defaultPayRate: update.payRate ? update.payRate.toString() : null });

            // Create audit trail
            await storage.createPayRateAuditHistory({
              companyId: apiKeyRecord.companyId,
              jobId: update.jobId,
              changedBy: apiKeyRecord.createdBy,
              oldRate: currentJob.defaultPayRate,
              newRate: update.payRate ? update.payRate.toString() : null,
              source: "api_integration",
            });

            results.push({ jobId: update.jobId, success: true });
          }
        } catch (error: any) {
          results.push({ 
            employeeId: update.employeeId, 
            jobId: update.jobId, 
            success: false, 
            error: error.message 
          });
        }
      }

      res.json({ results });
    } catch (error: any) {
      console.error("API integration pay rates error:", error);
      res.status(400).json({ message: error.message || "Failed to update pay rates" });
    }
  });

  // ==================== ADMIN REPORTS ROUTES ====================

  // GET /api/admin/reports/summary - Get summary statistics
  app.get("/api/admin/reports/summary", requireAdmin, async (req, res) => {
    try {
      const companyId = 1; // Single-tenant
      
      // Get company settings for timezone
      const company = await storage.getCompany(companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      // Get all active employees
      const activeEmployees = await storage.getActiveEmployees(companyId);
      
      // Get company settings and timezone
      const sites = await storage.getSitesByCompany(companyId);
      const defaultTz = sites.length > 0 ? sites[0].tz : "UTC";
      const { hasOpenShift, calculateHoursFromPunches, getWeekRange, getPayPeriodRange } = await import("@shared/rules");
      
      // Count missed punches (employees with consecutive same-type punches)
      let missedPunchesCount = 0;
      for (const employee of activeEmployees) {
        const recentPunches = await storage.getPunchesByEmployee(employee.id, 100);
        
        // Check for consecutive same-type punches
        for (let i = 0; i < recentPunches.length - 1; i++) {
          if (recentPunches[i].type === recentPunches[i + 1].type) {
            missedPunchesCount++;
            break; // Count this employee once even if multiple missed punches
          }
        }
      }
      
      // Count currently clocked in employees
      let clockedInCount = 0;
      for (const employee of activeEmployees) {
        const recentPunches = await storage.getPunchesByEmployee(employee.id, 50);
        if (hasOpenShift(recentPunches)) {
          clockedInCount++;
        }
      }
      
      // Calculate average hours per week (current week)
      const weekRange = getWeekRange(company.weekStartDay, defaultTz);
      const weekPunches = await storage.getPunchesByDateRange(
        companyId,
        weekRange.start,
        weekRange.end
      );
      
      // Group punches by employee and calculate total hours (cap at week end)
      const employeeHours = new Map<number, number>();
      for (const employee of activeEmployees) {
        const empPunches = weekPunches.filter(p => p.employeeId === employee.id);
        const hours = calculateHoursFromPunches(empPunches, weekRange.end);
        employeeHours.set(employee.id, hours);
      }
      
      const totalHours = Array.from(employeeHours.values()).reduce((sum, h) => sum + h, 0);
      const avgHoursPerWeek = activeEmployees.length > 0 ? totalHours / activeEmployees.length : 0;
      
      // Calculate total hours for the current pay period
      const payPeriodRange = getPayPeriodRange(
        company.payPeriodType,
        company.payPeriodStartDate,
        company.weekStartDay,
        defaultTz
      );
      
      // Fetch all punches within the pay period
      const payPeriodPunches = await storage.getPunchesByDateRange(
        companyId,
        payPeriodRange.start,
        payPeriodRange.end
      );
      
      // Calculate total hours for all employees in the pay period
      let totalHoursPayPeriod = 0;
      for (const employee of activeEmployees) {
        // Get employee's punches within pay period
        let empPunches = payPeriodPunches.filter(p => p.employeeId === employee.id);
        
        // Check if we need to fetch prior punches to complete boundary-spanning shifts
        // This handles two cases:
        // 1. First punch in period is OUT (need previous IN)
        // 2. No punches in period but employee might be clocked in from before
        const needsPriorPunch = empPunches.length === 0 || 
                                (empPunches.length > 0 && empPunches[0].type === "OUT");
        
        if (needsPriorPunch) {
          const allPunches = await storage.getPunchesByEmployee(employee.id, 100);
          // Find the last punch before the pay period
          const priorPunch = allPunches
            .filter(p => new Date(p.at) < payPeriodRange.start)
            .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())[0];
          
          // Only include the prior punch if it's an IN (indicating an open shift)
          if (priorPunch && priorPunch.type === "IN") {
            empPunches = [priorPunch, ...empPunches];
          }
        }
        
        // Sort punches chronologically to ensure correct pairing
        empPunches.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
        
        // Only count hours that fall within the pay period window
        // For open shifts, cap at current time (not future pay period end)
        const effectiveEnd = new Date(Math.min(payPeriodRange.end.getTime(), Date.now()));
        const hours = calculateHoursFromPunches(empPunches, effectiveEnd, payPeriodRange.start);
        totalHoursPayPeriod += hours;
      }
      
      res.json({
        summary: {
          totalHoursPayPeriod: Math.round(totalHoursPayPeriod * 10) / 10, // Round to 1 decimal
          missedPunches: missedPunchesCount,
          clockedInCount,
          avgHoursPerWeek: Math.round(avgHoursPerWeek * 100) / 100, // Round to 2 decimals
        }
      });
    } catch (error: any) {
      console.error("Get reports summary error:", error);
      res.status(500).json({ message: error.message || "Failed to get reports summary" });
    }
  });

  // GET /api/admin/reports/detailed - Get detailed reports with filters
  app.get("/api/admin/reports/detailed", requireAdmin, async (req, res) => {
    try {
      const { startDate, endDate, employeeId } = req.query;
      const companyId = 1; // Single-tenant
      
      // Validate required parameters
      if (!startDate || !endDate) {
        return res.status(400).json({ message: "Start date and end date are required" });
      }
      
      if (typeof startDate !== "string" || typeof endDate !== "string") {
        return res.status(400).json({ message: "Invalid parameter type" });
      }
      
      const start = new Date(startDate);
      // Set end date to end of day (23:59:59.999) to include all punches on that day
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      
      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ message: "Invalid date format" });
      }
      
      if (start > end) {
        return res.status(400).json({ message: "Start date must be before end date" });
      }
      
      // Validate and parse employeeId if provided
      let filterEmployeeId: number | undefined = undefined;
      if (employeeId) {
        if (typeof employeeId !== "string") {
          return res.status(400).json({ message: "Invalid employee ID type" });
        }
        filterEmployeeId = parseInt(employeeId, 10);
        if (isNaN(filterEmployeeId)) {
          return res.status(400).json({ message: "Invalid employee ID format" });
        }
        
        // Verify employee belongs to this company
        const employee = await storage.getEmployee(filterEmployeeId);
        if (!employee || employee.companyId !== companyId) {
          return res.status(404).json({ message: "Employee not found" });
        }
      }
      
      // Get punches for the date range
      const punches = await storage.getPunchesByDateRange(
        companyId,
        start,
        end,
        filterEmployeeId
      );
      
      // Get all employees (or specific employee)
      const employees = filterEmployeeId
        ? [await storage.getEmployee(filterEmployeeId)].filter(Boolean)
        : await storage.getEmployeesByCompany(companyId);
      
      // Calculate hours for each employee (cap shifts at both range boundaries)
      const { calculateHoursFromPunches } = await import("@shared/rules");
      const reports = employees.map(employee => {
        if (!employee) return null;
        
        const empPunches = punches.filter(p => p.employeeId === employee.id);
        const totalHours = calculateHoursFromPunches(empPunches, end, start);
        const punchCount = empPunches.length;
        
        return {
          employeeId: employee.id,
          displayName: employee.displayName,
          email: employee.email,
          totalHours: Math.round(totalHours * 100) / 100,
          punchCount,
        };
      }).filter(Boolean);
      
      res.json({ reports });
    } catch (error: any) {
      console.error("Get detailed reports error:", error);
      res.status(500).json({ message: error.message || "Failed to get detailed reports" });
    }
  });

  // GET /api/admin/reports/daily - Get daily breakdown report
  app.get("/api/admin/reports/daily", requireAdmin, async (req, res) => {
    try {
      const { startDate, endDate, employeeId } = req.query;
      const companyId = 1; // Single-tenant
      
      // Validate required parameters
      if (!startDate || !endDate) {
        return res.status(400).json({ message: "Start date and end date are required" });
      }
      
      if (typeof startDate !== "string" || typeof endDate !== "string") {
        return res.status(400).json({ message: "Invalid parameter type" });
      }
      
      const start = new Date(startDate);
      // Set end date to end of day (23:59:59.999) to include all punches on that day
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      
      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ message: "Invalid date format" });
      }
      
      if (start > end) {
        return res.status(400).json({ message: "Start date must be before end date" });
      }
      
      // Validate and parse employeeId if provided
      let filterEmployeeId: number | undefined = undefined;
      if (employeeId) {
        if (typeof employeeId !== "string") {
          return res.status(400).json({ message: "Invalid employee ID type" });
        }
        filterEmployeeId = parseInt(employeeId, 10);
        if (isNaN(filterEmployeeId)) {
          return res.status(400).json({ message: "Invalid employee ID format" });
        }
        
        // Verify employee belongs to this company
        const employee = await storage.getEmployee(filterEmployeeId);
        if (!employee || employee.companyId !== companyId) {
          return res.status(404).json({ message: "Employee not found" });
        }
      }
      
      // Get punches for the date range
      const punches = await storage.getPunchesByDateRange(
        companyId,
        start,
        end,
        filterEmployeeId
      );
      
      // Get all employees (or specific employee)
      const employees = filterEmployeeId
        ? [await storage.getEmployee(filterEmployeeId)].filter(Boolean)
        : await storage.getEmployeesByCompany(companyId);
      
      // Group punches by employee and date, then calculate hours
      const { calculateHoursFromPunches } = await import("@shared/rules");
      const { startOfDay, endOfDay, eachDayOfInterval, format: formatDate } = await import("date-fns");
      
      // Generate all dates in range
      const dateRange = eachDayOfInterval({ start, end });
      
      // Create daily reports
      const dailyReports: Array<{
        date: string;
        employeeId: number;
        displayName: string;
        email: string;
        hours: number;
        punchCount: number;
      }> = [];
      
      for (const employee of employees) {
        if (!employee) continue;
        
        for (const date of dateRange) {
          const dayStart = startOfDay(date);
          const dayEnd = endOfDay(date);
          
          // Get punches for this employee on this day
          const dayPunches = punches.filter(p => 
            p.employeeId === employee.id &&
            new Date(p.at) >= dayStart &&
            new Date(p.at) <= dayEnd
          );
          
          // Calculate hours (cap shifts at both day boundaries)
          const hours = calculateHoursFromPunches(dayPunches, dayEnd, dayStart);
          const punchCount = dayPunches.length;
          
          // Only include days with activity
          if (punchCount > 0 || hours > 0) {
            dailyReports.push({
              date: formatDate(date, "yyyy-MM-dd"),
              employeeId: employee.id,
              displayName: employee.displayName,
              email: employee.email,
              hours: Math.round(hours * 100) / 100,
              punchCount,
            });
          }
        }
      }
      
      // Sort by date (descending) then by employee name
      dailyReports.sort((a, b) => {
        const dateCompare = b.date.localeCompare(a.date);
        if (dateCompare !== 0) return dateCompare;
        return a.displayName.localeCompare(b.displayName);
      });
      
      res.json({ dailyReports });
    } catch (error: any) {
      console.error("Get daily reports error:", error);
      res.status(500).json({ message: error.message || "Failed to get daily reports" });
    }
  });

  // GET /api/admin/reports/job-breakdown - Get job breakdown report
  app.get("/api/admin/reports/job-breakdown", requireAdmin, async (req, res) => {
    try {
      const { startDate, endDate, employeeId } = req.query;
      const companyId = 1; // Single-tenant
      
      // Validate required parameters
      if (!startDate || !endDate) {
        return res.status(400).json({ message: "Start date and end date are required" });
      }
      
      if (typeof startDate !== "string" || typeof endDate !== "string") {
        return res.status(400).json({ message: "Invalid parameter type" });
      }
      
      const start = new Date(startDate);
      // Set end date to end of day (23:59:59.999) to include all punches on that day
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      
      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return res.status(400).json({ message: "Invalid date format" });
      }
      
      if (start > end) {
        return res.status(400).json({ message: "Start date must be before end date" });
      }
      
      // Validate and parse employeeId if provided
      let filterEmployeeId: number | undefined = undefined;
      if (employeeId) {
        if (typeof employeeId !== "string") {
          return res.status(400).json({ message: "Invalid employee ID type" });
        }
        filterEmployeeId = parseInt(employeeId, 10);
        if (isNaN(filterEmployeeId)) {
          return res.status(400).json({ message: "Invalid employee ID format" });
        }
        
        // Verify employee belongs to this company
        const employee = await storage.getEmployee(filterEmployeeId);
        if (!employee || employee.companyId !== companyId) {
          return res.status(404).json({ message: "Employee not found" });
        }
      }
      
      // Get punches for the date range
      const punches = await storage.getPunchesByDateRange(
        companyId,
        start,
        end,
        filterEmployeeId
      );
      
      // Get all jobs for the company
      const jobs = await storage.getJobsByCompany(companyId);
      
      // Group punches by job and calculate hours
      const { calculateHoursFromPunches } = await import("@shared/rules");
      const punchesByJob = punches.reduce((acc, punch) => {
        const jobKey = punch.jobId || 0; // 0 for "No Job"
        if (!acc[jobKey]) {
          acc[jobKey] = [];
        }
        acc[jobKey].push(punch);
        return acc;
      }, {} as Record<number, typeof punches>);
      
      // Calculate hours and create report for each job
      const jobReports: Array<{
        jobId: number | null;
        jobName: string;
        jobCode: string | null;
        totalHours: number;
        punchCount: number;
      }> = [];
      
      for (const [jobKey, jobPunches] of Object.entries(punchesByJob)) {
        const jobId = Number(jobKey);
        const job = jobId === 0 ? null : jobs.find(j => j.id === jobId);
        
        // Sort punches chronologically for correct calculation
        const sortedPunches = jobPunches.sort((a, b) => 
          new Date(a.at).getTime() - new Date(b.at).getTime()
        );
        
        // Calculate hours (cap shifts at both range boundaries)
        const hours = calculateHoursFromPunches(sortedPunches, end, start);
        
        jobReports.push({
          jobId: jobId === 0 ? null : jobId,
          jobName: job?.name || "No Job",
          jobCode: job?.code || null,
          totalHours: Math.round(hours * 100) / 100,
          punchCount: jobPunches.length,
        });
      }
      
      // Sort by hours descending
      jobReports.sort((a, b) => b.totalHours - a.totalHours);
      
      res.json({ jobReports });
    } catch (error: any) {
      console.error("Get job breakdown error:", error);
      res.status(500).json({ message: error.message || "Failed to get job breakdown" });
    }
  });

  // ==================== SYSTEM SETTINGS & MONITORING ROUTES ====================
  
  // GET /api/admin/system-settings - Get system settings
  app.get("/api/admin/system-settings", requireAdmin, async (req, res) => {
    try {
      const companyId = 1; // Single-tenant
      
      let settings = await storage.getSystemSettings(companyId);
      
      // Create default settings if they don't exist
      if (!settings) {
        settings = await storage.createSystemSettings({
          companyId,
          maintenanceMode: false,
          maintenanceModeMessage: "System is currently under maintenance. Please try again later.",
          alertPunchFailures: false,
          alertGeofenceViolations: false,
          alertEmail: null,
        });
      }
      
      res.json({ settings });
    } catch (error: any) {
      console.error("Get system settings error:", error);
      res.status(500).json({ message: error.message || "Failed to get system settings" });
    }
  });
  
  // PUT /api/admin/system-settings - Update system settings
  app.put("/api/admin/system-settings", requireAdmin, async (req, res) => {
    try {
      const companyId = 1; // Single-tenant
      const { maintenanceMode, maintenanceModeMessage, alertPunchFailures, alertGeofenceViolations, alertEmail } = req.body;
      
      const updateData: Partial<any> = {};
      if (maintenanceMode !== undefined) updateData.maintenanceMode = maintenanceMode;
      if (maintenanceModeMessage !== undefined) updateData.maintenanceModeMessage = maintenanceModeMessage;
      if (alertPunchFailures !== undefined) updateData.alertPunchFailures = alertPunchFailures;
      if (alertGeofenceViolations !== undefined) updateData.alertGeofenceViolations = alertGeofenceViolations;
      if (alertEmail !== undefined) updateData.alertEmail = alertEmail || null;
      
      // Ensure settings exist
      let settings = await storage.getSystemSettings(companyId);
      if (!settings) {
        // Create with default values first
        settings = await storage.createSystemSettings({
          companyId,
          maintenanceMode: false,
          maintenanceModeMessage: "System is currently under maintenance. Please try again later.",
          alertPunchFailures: false,
          alertGeofenceViolations: false,
          alertEmail: null,
        });
      }
      
      // Update settings
      settings = await storage.updateSystemSettings(companyId, updateData);
      
      // Log activity
      if (req.session.adminId) {
        await storage.createActivityLog({
          companyId,
          employeeId: req.session.adminId,
          action: "UPDATE_SYSTEM_SETTINGS",
          entityType: "system_settings",
          entityId: settings!.id,
          details: `Updated: ${Object.keys(updateData).join(", ")}`,
        });
      }
      
      res.json({ settings });
    } catch (error: any) {
      console.error("Update system settings error:", error);
      res.status(400).json({ message: error.message || "Failed to update system settings" });
    }
  });
  
  // GET /api/admin/system-health - Get system health metrics
  app.get("/api/admin/system-health", requireAdmin, async (req, res) => {
    try {
      const companyId = 1; // Single-tenant
      
      // Calculate database status by checking company record
      const company = await storage.getCompany(companyId);
      const dbConnected = !!company;
      
      // Get total employees and punches count for health metrics
      const employees = await storage.getEmployeesByCompany(companyId);
      const totalEmployees = employees.length;
      
      // Get recent punches (last 24 hours) to check system activity
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const now = new Date();
      const recentPunches = await storage.getPunchesByDateRange(companyId, oneDayAgo, now);
      
      // Calculate uptime (process uptime in seconds)
      const uptimeSeconds = process.uptime();
      const uptimeDays = Math.floor(uptimeSeconds / 86400);
      const uptimeHours = Math.floor((uptimeSeconds % 86400) / 3600);
      const uptimeMinutes = Math.floor((uptimeSeconds % 3600) / 60);
      
      res.json({
        health: {
          status: dbConnected ? "healthy" : "degraded",
          version: "1.0.0", // TODO: Pull from package.json if needed
          database: {
            connected: dbConnected,
            status: dbConnected ? "connected" : "disconnected",
          },
          uptime: {
            seconds: Math.round(uptimeSeconds),
            display: `${uptimeDays}d ${uptimeHours}h ${uptimeMinutes}m`,
          },
          activity: {
            totalEmployees,
            punchesLast24h: recentPunches.length,
          },
        }
      });
    } catch (error: any) {
      console.error("Get system health error:", error);
      res.status(500).json({ message: error.message || "Failed to get system health" });
    }
  });
  
  // GET /api/admin/activity-logs - Get activity logs
  app.get("/api/admin/activity-logs", requireAdmin, async (req, res) => {
    try {
      const companyId = 1; // Single-tenant
      const limitParam = req.query.limit;
      const limit = limitParam && typeof limitParam === "string" ? parseInt(limitParam, 10) : 50;
      
      const logs = await storage.getActivityLogs(companyId, limit);
      
      // Enrich logs with employee names
      const enrichedLogs = await Promise.all(logs.map(async log => {
        if (log.employeeId) {
          const employee = await storage.getEmployee(log.employeeId);
          return {
            ...log,
            employeeName: employee?.displayName || "Unknown",
          };
        }
        return {
          ...log,
          employeeName: "System",
        };
      }));
      
      res.json({ logs: enrichedLogs });
    } catch (error: any) {
      console.error("Get activity logs error:", error);
      res.status(500).json({ message: error.message || "Failed to get activity logs" });
    }
  });

  // ==================== EMPLOYEE PORTAL ROUTES ====================
  
  // POST /api/employee/login - Employee login with PIN
  app.post("/api/employee/login", async (req, res) => {
    try {
      const { pin } = req.body;
      
      if (!pin || pin.length !== 4) {
        return res.status(400).json({ message: "PIN must be 4 digits" });
      }
      
      // Get all active employees (single-tenant, so companyId is always 1)
      const activeEmployees = await storage.getActiveEmployees(1);
      
      // Find employee with matching PIN
      let matchedEmployee = null;
      for (const employee of activeEmployees) {
        const isMatch = await bcrypt.compare(pin, employee.pinHash);
        if (isMatch) {
          matchedEmployee = employee;
          break;
        }
      }
      
      if (!matchedEmployee) {
        return res.status(401).json({ message: "Invalid PIN" });
      }
      
      // Create employee session
      req.session.employeeId = matchedEmployee.id;
      
      // Return employee data without sensitive fields
      const { pinHash: _, companyId: __, ...employeeData } = matchedEmployee;
      res.json({ employee: employeeData });
    } catch (error: any) {
      console.error("Employee login error:", error);
      res.status(400).json({ message: error.message || "Login failed" });
    }
  });
  
  // Middleware to require employee auth
  const requireEmployee = (req: any, res: any, next: any) => {
    if (!req.session.employeeId) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    next();
  };
  
  // GET /api/employee/me - Get current employee info
  app.get("/api/employee/me", requireEmployee, async (req, res) => {
    try {
      const employeeId = req.session.employeeId!; // Guaranteed by requireEmployee middleware
      const employee = await storage.getEmployee(employeeId);
      
      if (!employee) {
        return res.status(404).json({ message: "Employee not found" });
      }
      
      const { pinHash: _, companyId: __, ...employeeData } = employee;
      res.json({ employee: employeeData });
    } catch (error: any) {
      console.error("Fetch employee error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch employee" });
    }
  });
  
  // GET /api/employee/dashboard - Get employee dashboard data
  app.get("/api/employee/dashboard", requireEmployee, async (req, res) => {
    try {
      const employeeId = req.session.employeeId!; // Guaranteed by requireEmployee middleware
      
      // Get employee
      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ message: "Employee not found" });
      }
      
      // Get company to get pay period settings
      const company = await storage.getCompany(1); // Single-tenant
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      // Get employee's punches (last 100)
      const allPunches = await storage.getPunchesByEmployee(employeeId, 100);
      
      // Get current status (use hasOpenShift to properly detect unpaired IN punches)
      const { getTodayRange, getWeekRange, getPayPeriodRange, calculateHoursFromPunches, hasOpenShift } = await import("@shared/rules");
      const currentlyIn = hasOpenShift(allPunches);
      
      // Calculate hours for different periods
      
      const now = new Date();
      const tz = "America/New_York"; // TODO: Use site timezone
      const todayRange = getTodayRange(tz);
      const weekRange = getWeekRange(company.weekStartDay, tz);
      const payPeriodRange = getPayPeriodRange(
        company.payPeriodType, 
        new Date(company.payPeriodStartDate),
        company.weekStartDay,
        tz
      );
      
      // Filter punches by time ranges
      const todayPunches = allPunches.filter(p => {
        const punchDate = new Date(p.at);
        return punchDate >= todayRange.start && punchDate <= todayRange.end;
      });
      
      const weekPunches = allPunches.filter(p => {
        const punchDate = new Date(p.at);
        return punchDate >= weekRange.start && punchDate <= weekRange.end;
      });
      
      const payPeriodPunches = allPunches.filter(p => {
        const punchDate = new Date(p.at);
        return punchDate >= payPeriodRange.start && punchDate <= payPeriodRange.end;
      });
      
      // Sort punches chronologically (oldest first) for correct calculation
      // allPunches come in DESC order (newest first), but calculateHoursFromPunches expects ASC
      const sortByTime = (a: typeof todayPunches[0], b: typeof todayPunches[0]) => 
        new Date(a.at).getTime() - new Date(b.at).getTime();
      
      todayPunches.sort(sortByTime);
      weekPunches.sort(sortByTime);
      payPeriodPunches.sort(sortByTime);
      
      // Calculate hours
      const dailyHours = calculateHoursFromPunches(todayPunches);
      const weeklyHours = calculateHoursFromPunches(weekPunches);
      const payPeriodHours = calculateHoursFromPunches(payPeriodPunches);
      
      // Calculate hours by job for pay period (if job tracking enabled)
      let hoursByJob: Record<number, number> = {};
      if (company.jobTrackingMode !== "none") {
        // Group pay period punches by jobId
        const punchesByJob = payPeriodPunches.reduce((acc, punch) => {
          const jobKey = punch.jobId || 0; // 0 for "No Job"
          if (!acc[jobKey]) {
            acc[jobKey] = [];
          }
          acc[jobKey].push(punch);
          return acc;
        }, {} as Record<number, typeof payPeriodPunches>);
        
        // Calculate hours for each job
        for (const [jobKey, jobPunches] of Object.entries(punchesByJob)) {
          const sortedJobPunches = jobPunches.sort((a, b) => 
            new Date(a.at).getTime() - new Date(b.at).getTime()
          );
          hoursByJob[Number(jobKey)] = calculateHoursFromPunches(sortedJobPunches);
        }
      }
      
      // Return all punches from current pay period (sorted newest first for display)
      const recentPunches = payPeriodPunches.sort((a, b) => 
        new Date(b.at).getTime() - new Date(a.at).getTime()
      );
      
      res.json({
        currentlyIn,
        jobTrackingMode: company.jobTrackingMode,
        hours: {
          daily: dailyHours,
          weekly: weeklyHours,
          payPeriod: payPeriodHours,
        },
        hoursByJob,
        periods: {
          week: {
            start: weekRange.start.toISOString(),
            end: weekRange.end.toISOString(),
          },
          payPeriod: {
            start: payPeriodRange.start.toISOString(),
            end: payPeriodRange.end.toISOString(),
            type: company.payPeriodType,
          },
        },
        recentPunches,
      });
    } catch (error: any) {
      console.error("Dashboard fetch error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch dashboard data" });
    }
  });

  // GET /api/employee/history - Get employee historical timesheet data
  app.get("/api/employee/history", requireEmployee, async (req, res) => {
    try {
      const employeeId = req.session.employeeId!;
      
      // Get query parameters
      const periodType = (req.query.periodType as string) || "week";
      const selectedDate = req.query.selectedDate as string;
      
      // Get employee
      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ message: "Employee not found" });
      }
      
      // Get company for pay period settings
      const company = await storage.getCompany(1);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      
      const { getWeekRange, getPayPeriodRange, calculateHoursFromPunches } = await import("@shared/rules");
      const tz = "America/New_York"; // TODO: Use site timezone
      
      // Parse selected date or use current date
      const baseDate = selectedDate ? new Date(selectedDate) : new Date();
      
      let startDate: Date;
      let endDate: Date;
      
      if (periodType === "week") {
        const weekRange = getWeekRange(company.weekStartDay, tz, baseDate);
        startDate = weekRange.start;
        endDate = weekRange.end;
      } else if (periodType === "pay-period") {
        const payPeriodRange = getPayPeriodRange(
          company.payPeriodType,
          new Date(company.payPeriodStartDate),
          company.weekStartDay,
          tz,
          baseDate
        );
        startDate = payPeriodRange.start;
        endDate = payPeriodRange.end;
      } else {
        // Default to week
        const weekRange = getWeekRange(company.weekStartDay, tz, baseDate);
        startDate = weekRange.start;
        endDate = weekRange.end;
      }
      
      // Get punches for the date range (use companyId=1 for single-tenant)
      const allPunches = await storage.getPunchesByDateRange(1, startDate, endDate, employeeId);
      
      // Sort chronologically for calculation
      const sortedPunches = [...allPunches].sort((a, b) => 
        new Date(a.at).getTime() - new Date(b.at).getTime()
      );
      
      // Calculate total hours
      const totalHours = calculateHoursFromPunches(sortedPunches);
      
      // Calculate hours by job
      let hoursByJob: Record<number, number> = {};
      if (company.jobTrackingMode !== "none") {
        const punchesByJob = sortedPunches.reduce((acc, punch) => {
          const jobKey = punch.jobId || 0;
          if (!acc[jobKey]) acc[jobKey] = [];
          acc[jobKey].push(punch);
          return acc;
        }, {} as Record<number, typeof sortedPunches>);
        
        for (const [jobKey, jobPunches] of Object.entries(punchesByJob)) {
          const sorted = jobPunches.sort((a, b) => 
            new Date(a.at).getTime() - new Date(b.at).getTime()
          );
          hoursByJob[Number(jobKey)] = calculateHoursFromPunches(sorted);
        }
      }
      
      // Return punches sorted newest first for display
      const punches = [...allPunches].sort((a, b) => 
        new Date(b.at).getTime() - new Date(a.at).getTime()
      );
      
      res.json({
        periodType,
        period: {
          start: startDate.toISOString(),
          end: endDate.toISOString(),
          payPeriodType: company.payPeriodType,
        },
        totalHours,
        hoursByJob,
        punches,
        jobTrackingMode: company.jobTrackingMode,
      });
    } catch (error: any) {
      console.error("History fetch error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch history" });
    }
  });
  
  // GET /api/employee/weekly-summary - Get weekly punch summary for certification
  app.get("/api/employee/weekly-summary", requireEmployee, async (req, res) => {
    try {
      const employeeId = req.session.employeeId!;
      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ message: "Employee not found" });
      }

      const company = await storage.getCompany(1);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }

      const tz = "America/New_York";
      const { getWeekRange, calculateHoursFromPunches, getTodayRange } = await import("@shared/rules");
      const weekRange = getWeekRange(company.weekStartDay, tz);

      const allPunches = await storage.getPunchesByEmployee(employeeId, 200);
      const weekPunches = allPunches
        .filter(p => {
          const punchDate = new Date(p.at);
          return punchDate >= weekRange.start && punchDate <= weekRange.end;
        })
        .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

      const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const dailyBreakdown: { day: string; date: string; hours: number }[] = [];

      for (let d = new Date(weekRange.start); d <= weekRange.end; d = new Date(d.getTime() + 86400000)) {
        const dayStart = new Date(d);
        const dayOfWeek = dayStart.getUTCDay();
        if (dayOfWeek === 0 || dayOfWeek === 6) continue;
        const dayEnd = new Date(d.getTime() + 86400000 - 1);
        const dayPunches = weekPunches.filter(p => {
          const pt = new Date(p.at);
          return pt >= dayStart && pt <= dayEnd;
        });
        const hours = calculateHoursFromPunches(dayPunches, dayEnd, dayStart);
        dailyBreakdown.push({
          day: dayNames[dayOfWeek],
          date: dayStart.toISOString().split("T")[0],
          hours,
        });
      }

      const totalHours = calculateHoursFromPunches(weekPunches);

      const existingCert = await storage.getWeeklyCertification(employeeId, weekRange.start);

      res.json({
        weekStart: weekRange.start.toISOString(),
        weekEnd: weekRange.end.toISOString(),
        dailyBreakdown,
        totalHours,
        alreadyCertified: !!existingCert,
      });
    } catch (error: any) {
      console.error("Weekly summary error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch weekly summary" });
    }
  });

  // POST /api/employee/certify-week - Submit weekly certification
  app.post("/api/employee/certify-week", requireEmployee, async (req, res) => {
    try {
      const employeeId = req.session.employeeId!;

      const tz = "America/New_York";
      const now = new Date();
      const dayFormatter = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" });
      const dayName = dayFormatter.format(now);
      if (dayName !== "Fri") {
        return res.status(400).json({ message: "Certification is only available on Fridays" });
      }

      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ message: "Employee not found" });
      }

      const company = await storage.getCompany(1);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }

      const { getWeekRange, calculateHoursFromPunches } = await import("@shared/rules");
      const weekRange = getWeekRange(company.weekStartDay, tz);

      const existing = await storage.getWeeklyCertification(employeeId, weekRange.start);
      if (existing) {
        return res.json({ certification: existing, message: "Already certified" });
      }

      const allPunches = await storage.getPunchesByEmployee(employeeId, 200);
      const weekPunches = allPunches
        .filter(p => {
          const punchDate = new Date(p.at);
          return punchDate >= weekRange.start && punchDate <= weekRange.end;
        })
        .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

      const totalHours = calculateHoursFromPunches(weekPunches);

      const certification = await storage.createWeeklyCertification({
        employeeId,
        companyId: employee.companyId,
        weekStartDate: weekRange.start,
        weekEndDate: weekRange.end,
        totalHours: totalHours.toFixed(2),
      });

      res.json({ certification });
    } catch (error: any) {
      console.error("Certification error:", error);
      res.status(400).json({ message: error.message || "Failed to certify" });
    }
  });

  // GET /api/employee/check-friday - Check if today is Friday (for certification requirement)
  app.get("/api/employee/check-friday", requireEmployee, async (req, res) => {
    try {
      const tz = "America/New_York";
      const now = new Date();
      const dayFormatter = new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        weekday: "short",
      });
      const dayName = dayFormatter.format(now);
      res.json({ isFriday: dayName === "Fri" });
    } catch (error: any) {
      res.status(400).json({ message: error.message || "Check failed" });
    }
  });

  // GET /api/admin/certifications - Get weekly certifications for admin view
  app.get("/api/admin/certifications", requireAdmin, async (req, res) => {
    try {
      const companyId = 1;
      const company = await storage.getCompany(companyId);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }

      const tz = "America/New_York";
      const weekRange = getWeekRange(company.weekStartDay, tz);

      const certifications = await storage.getWeeklyCertificationsByCompany(companyId);
      const activeEmployees = await storage.getActiveEmployees(companyId);

      const certsByEmployee = new Map<number, typeof certifications[0]>();
      for (const cert of certifications) {
        const certStart = new Date(cert.weekStartDate).getTime();
        const weekStart = weekRange.start.getTime();
        if (Math.abs(certStart - weekStart) < 86400000) {
          certsByEmployee.set(cert.employeeId, cert);
        }
      }

      const employeeStatuses = activeEmployees.map(emp => {
        const cert = certsByEmployee.get(emp.id);
        return {
          employeeId: emp.id,
          employeeName: emp.displayName || "Unknown",
          certified: !!cert,
          certifiedAt: cert?.certifiedAt || null,
          totalHours: cert ? Number(cert.totalHours) : null,
        };
      });

      const enriched = await Promise.all(
        certifications.map(async (cert) => {
          const employee = await storage.getEmployee(cert.employeeId);
          return {
            ...cert,
            totalHours: Number(cert.totalHours),
            employeeName: employee?.displayName || "Unknown",
          };
        })
      );

      res.json({
        certifications: enriched,
        currentWeek: {
          weekStart: weekRange.start.toISOString(),
          weekEnd: weekRange.end.toISOString(),
          employeeStatuses,
        },
      });
    } catch (error: any) {
      console.error("Certifications fetch error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch certifications" });
    }
  });

  // POST /api/kiosk/weekly-summary - Get weekly summary for kiosk certification
  // Secured: requires kioskToken from verification
  app.post("/api/kiosk/weekly-summary", async (req, res) => {
    try {
      const { employeeId, kioskToken } = req.body;
      if (!employeeId || !kioskToken) {
        return res.status(400).json({ message: "Employee ID and verification token required" });
      }

      if (!validateKioskToken(kioskToken, employeeId)) {
        return res.status(401).json({ message: "Invalid or expired verification" });
      }

      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ message: "Employee not found" });
      }

      const company = await storage.getCompany(1);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }

      const tz = "America/New_York";
      const { getWeekRange, calculateHoursFromPunches } = await import("@shared/rules");
      const weekRange = getWeekRange(company.weekStartDay, tz);

      const allPunches = await storage.getPunchesByEmployee(employeeId, 200);
      const weekPunches = allPunches
        .filter(p => {
          const punchDate = new Date(p.at);
          return punchDate >= weekRange.start && punchDate <= weekRange.end;
        })
        .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

      const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const dailyBreakdown: { day: string; date: string; hours: number }[] = [];

      for (let d = new Date(weekRange.start); d <= weekRange.end; d = new Date(d.getTime() + 86400000)) {
        const dayStart = new Date(d);
        const dayOfWeek = dayStart.getUTCDay();
        if (dayOfWeek === 0 || dayOfWeek === 6) continue;
        const dayEnd = new Date(d.getTime() + 86400000 - 1);
        const dayPunches = weekPunches.filter(p => {
          const pt = new Date(p.at);
          return pt >= dayStart && pt <= dayEnd;
        });
        const hours = calculateHoursFromPunches(dayPunches, dayEnd, dayStart);
        dailyBreakdown.push({
          day: dayNames[dayOfWeek],
          date: dayStart.toISOString().split("T")[0],
          hours,
        });
      }

      const totalHours = calculateHoursFromPunches(weekPunches);
      const existingCert = await storage.getWeeklyCertification(employeeId, weekRange.start);

      res.json({
        weekStart: weekRange.start.toISOString(),
        weekEnd: weekRange.end.toISOString(),
        dailyBreakdown,
        totalHours,
        alreadyCertified: !!existingCert,
      });
    } catch (error: any) {
      console.error("Kiosk weekly summary error:", error);
      res.status(400).json({ message: error.message || "Failed to fetch weekly summary" });
    }
  });

  // POST /api/kiosk/certify-week - Submit weekly certification from kiosk
  // Secured: requires kioskToken from verification
  app.post("/api/kiosk/certify-week", async (req, res) => {
    try {
      const { employeeId, kioskToken } = req.body;
      if (!employeeId || !kioskToken) {
        return res.status(400).json({ message: "Employee ID and verification token required" });
      }

      if (!validateKioskToken(kioskToken, employeeId)) {
        return res.status(401).json({ message: "Invalid or expired verification" });
      }

      const tz = "America/New_York";
      const now = new Date();
      const dayFormatter = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" });
      const dayName = dayFormatter.format(now);
      if (dayName !== "Fri") {
        return res.status(400).json({ message: "Certification is only available on Fridays" });
      }

      const employee = await storage.getEmployee(employeeId);
      if (!employee) {
        return res.status(404).json({ message: "Employee not found" });
      }

      const company = await storage.getCompany(1);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }

      const { getWeekRange, calculateHoursFromPunches } = await import("@shared/rules");
      const weekRange = getWeekRange(company.weekStartDay, tz);

      const existing = await storage.getWeeklyCertification(employeeId, weekRange.start);
      if (existing) {
        return res.json({ certification: existing, message: "Already certified" });
      }

      const allPunches = await storage.getPunchesByEmployee(employeeId, 200);
      const weekPunches = allPunches
        .filter(p => {
          const punchDate = new Date(p.at);
          return punchDate >= weekRange.start && punchDate <= weekRange.end;
        })
        .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

      const totalHours = calculateHoursFromPunches(weekPunches);

      const certification = await storage.createWeeklyCertification({
        employeeId,
        companyId: employee.companyId,
        weekStartDate: weekRange.start,
        weekEndDate: weekRange.end,
        totalHours: totalHours.toFixed(2),
      });

      res.json({ certification });
    } catch (error: any) {
      console.error("Kiosk certification error:", error);
      res.status(400).json({ message: error.message || "Failed to certify" });
    }
  });

  // POST /api/employee/punch - Clock in/out from employee portal
  app.post("/api/employee/punch", requireEmployee, async (req, res) => {
    try {
      const employeeId = req.session.employeeId;
      if (!employeeId) {
        return res.status(401).json({ message: "Not authenticated" });
      }
      
      const { type, jobId } = req.body;
      
      if (!type) {
        return res.status(400).json({ message: "Type is required" });
      }
      
      // Get employee with assigned site
      const employee = await storage.getEmployee(employeeId);
      if (!employee || !employee.active) {
        return res.status(404).json({ message: "Employee not found or inactive" });
      }
      
      // Use employee's assigned site
      if (!employee.siteId) {
        return res.status(400).json({ message: "No site assigned to your account. Please contact your administrator." });
      }
      
      // Get site
      const site = await storage.getSite(employee.siteId);
      if (!site) {
        return res.status(404).json({ message: "Assigned site not found" });
      }
      
      // Validate punch sequence
      const punches = await storage.getPunchesByEmployee(employeeId, 1);
      const currentlyIn = punches.length > 0 && punches[0].type === "IN";
      
      console.log(`[PUNCH DEBUG] Employee ${employeeId} trying to ${type}. CurrentlyIn: ${currentlyIn}, Last punch: ${punches.length > 0 ? punches[0].type : 'none'}`);
      
      const { validatePunchSequence, roundPunch, getWeekRange } = await import("@shared/rules");
      const validation = validatePunchSequence(currentlyIn, type);
      
      if (!validation.valid) {
        console.log(`[PUNCH DEBUG] Validation failed: ${validation.error}`);
        return res.status(400).json({ message: validation.error });
      }

      if (type === "OUT") {
        const tz = "America/New_York";
        const now = new Date();
        const dayFormatter = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" });
        const dayName = dayFormatter.format(now);
        if (dayName === "Fri") {
          const company = await storage.getCompany(1);
          if (company && company.requireWeeklyCertification) {
            const weekRange = getWeekRange(company.weekStartDay, tz);
            const existingCert = await storage.getWeeklyCertification(employeeId, weekRange.start);
            if (!existingCert) {
              return res.status(403).json({ message: "Weekly hours certification required before clocking out on Friday.", requiresCertification: true });
            }
          }
        }
      }
      
      // Create punch (no geolocation from portal)
      const punchData = {
        employeeId,
        siteId: employee.siteId,
        type,
        at: roundPunch(new Date()),
        lat: null,
        lng: null,
        deviceId: "employee-portal",
        jobId: jobId || null,
      };
      
      const punch = await storage.createPunch(punchData);
      console.log(`[PUNCH DEBUG] Punch created successfully: ID ${punch.id}, Type ${punch.type}, JobId ${punch.jobId}`);
      
      // Emit PUNCH_RECORDED event to EPOCH + Kentro
      emitPunchEvent(punch, employee).catch(err => {
        console.error("Failed to emit punch event:", err);
      });
      
      res.json({ punch });
    } catch (error: any) {
      console.error("Punch error:", error);
      res.status(400).json({ message: error.message || "Failed to record punch" });
    }
  });
  
  // POST /api/employee/logout - Logout employee
  app.post("/api/employee/logout", requireEmployee, async (req, res) => {
    req.session.employeeId = undefined;
    res.json({ message: "Logged out successfully" });
  });

  // ============================================================================
  // EPOCH INBOUND WEBHOOKS (WorkerPersona Management)
  // Time Clock does NOT create humans - it only consumes HUMAN_UPSERTED events
  // ============================================================================

  // POST /api/webhooks/human-upserted - Handle HUMAN_UPSERTED events from EPOCH
  // Protected by Proteus HMAC signature verification
  app.post("/api/webhooks/human-upserted", requireProteusAuth, async (req, res) => {
    try {
      const event = req.body;
      
      // Validate event structure
      if (!event || event.eventType !== "HUMAN_UPSERTED") {
        return res.status(400).json({ message: "Invalid event type. Expected HUMAN_UPSERTED" });
      }
      
      const payload = event.payload;
      if (!payload || !payload.canonicalId) {
        return res.status(400).json({ message: "Missing required field: payload.canonicalId" });
      }
      
      const { canonicalId, displayName, email, status, siteId } = payload;
      
      // Validate required fields
      if (!displayName || !email) {
        return res.status(400).json({ message: "Missing required fields: displayName, email" });
      }
      
      // Map status to clockStatus (active → enabled/true)
      const clockEnabled = status === "active";
      
      // Get company (single-tenant)
      const company = await storage.getCompany(1);
      if (!company) {
        return res.status(500).json({ message: "Company not found" });
      }
      
      // Get default site if not specified
      let assignedSiteId = siteId;
      if (!assignedSiteId) {
        const sites = await storage.getSitesByCompany(company.id);
        if (sites.length > 0) {
          assignedSiteId = sites[0].id;
        }
      }
      
      // Idempotent upsert: if worker exists for canonicalId → update, else create
      const { employee, created } = await storage.upsertEmployeeByCanonicalId(canonicalId, {
        companyId: company.id,
        siteId: assignedSiteId,
        displayName,
        email,
        pinHash: "", // PIN will be set separately by admin
        active: clockEnabled,
        role: "employee",
      });
      
      if (process.env.NODE_ENV === "development") {
        console.log(`[HUMAN_UPSERTED] ${created ? "Created" : "Updated"} worker: ${employee.displayName} (canonicalId: ${canonicalId})`);
      }
      
      res.status(created ? 201 : 200).json({
        message: created ? "WorkerPersona created" : "WorkerPersona updated",
        employeeId: employee.id,
        canonicalId,
      });
    } catch (error: any) {
      console.error("[HUMAN_UPSERTED] Error:", error);
      res.status(500).json({ message: error.message || "Failed to process HUMAN_UPSERTED event" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
