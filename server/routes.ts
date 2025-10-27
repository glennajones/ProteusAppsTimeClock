import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import bcrypt from "bcrypt";
import { roundPunch, hasOpenShift, validatePunchSequence, validateGeofence } from "@shared/rules";
import { punchRequestSchema, pinVerificationSchema } from "@shared/schema";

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

      res.json({ employee: matchedEmployee });
    } catch (error: any) {
      console.error("PIN verification error:", error);
      res.status(400).json({ message: error.message || "Verification failed" });
    }
  });

  // POST /api/kiosk/punch - Record a punch
  app.post("/api/kiosk/punch", async (req, res) => {
    try {
      const { employeeId, siteId, type, pin, deviceId, lat, lng, photoUrl } = punchRequestSchema.parse(req.body);

      // Verify employee exists and is active
      const employee = await storage.getEmployee(employeeId);
      if (!employee || !employee.active) {
        return res.status(404).json({ message: "Employee not found or inactive" });
      }

      // Verify PIN
      const isPinValid = await bcrypt.compare(pin, employee.pinHash);
      if (!isPinValid) {
        return res.status(401).json({ message: "Invalid PIN" });
      }

      // Get site for geofence validation
      const site = await storage.getSite(siteId);
      if (!site) {
        return res.status(404).json({ message: "Site not found" });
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

      // Create punch with rounded timestamp
      const now = new Date();
      const roundedTime = roundPunch(now);

      const punch = await storage.createPunch({
        employeeId,
        siteId,
        type,
        at: roundedTime,
        deviceId,
        lat,
        lng,
        photoUrl,
      });

      res.json({ punch });
    } catch (error: any) {
      console.error("Punch error:", error);
      res.status(400).json({ message: error.message || "Punch failed" });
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

  // GET /api/sites/:id - Get site information
  app.get("/api/sites/:id", async (req, res) => {
    try {
      const siteId = parseInt(req.params.id);
      const site = await storage.getSite(siteId);
      
      if (!site) {
        return res.status(404).json({ message: "Site not found" });
      }

      res.json(site);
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

  const httpServer = createServer(app);

  return httpServer;
}
