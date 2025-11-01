import { sql, relations } from "drizzle-orm";
import { pgTable, serial, varchar, integer, boolean, timestamp, numeric } from "drizzle-orm/pg-core";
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
});

// Employees table
export const employees = pgTable("employees", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companies.id),
  siteId: integer("site_id").references(() => sites.id),
  displayName: varchar("display_name", { length: 64 }).notNull(),
  email: varchar("email", { length: 128 }).notNull(),
  pinHash: varchar("pin_hash", { length: 128 }).notNull(),
  faceTemplateUrl: varchar("face_template_url", { length: 512 }),
  role: varchar("role", { length: 16 }).$type<"employee" | "admin" | "payroll_admin">().notNull().default("employee"),
  active: boolean("active").default(true).notNull(),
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

// Relations
export const companiesRelations = relations(companies, ({ many, one }) => ({
  sites: many(sites),
  jobs: many(jobs),
  employees: many(employees),
  systemSettings: one(systemSettings),
  activityLogs: many(activityLogs),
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

export type PinVerification = z.infer<typeof pinVerificationSchema>;
export type PunchRequest = z.infer<typeof punchRequestSchema>;
export type UpdatePunch = z.infer<typeof updatePunchSchema>;
