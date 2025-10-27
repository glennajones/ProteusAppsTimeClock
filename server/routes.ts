import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import bcrypt from "bcrypt";
import { roundPunch, hasOpenShift, validatePunchSequence, validateGeofence } from "@shared/rules";
import { punchRequestSchema, pinVerificationSchema } from "@shared/schema";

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

      res.json({ employee: matchedEmployee });
    } catch (error: any) {
      console.error("Face verification error:", error);
      res.status(400).json({ message: error.message || "Verification failed" });
    }
  });

  // POST /api/kiosk/punch - Record a punch
  app.post("/api/kiosk/punch", async (req, res) => {
    try {
      const { employeeId, siteId, type, pin, faceImageData, deviceId, lat, lng } = punchRequestSchema.parse(req.body);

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

  const httpServer = createServer(app);

  return httpServer;
}
