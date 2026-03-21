// Referenced from javascript_database blueprint - adapted for timeclock
import { 
  companies, sites, jobs, employees, punches, systemSettings, activityLogs, punchAuditHistory,
  companyFeatures, apiIntegrationKeys, payRateAuditHistory, weeklyCertifications, outboundEvents,
  type Company, type InsertCompany,
  type Site, type InsertSite,
  type Job, type InsertJob,
  type Employee, type InsertEmployee,
  type Punch, type InsertPunch,
  type SystemSettings, type InsertSystemSettings,
  type ActivityLog, type InsertActivityLog,
  type PunchAuditHistory, type InsertPunchAuditHistory,
  type CompanyFeature, type InsertCompanyFeature,
  type ApiIntegrationKey, type InsertApiIntegrationKey,
  type PayRateAuditHistory, type InsertPayRateAuditHistory,
  type WeeklyCertification, type InsertWeeklyCertification,
  type OutboundEvent, type InsertOutboundEvent
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, gte, lte, lt } from "drizzle-orm";

export interface IStorage {
  // Company operations
  getCompany(id: number): Promise<Company | undefined>;
  createCompany(company: InsertCompany): Promise<Company>;
  updateCompany(id: number, data: Partial<Company>): Promise<Company | undefined>;
  
  // Site operations
  getSite(id: number): Promise<Site | undefined>;
  getSitesByCompany(companyId: number): Promise<Site[]>;
  createSite(site: InsertSite): Promise<Site>;
  updateSite(id: number, data: Partial<Site>): Promise<Site | undefined>;
  deleteSite(id: number): Promise<boolean>;
  
  // Job operations
  getJob(id: number): Promise<Job | undefined>;
  getJobsByCompany(companyId: number): Promise<Job[]>;
  getActiveJobs(companyId: number): Promise<Job[]>;
  createJob(job: InsertJob): Promise<Job>;
  updateJob(id: number, data: Partial<Job>): Promise<Job | undefined>;
  deleteJob(id: number): Promise<boolean>;
  
  // Employee operations (WorkerPersona)
  getEmployee(id: number): Promise<Employee | undefined>;
  getEmployeeByEmail(email: string): Promise<Employee | undefined>;
  getEmployeeByCanonicalId(canonicalId: string): Promise<Employee | undefined>;
  getEmployeesByCompany(companyId: number): Promise<Employee[]>;
  getEmployeesBySite(siteId: number): Promise<Employee[]>;
  getActiveEmployees(companyId: number): Promise<Employee[]>;
  createEmployee(employee: InsertEmployee): Promise<Employee>;
  updateEmployee(id: number, data: Partial<Employee>): Promise<Employee | undefined>;
  upsertEmployeeByCanonicalId(canonicalId: string, data: Omit<InsertEmployee, 'canonicalId'>): Promise<{ employee: Employee; created: boolean }>;
  
  // Punch operations
  getPunch(id: number): Promise<Punch | undefined>;
  getPunchesByEmployee(employeeId: number, limit?: number): Promise<Punch[]>;
  getPunchesBySite(siteId: number, limit?: number): Promise<Punch[]>;
  getLastPunchForEmployee(employeeId: number): Promise<Punch | undefined>;
  getEmployeeClockStatus(employeeId: number): Promise<"CLOCKED_IN" | "CLOCKED_OUT">;
  getPunchesByDateRange(companyId: number, startDate: Date, endDate: Date, employeeId?: number): Promise<Punch[]>;
  getPunchesByCompany(companyId: number, limit?: number): Promise<Punch[]>;
  createPunch(punch: InsertPunch): Promise<Punch>;
  updatePunch(id: number, data: Partial<Punch>): Promise<Punch | undefined>;
  
  // System Settings operations
  getSystemSettings(companyId: number): Promise<SystemSettings | undefined>;
  createSystemSettings(settings: InsertSystemSettings): Promise<SystemSettings>;
  updateSystemSettings(companyId: number, data: Partial<SystemSettings>): Promise<SystemSettings | undefined>;
  
  // Activity Log operations
  getActivityLogs(companyId: number, limit?: number): Promise<ActivityLog[]>;
  createActivityLog(log: InsertActivityLog): Promise<ActivityLog>;
  
  // Punch Audit History operations
  getPunchAuditHistory(punchId: number): Promise<PunchAuditHistory[]>;
  createPunchAuditHistory(audit: InsertPunchAuditHistory): Promise<PunchAuditHistory>;
  
  // Company Feature operations (licensing)
  getCompanyFeatures(companyId: number): Promise<CompanyFeature[]>;
  getCompanyFeature(companyId: number, featureKey: string): Promise<CompanyFeature | undefined>;
  createCompanyFeature(feature: InsertCompanyFeature): Promise<CompanyFeature>;
  updateCompanyFeature(id: number, data: Partial<CompanyFeature>): Promise<CompanyFeature | undefined>;
  
  // API Integration Key operations
  getApiIntegrationKeys(companyId: number): Promise<ApiIntegrationKey[]>;
  getApiIntegrationKeyByHash(keyHash: string): Promise<ApiIntegrationKey | undefined>;
  createApiIntegrationKey(key: InsertApiIntegrationKey): Promise<ApiIntegrationKey>;
  updateApiIntegrationKey(id: number, data: Partial<ApiIntegrationKey>): Promise<ApiIntegrationKey | undefined>;
  deleteApiIntegrationKey(id: number): Promise<boolean>;
  
  // Pay Rate Audit History operations
  getPayRateAuditHistory(companyId: number, employeeId?: number, jobId?: number): Promise<PayRateAuditHistory[]>;
  createPayRateAuditHistory(audit: InsertPayRateAuditHistory): Promise<PayRateAuditHistory>;
  
  // Weekly Certification operations
  createWeeklyCertification(certification: InsertWeeklyCertification): Promise<WeeklyCertification>;
  getWeeklyCertification(employeeId: number, weekStartDate: Date): Promise<WeeklyCertification | undefined>;
  getWeeklyCertificationsByCompany(companyId: number, weekStartDate?: Date): Promise<WeeklyCertification[]>;
  
  // Outbound Event operations (for EPOCH connector with async retry)
  createOutboundEvent(event: InsertOutboundEvent): Promise<OutboundEvent>;
  getRetryableOutboundEvents(limit?: number): Promise<OutboundEvent[]>;
  updateOutboundEvent(id: number, data: Partial<OutboundEvent>): Promise<OutboundEvent | undefined>;
}

export class DatabaseStorage implements IStorage {
  // Company operations
  async getCompany(id: number): Promise<Company | undefined> {
    const [company] = await db.select().from(companies).where(eq(companies.id, id));
    return company || undefined;
  }

  async createCompany(insertCompany: InsertCompany): Promise<Company> {
    const [company] = await db
      .insert(companies)
      .values(insertCompany)
      .returning();
    return company;
  }

  async updateCompany(id: number, data: Partial<Company>): Promise<Company | undefined> {
    const [company] = await db
      .update(companies)
      .set(data)
      .where(eq(companies.id, id))
      .returning();
    return company || undefined;
  }

  // Site operations
  async getSite(id: number): Promise<Site | undefined> {
    const [site] = await db.select().from(sites).where(eq(sites.id, id));
    return site || undefined;
  }

  async getSitesByCompany(companyId: number): Promise<Site[]> {
    return await db.select().from(sites).where(eq(sites.companyId, companyId));
  }

  async createSite(insertSite: InsertSite): Promise<Site> {
    const [site] = await db
      .insert(sites)
      .values(insertSite)
      .returning();
    return site;
  }

  async updateSite(id: number, data: Partial<Site>): Promise<Site | undefined> {
    const [site] = await db
      .update(sites)
      .set(data)
      .where(eq(sites.id, id))
      .returning();
    return site || undefined;
  }

  async deleteSite(id: number): Promise<boolean> {
    const result = await db
      .delete(sites)
      .where(eq(sites.id, id))
      .returning();
    return result.length > 0;
  }

  // Job operations
  async getJob(id: number): Promise<Job | undefined> {
    const [job] = await db.select().from(jobs).where(eq(jobs.id, id));
    return job || undefined;
  }

  async getJobsByCompany(companyId: number): Promise<Job[]> {
    return await db.select().from(jobs).where(eq(jobs.companyId, companyId));
  }

  async getActiveJobs(companyId: number): Promise<Job[]> {
    return await db
      .select()
      .from(jobs)
      .where(and(eq(jobs.companyId, companyId), eq(jobs.active, true)));
  }

  async createJob(insertJob: InsertJob): Promise<Job> {
    const [job] = await db
      .insert(jobs)
      .values(insertJob)
      .returning();
    return job;
  }

  async updateJob(id: number, data: Partial<Job>): Promise<Job | undefined> {
    const [job] = await db
      .update(jobs)
      .set(data)
      .where(eq(jobs.id, id))
      .returning();
    return job || undefined;
  }

  async deleteJob(id: number): Promise<boolean> {
    const result = await db
      .delete(jobs)
      .where(eq(jobs.id, id))
      .returning();
    return result.length > 0;
  }

  // Employee operations
  async getEmployee(id: number): Promise<Employee | undefined> {
    const [employee] = await db.select().from(employees).where(eq(employees.id, id));
    return employee || undefined;
  }

  async getEmployeeByEmail(email: string): Promise<Employee | undefined> {
    const [employee] = await db.select().from(employees).where(eq(employees.email, email));
    return employee || undefined;
  }

  async getEmployeesByCompany(companyId: number): Promise<Employee[]> {
    return await db.select().from(employees).where(eq(employees.companyId, companyId));
  }

  async getEmployeesBySite(siteId: number): Promise<Employee[]> {
    return await db.select().from(employees).where(eq(employees.siteId, siteId));
  }

  async getActiveEmployees(companyId: number): Promise<Employee[]> {
    return await db
      .select()
      .from(employees)
      .where(and(eq(employees.companyId, companyId), eq(employees.active, true)));
  }

  async createEmployee(insertEmployee: InsertEmployee): Promise<Employee> {
    const [employee] = await db
      .insert(employees)
      .values(insertEmployee)
      .returning();
    return employee;
  }

  async updateEmployee(id: number, data: Partial<Employee>): Promise<Employee | undefined> {
    const [employee] = await db
      .update(employees)
      .set(data)
      .where(eq(employees.id, id))
      .returning();
    return employee || undefined;
  }

  async getEmployeeByCanonicalId(canonicalId: string): Promise<Employee | undefined> {
    const [employee] = await db
      .select()
      .from(employees)
      .where(eq(employees.canonicalId, canonicalId));
    return employee || undefined;
  }

  async upsertEmployeeByCanonicalId(
    canonicalId: string,
    data: Omit<InsertEmployee, 'canonicalId'>
  ): Promise<{ employee: Employee; created: boolean }> {
    // Check if employee exists with this canonicalId
    const existing = await this.getEmployeeByCanonicalId(canonicalId);
    
    if (existing) {
      // Update existing employee
      const updated = await this.updateEmployee(existing.id, data);
      return { employee: updated!, created: false };
    } else {
      // Create new employee
      const created = await this.createEmployee({
        ...data,
        canonicalId,
      });
      return { employee: created, created: true };
    }
  }

  // Punch operations
  async getPunch(id: number): Promise<Punch | undefined> {
    const [punch] = await db.select().from(punches).where(eq(punches.id, id));
    return punch || undefined;
  }

  async getPunchesByEmployee(employeeId: number, limit: number = 100): Promise<Punch[]> {
    return await db
      .select()
      .from(punches)
      .where(eq(punches.employeeId, employeeId))
      .orderBy(desc(punches.id))
      .limit(limit);
  }

  async getPunchesBySite(siteId: number, limit: number = 100): Promise<Punch[]> {
    return await db
      .select()
      .from(punches)
      .where(eq(punches.siteId, siteId))
      .orderBy(desc(punches.id))
      .limit(limit);
  }

  async getLastPunchForEmployee(employeeId: number): Promise<Punch | undefined> {
    const [punch] = await db
      .select()
      .from(punches)
      .where(eq(punches.employeeId, employeeId))
      .orderBy(desc(punches.id))
      .limit(1);
    return punch || undefined;
  }

  async getEmployeeClockStatus(employeeId: number): Promise<"CLOCKED_IN" | "CLOCKED_OUT"> {
    const lastPunch = await this.getLastPunchForEmployee(employeeId);
    return lastPunch?.type === "IN" ? "CLOCKED_IN" : "CLOCKED_OUT";
  }

  async createPunch(insertPunch: InsertPunch): Promise<Punch> {
    const [punch] = await db
      .insert(punches)
      .values(insertPunch)
      .returning();
    return punch;
  }

  async updatePunch(id: number, data: Partial<Punch>): Promise<Punch | undefined> {
    const [punch] = await db
      .update(punches)
      .set(data)
      .where(eq(punches.id, id))
      .returning();
    return punch || undefined;
  }

  async getPunchesByDateRange(
    companyId: number,
    startDate: Date,
    endDate: Date,
    employeeId?: number
  ): Promise<Punch[]> {
    // First, get all employee IDs for this company
    const companyEmployees = await this.getEmployeesByCompany(companyId);
    const employeeIds = companyEmployees.map(e => e.id);
    
    if (employeeIds.length === 0) {
      return [];
    }

    // Build conditions for date range and optionally specific employee
    const conditions = [
      gte(punches.at, startDate),
      lte(punches.at, endDate),
    ];

    if (employeeId) {
      // Verify employee belongs to company
      if (!employeeIds.includes(employeeId)) {
        return [];
      }
      conditions.push(eq(punches.employeeId, employeeId));
    } else {
      // Filter to company employees using IN clause
      const { inArray } = await import("drizzle-orm");
      conditions.push(inArray(punches.employeeId, employeeIds));
    }

    return await db
      .select()
      .from(punches)
      .where(and(...conditions))
      .orderBy(desc(punches.id));
  }

  async getPunchesByCompany(companyId: number, limit: number = 1000): Promise<Punch[]> {
    // Get all employee IDs for this company
    const companyEmployees = await this.getEmployeesByCompany(companyId);
    const employeeIds = companyEmployees.map(e => e.id);
    
    if (employeeIds.length === 0) {
      return [];
    }

    const { inArray } = await import("drizzle-orm");
    return await db
      .select()
      .from(punches)
      .where(inArray(punches.employeeId, employeeIds))
      .orderBy(desc(punches.id))
      .limit(limit);
  }

  // System Settings operations
  async getSystemSettings(companyId: number): Promise<SystemSettings | undefined> {
    const [settings] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.companyId, companyId));
    return settings || undefined;
  }

  async createSystemSettings(insertSettings: InsertSystemSettings): Promise<SystemSettings> {
    const [settings] = await db
      .insert(systemSettings)
      .values(insertSettings)
      .returning();
    return settings;
  }

  async updateSystemSettings(companyId: number, data: Partial<SystemSettings>): Promise<SystemSettings | undefined> {
    const [settings] = await db
      .update(systemSettings)
      .set(data)
      .where(eq(systemSettings.companyId, companyId))
      .returning();
    return settings || undefined;
  }

  // Activity Log operations
  async getActivityLogs(companyId: number, limit: number = 100): Promise<ActivityLog[]> {
    return await db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.companyId, companyId))
      .orderBy(desc(activityLogs.createdAt))
      .limit(limit);
  }

  async createActivityLog(insertLog: InsertActivityLog): Promise<ActivityLog> {
    const [log] = await db
      .insert(activityLogs)
      .values(insertLog)
      .returning();
    return log;
  }

  // Punch Audit History operations
  async getPunchAuditHistory(punchId: number): Promise<PunchAuditHistory[]> {
    return await db
      .select()
      .from(punchAuditHistory)
      .where(eq(punchAuditHistory.punchId, punchId))
      .orderBy(desc(punchAuditHistory.changedAt));
  }

  async createPunchAuditHistory(insertAudit: InsertPunchAuditHistory): Promise<PunchAuditHistory> {
    const [audit] = await db
      .insert(punchAuditHistory)
      .values(insertAudit)
      .returning();
    return audit;
  }

  // Company Feature operations (licensing)
  async getCompanyFeatures(companyId: number): Promise<CompanyFeature[]> {
    return await db
      .select()
      .from(companyFeatures)
      .where(eq(companyFeatures.companyId, companyId));
  }

  async getCompanyFeature(companyId: number, featureKey: string): Promise<CompanyFeature | undefined> {
    const [feature] = await db
      .select()
      .from(companyFeatures)
      .where(and(eq(companyFeatures.companyId, companyId), eq(companyFeatures.featureKey, featureKey)));
    return feature || undefined;
  }

  async createCompanyFeature(insertFeature: InsertCompanyFeature): Promise<CompanyFeature> {
    // Check for existing feature to prevent duplicates
    const existing = await this.getCompanyFeature(insertFeature.companyId, insertFeature.featureKey);
    if (existing) {
      throw new Error(`Feature ${insertFeature.featureKey} already exists for this company`);
    }
    
    const [feature] = await db
      .insert(companyFeatures)
      .values(insertFeature)
      .returning();
    return feature;
  }

  async updateCompanyFeature(id: number, data: Partial<CompanyFeature>): Promise<CompanyFeature | undefined> {
    const [feature] = await db
      .update(companyFeatures)
      .set(data)
      .where(eq(companyFeatures.id, id))
      .returning();
    return feature || undefined;
  }

  // API Integration Key operations
  async getApiIntegrationKeys(companyId: number): Promise<ApiIntegrationKey[]> {
    return await db
      .select()
      .from(apiIntegrationKeys)
      .where(eq(apiIntegrationKeys.companyId, companyId))
      .orderBy(desc(apiIntegrationKeys.createdAt));
  }

  async getApiIntegrationKeyByHash(keyHash: string): Promise<ApiIntegrationKey | undefined> {
    const [key] = await db
      .select()
      .from(apiIntegrationKeys)
      .where(and(eq(apiIntegrationKeys.keyHash, keyHash), eq(apiIntegrationKeys.active, true)));
    return key || undefined;
  }

  async createApiIntegrationKey(insertKey: InsertApiIntegrationKey): Promise<ApiIntegrationKey> {
    const [key] = await db
      .insert(apiIntegrationKeys)
      .values(insertKey)
      .returning();
    return key;
  }

  async updateApiIntegrationKey(id: number, data: Partial<ApiIntegrationKey>): Promise<ApiIntegrationKey | undefined> {
    const [key] = await db
      .update(apiIntegrationKeys)
      .set(data)
      .where(eq(apiIntegrationKeys.id, id))
      .returning();
    return key || undefined;
  }

  async deleteApiIntegrationKey(id: number): Promise<boolean> {
    const result = await db
      .delete(apiIntegrationKeys)
      .where(eq(apiIntegrationKeys.id, id))
      .returning();
    return result.length > 0;
  }

  // Pay Rate Audit History operations
  async getPayRateAuditHistory(companyId: number, employeeId?: number, jobId?: number): Promise<PayRateAuditHistory[]> {
    let conditions = [eq(payRateAuditHistory.companyId, companyId)];
    
    if (employeeId !== undefined) {
      conditions.push(eq(payRateAuditHistory.employeeId, employeeId));
    }
    
    if (jobId !== undefined) {
      conditions.push(eq(payRateAuditHistory.jobId, jobId));
    }

    return await db
      .select()
      .from(payRateAuditHistory)
      .where(and(...conditions))
      .orderBy(desc(payRateAuditHistory.changedAt));
  }

  async createPayRateAuditHistory(insertAudit: InsertPayRateAuditHistory): Promise<PayRateAuditHistory> {
    const [audit] = await db
      .insert(payRateAuditHistory)
      .values(insertAudit)
      .returning();
    return audit;
  }

  // Weekly Certification operations
  async createWeeklyCertification(insertCertification: InsertWeeklyCertification): Promise<WeeklyCertification> {
    const [certification] = await db
      .insert(weeklyCertifications)
      .values(insertCertification)
      .returning();
    return certification;
  }

  async getWeeklyCertification(employeeId: number, weekStartDate: Date): Promise<WeeklyCertification | undefined> {
    const [certification] = await db
      .select()
      .from(weeklyCertifications)
      .where(
        and(
          eq(weeklyCertifications.employeeId, employeeId),
          eq(weeklyCertifications.weekStartDate, weekStartDate)
        )
      );
    return certification || undefined;
  }

  async getWeeklyCertificationsByCompany(companyId: number, weekStartDate?: Date): Promise<WeeklyCertification[]> {
    const conditions = [eq(weeklyCertifications.companyId, companyId)];
    if (weekStartDate) {
      conditions.push(eq(weeklyCertifications.weekStartDate, weekStartDate));
    }
    return await db
      .select()
      .from(weeklyCertifications)
      .where(and(...conditions))
      .orderBy(desc(weeklyCertifications.certifiedAt));
  }

  // Outbound Event operations (for EPOCH connector with async retry)
  async createOutboundEvent(insertEvent: InsertOutboundEvent): Promise<OutboundEvent> {
    const [event] = await db
      .insert(outboundEvents)
      .values(insertEvent)
      .returning();
    return event;
  }

  async getRetryableOutboundEvents(limit: number = 100): Promise<OutboundEvent[]> {
    const now = new Date();
    return await db
      .select()
      .from(outboundEvents)
      .where(
        and(
          eq(outboundEvents.status, "pending"),
          lte(outboundEvents.nextAttemptAt, now)
        )
      )
      .orderBy(outboundEvents.nextAttemptAt)
      .limit(limit);
  }

  async updateOutboundEvent(id: number, data: Partial<OutboundEvent>): Promise<OutboundEvent | undefined> {
    const [event] = await db
      .update(outboundEvents)
      .set(data)
      .where(eq(outboundEvents.id, id))
      .returning();
    return event || undefined;
  }
}

export const storage = new DatabaseStorage();
