import { sql, relations } from "drizzle-orm";
import { pgTable, serial, varchar, integer, boolean, timestamp, numeric, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Companies table
export const companies = pgTable("companies", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  logoUrl: varchar("logo_url", { length: 255 }),
  primaryColor: varchar("primary_color", { length: 16 }),
  secondaryColor: varchar("secondary_color", { length: 16 }),
  authMethod: varchar("auth_method", { length: 32 }).$type<"pin" | "face_recognition">().notNull().default("pin"),
  payPeriodType: varchar("pay_period_type", { length: 16 }).$type<"weekly" | "bi-weekly" | "semi-monthly" | "monthly">().notNull().default("bi-weekly"),
  payPeriodStartDate: timestamp("pay_period_start_date", { withTimezone: true }).notNull().default(sql`CURRENT_TIMESTAMP`),
  weekStartDay: integer("week_start_day").notNull().default(0), // 0 = Sunday, 1 = Monday, etc.
  jobTrackingMode: varchar("job_tracking_mode", { length: 32 }).$type<"none" | "select_at_punch" | "job_switching">().notNull().default("none"),
  requireWeeklyCertification: boolean("require_weekly_certification").default(false).notNull(),
});

// Sites table
export const sites = pgTable("sites", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id),
  name: varchar("name", { length: 128 }).notNull(),
  tz: varchar("tz", { length: 64 }).notNull(),
  address: varchar("address", { length: 255 }),
  geofenceType: varchar("geofence_type", { length: 16 }).$type<"none" | "radius" | "polygon">().notNull().default("none"),
  geofenceCenter: varchar("geofence_center", { length: 255 }),
  geofenceRadiusM: numeric("geofence_radius_m"),
  geofencePolygon: varchar("geofence_polygon", { length: 1000 }),
  active: boolean("active").default(true).notNull(),
});

// Jobs table (for job/activity tracking)
export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id),
  name: varchar("name", { length: 128 }).notNull(),
  code: varchar("code", { length: 16 }),
  active: boolean("active").default(true).notNull(),
  defaultPayRate: numeric("default_pay_rate", { precision: 10, scale: 2 }),
});

// Employees table (WorkerPersona - created via HUMAN_UPSERTED events)
export const employees = pgTable("employees", {
  id: serial("id").primaryKey(),
  canonicalId: uuid("canonical_id").notNull().unique().default(sql`gen_random_uuid()`), // External system's canonical ID for this worker
  companyId: integer("company_id").notNull().references(() => companies.id),
  siteId: integer("site_id").references(() => sites.id),
  displayName: varchar("display_name", { length: 64 }).notNull(),
  email: varchar("email", { length: 128 }).notNull(),
  pinHash: varchar("pin_hash", { length: 128 }).notNull(),
  faceTemplateUrl: varchar("face_template_url", { length: 512 }),
  role: varchar("role", { length: 16 }).$type<"employee" | "admin" | "payroll_admin">().notNull().default("employee"),
  active: boolean("active").default(true).notNull(), // clockStatus: active → enabled (true)
  payRate: numeric("pay_rate", { precision: 10, scale: 2 }),
});

// Punches table
export const punches = pgTable("punches", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id),
  siteId: integer("site_id").notNull().references(() => sites.id),
  jobId: integer("job_id").references(() => jobs.id),
  type: varchar("type", { length: 16 }).$type<"IN" | "OUT">().notNull(),
  at: timestamp("at", { withTimezone: true }).notNull(),
  lat: numeric("lat"),
  lng: numeric("lng"),
  deviceId: varchar("device_id", { length: 128 }),
});

// System Settings table (one row per company)
export const systemSettings = pgTable("system_settings", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id),
  maintenanceMode: boolean("maintenance_mode").default(false).notNull(),
  maintenanceModeMessage: varchar("maintenance_mode_message", { length: 255 }).default("System is currently under maintenance. Please try again later."),
  alertPunchFailures: boolean("alert_punch_failures").default(false).notNull(),
  alertGeofenceViolations: boolean("alert_geofence_violations").default(false).notNull(),
  alertEmail: varchar("alert_email", { length: 128 }),
});

// Activity Logs table (audit trail)
export const activityLogs = pgTable("activity_logs", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id),
  employeeId: integer("employee_id").references(() => employees.id),
  action: varchar("action", { length: 64 }).notNull(),
  entityType: varchar("entity_type", { length: 32 }),
  entityId: integer("entity_id"),
  details: varchar("details", { length: 500 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Punch Audit History table (detailed punch edit tracking)
export const punchAuditHistory = pgTable("punch_audit_history", {
  id: serial("id").primaryKey(),
  punchId: integer("punch_id").notNull().references(() => punches.id),
  changedBy: integer("changed_by").notNull().references(() => employees.id),
  changedAt: timestamp("changed_at", { withTimezone: true }).notNull().default(sql`CURRENT_TIMESTAMP`),
  
  // Original values (before change)
  originalType: varchar("original_type", { length: 16 }).$type<"IN" | "OUT">().notNull(),
  originalAt: timestamp("original_at", { withTimezone: true }).notNull(),
  originalJobId: integer("original_job_id"),
  
  // New values (after change)
  newType: varchar("new_type", { length: 16 }).$type<"IN" | "OUT">().notNull(),
  newAt: timestamp("new_at", { withTimezone: true }).notNull(),
  newJobId: integer("new_job_id"),
  
  // Optional reason/note
  reason: varchar("reason", { length: 500 }),
});

// Company Features table (licensing and premium features)
export const companyFeatures = pgTable("company_features", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id),
  featureKey: varchar("feature_key", { length: 64 }).notNull(),
  enabled: boolean("enabled").default(false).notNull(),
  licenseKey: varchar("license_key", { length: 128 }),
  activatedAt: timestamp("activated_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  activatedBy: integer("activated_by").references(() => employees.id),
}, (table) => ({
  uniqueCompanyFeature: { 
    columns: [table.companyId, table.featureKey],
    name: "company_features_company_id_feature_key_unique"
  }
}));

// API Integration Keys table (for premium HR system integrations)
export const apiIntegrationKeys = pgTable("api_integration_keys", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id),
  name: varchar("name", { length: 128 }).notNull(),
  keyHash: varchar("key_hash", { length: 128 }).notNull(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`CURRENT_TIMESTAMP`),
  createdBy: integer("created_by").notNull().references(() => employees.id),
  active: boolean("active").default(true).notNull(),
});

// Pay Rate Audit History table (track pay rate changes)
export const payRateAuditHistory = pgTable("pay_rate_audit_history", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id),
  employeeId: integer("employee_id").references(() => employees.id),
  jobId: integer("job_id").references(() => jobs.id),
  changedBy: integer("changed_by").notNull().references(() => employees.id),
  changedAt: timestamp("changed_at", { withTimezone: true }).notNull().default(sql`CURRENT_TIMESTAMP`),
  oldRate: numeric("old_rate", { precision: 10, scale: 2 }),
  newRate: numeric("new_rate", { precision: 10, scale: 2 }),
  reason: varchar("reason", { length: 500 }),
  source: varchar("source", { length: 32 }).$type<"manual" | "api_integration">().notNull().default("manual"),
});

// Weekly Certifications table (employee certifies weekly hour totals on Friday clock-out)
export const weeklyCertifications = pgTable("weekly_certifications", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id),
  companyId: integer("company_id").notNull().references(() => companies.id),
  weekStartDate: timestamp("week_start_date", { withTimezone: true }).notNull(),
  weekEndDate: timestamp("week_end_date", { withTimezone: true }).notNull(),
  totalHours: numeric("total_hours", { precision: 10, scale: 2 }).notNull(),
  certifiedAt: timestamp("certified_at", { withTimezone: true }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Outbound Events table (for EPOCH connector event emission with async retry)
export const outboundEvents = pgTable("outbound_events", {
  id: serial("id").primaryKey(),
  eventId: varchar("event_id", { length: 64 }).notNull(), // UUID
  eventType: varchar("event_type", { length: 64 }).$type<"PUNCH_RECORDED" | "TIME_JOB_SWITCH" | "TIME_PUNCH_EDITED">().notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  tenantId: integer("tenant_id").notNull(), // companyId
  sourceSystem: varchar("source_system", { length: 32 }).notNull().default("time_clock"),
  payload: varchar("payload", { length: 4000 }).notNull(), // JSON stringified payload
  schemaVersion: integer("schema_version").notNull().default(1),
  targetUrl: varchar("target_url", { length: 500 }), // EPOCH API URL
  headers: varchar("headers", { length: 1000 }), // JSON stringified headers
  status: varchar("status", { length: 16 }).$type<"pending" | "delivered" | "failed">().notNull().default("pending"),
  attemptCount: integer("attempt_count").notNull().default(0),
  lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }),
  lastError: varchar("last_error", { length: 500 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// Relations
export const companiesRelations = relations(companies, ({ many, one }) => ({
  sites: many(sites),
  jobs: many(jobs),
  employees: many(employees),
  systemSettings: one(systemSettings),
  activityLogs: many(activityLogs),
  companyFeatures: many(companyFeatures),
  apiIntegrationKeys: many(apiIntegrationKeys),
  payRateAuditHistory: many(payRateAuditHistory),
}));

export const sitesRelations = relations(sites, ({ one, many }) => ({
  company: one(companies, {
    fields: [sites.companyId],
    references: [companies.id],
  }),
  employees: many(employees),
  punches: many(punches),
}));

export const jobsRelations = relations(jobs, ({ one, many }) => ({
  company: one(companies, {
    fields: [jobs.companyId],
    references: [companies.id],
  }),
  punches: many(punches),
  payRateAuditHistory: many(payRateAuditHistory),
}));

export const employeesRelations = relations(employees, ({ one, many }) => ({
  company: one(companies, {
    fields: [employees.companyId],
    references: [companies.id],
  }),
  site: one(sites, {
    fields: [employees.siteId],
    references: [sites.id],
  }),
  punches: many(punches),
  payRateAuditHistory: many(payRateAuditHistory),
}));

export const punchesRelations = relations(punches, ({ one, many }) => ({
  employee: one(employees, {
    fields: [punches.employeeId],
    references: [employees.id],
  }),
  site: one(sites, {
    fields: [punches.siteId],
    references: [sites.id],
  }),
  job: one(jobs, {
    fields: [punches.jobId],
    references: [jobs.id],
  }),
  auditHistory: many(punchAuditHistory),
}));

export const punchAuditHistoryRelations = relations(punchAuditHistory, ({ one }) => ({
  punch: one(punches, {
    fields: [punchAuditHistory.punchId],
    references: [punches.id],
  }),
  changedByEmployee: one(employees, {
    fields: [punchAuditHistory.changedBy],
    references: [employees.id],
  }),
  originalJob: one(jobs, {
    fields: [punchAuditHistory.originalJobId],
    references: [jobs.id],
  }),
  newJob: one(jobs, {
    fields: [punchAuditHistory.newJobId],
    references: [jobs.id],
  }),
}));

export const systemSettingsRelations = relations(systemSettings, ({ one }) => ({
  company: one(companies, {
    fields: [systemSettings.companyId],
    references: [companies.id],
  }),
}));

export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  company: one(companies, {
    fields: [activityLogs.companyId],
    references: [companies.id],
  }),
  employee: one(employees, {
    fields: [activityLogs.employeeId],
    references: [employees.id],
  }),
}));

export const companyFeaturesRelations = relations(companyFeatures, ({ one }) => ({
  company: one(companies, {
    fields: [companyFeatures.companyId],
    references: [companies.id],
  }),
  activatedByEmployee: one(employees, {
    fields: [companyFeatures.activatedBy],
    references: [employees.id],
  }),
}));

export const apiIntegrationKeysRelations = relations(apiIntegrationKeys, ({ one }) => ({
  company: one(companies, {
    fields: [apiIntegrationKeys.companyId],
    references: [companies.id],
  }),
  createdByEmployee: one(employees, {
    fields: [apiIntegrationKeys.createdBy],
    references: [employees.id],
  }),
}));

export const weeklyCertificationsRelations = relations(weeklyCertifications, ({ one }) => ({
  employee: one(employees, {
    fields: [weeklyCertifications.employeeId],
    references: [employees.id],
  }),
  company: one(companies, {
    fields: [weeklyCertifications.companyId],
    references: [companies.id],
  }),
}));

export const payRateAuditHistoryRelations = relations(payRateAuditHistory, ({ one }) => ({
  company: one(companies, {
    fields: [payRateAuditHistory.companyId],
    references: [companies.id],
  }),
  employee: one(employees, {
    fields: [payRateAuditHistory.employeeId],
    references: [employees.id],
  }),
  job: one(jobs, {
    fields: [payRateAuditHistory.jobId],
    references: [jobs.id],
  }),
  changedByEmployee: one(employees, {
    fields: [payRateAuditHistory.changedBy],
    references: [employees.id],
  }),
}));

// Insert schemas
export const insertCompanySchema = createInsertSchema(companies).omit({
  id: true,
});

export const insertSiteSchema = createInsertSchema(sites).omit({
  id: true,
});

export const insertJobSchema = createInsertSchema(jobs).omit({
  id: true,
});

export const insertEmployeeSchema = createInsertSchema(employees).omit({
  id: true,
});

export const insertPunchSchema = createInsertSchema(punches).omit({
  id: true,
});

export const insertSystemSettingsSchema = createInsertSchema(systemSettings).omit({
  id: true,
});

export const insertActivityLogSchema = createInsertSchema(activityLogs).omit({
  id: true,
  createdAt: true,
});

export const insertPunchAuditHistorySchema = createInsertSchema(punchAuditHistory).omit({
  id: true,
  changedAt: true,
});

export const insertCompanyFeatureSchema = createInsertSchema(companyFeatures).omit({
  id: true,
});

export const insertApiIntegrationKeySchema = createInsertSchema(apiIntegrationKeys).omit({
  id: true,
  createdAt: true,
});

export const insertPayRateAuditHistorySchema = createInsertSchema(payRateAuditHistory).omit({
  id: true,
  changedAt: true,
});

export const insertWeeklyCertificationSchema = createInsertSchema(weeklyCertifications).omit({
  id: true,
  certifiedAt: true,
});

export const insertOutboundEventSchema = createInsertSchema(outboundEvents).omit({
  id: true,
  createdAt: true,
});

// Types
export type Company = typeof companies.$inferSelect;
export type InsertCompany = z.infer<typeof insertCompanySchema>;

export type Site = typeof sites.$inferSelect;
export type InsertSite = z.infer<typeof insertSiteSchema>;

export type Job = typeof jobs.$inferSelect;
export type InsertJob = z.infer<typeof insertJobSchema>;

export type Employee = typeof employees.$inferSelect;
export type InsertEmployee = z.infer<typeof insertEmployeeSchema>;

export type Punch = typeof punches.$inferSelect;
export type InsertPunch = z.infer<typeof insertPunchSchema>;

export type SystemSettings = typeof systemSettings.$inferSelect;
export type InsertSystemSettings = z.infer<typeof insertSystemSettingsSchema>;

export type ActivityLog = typeof activityLogs.$inferSelect;
export type InsertActivityLog = z.infer<typeof insertActivityLogSchema>;

export type PunchAuditHistory = typeof punchAuditHistory.$inferSelect;
export type InsertPunchAuditHistory = z.infer<typeof insertPunchAuditHistorySchema>;

export type CompanyFeature = typeof companyFeatures.$inferSelect;
export type InsertCompanyFeature = z.infer<typeof insertCompanyFeatureSchema>;

export type ApiIntegrationKey = typeof apiIntegrationKeys.$inferSelect;
export type InsertApiIntegrationKey = z.infer<typeof insertApiIntegrationKeySchema>;

export type PayRateAuditHistory = typeof payRateAuditHistory.$inferSelect;
export type InsertPayRateAuditHistory = z.infer<typeof insertPayRateAuditHistorySchema>;

export type WeeklyCertification = typeof weeklyCertifications.$inferSelect;
export type InsertWeeklyCertification = z.infer<typeof insertWeeklyCertificationSchema>;

export type OutboundEvent = typeof outboundEvents.$inferSelect;
export type InsertOutboundEvent = z.infer<typeof insertOutboundEventSchema>;

// Additional schemas for API operations
export const pinVerificationSchema = z.object({
  pin: z.string().length(4, "PIN must be 4 digits"),
  siteId: z.number().int().positive(),
});

export const punchRequestSchema = z.object({
  employeeId: z.number().int().positive(),
  siteId: z.number().int().positive(),
  type: z.enum(["IN", "OUT"]),
  pin: z.string().length(4, "PIN must be 4 digits").optional(),
  faceImageData: z.string().optional(), // Base64 image for face recognition
  deviceId: z.string().optional(),
  lat: z.string().optional(),
  lng: z.string().optional(),
  jobId: z.number().int().positive().nullable().optional(),
});

export const updatePunchSchema = z.object({
  type: z.enum(["IN", "OUT"]).optional(),
  at: z.string().optional(), // ISO timestamp string
  jobId: z.number().int().positive().nullable().optional(),
  reason: z.string().max(500).optional(), // Optional reason for the change
});

export const updatePayRateSchema = z.object({
  payRate: z.number().nullable(),
  reason: z.string().max(500).optional(),
});

export const activateLicenseSchema = z.object({
  featureKey: z.string(),
  licenseKey: z.string(),
});

export const createApiKeySchema = z.object({
  name: z.string().min(1).max(128),
});

export const updateApiIntegrationPayRatesSchema = z.object({
  updates: z.array(z.object({
    employeeId: z.number().int().positive().optional(),
    jobId: z.number().int().positive().optional(),
    payRate: z.number().nullable(),
  })),
  apiKey: z.string(),
});

export type PinVerification = z.infer<typeof pinVerificationSchema>;
export type PunchRequest = z.infer<typeof punchRequestSchema>;
export type UpdatePunch = z.infer<typeof updatePunchSchema>;
export type UpdatePayRate = z.infer<typeof updatePayRateSchema>;
export type ActivateLicense = z.infer<typeof activateLicenseSchema>;
export type CreateApiKey = z.infer<typeof createApiKeySchema>;
export type UpdateApiIntegrationPayRates = z.infer<typeof updateApiIntegrationPayRatesSchema>;
