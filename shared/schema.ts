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
  type: varchar("type", { length: 16 }).$type<"IN" | "OUT">().notNull(),
  at: timestamp("at", { withTimezone: true }).notNull(),
  lat: numeric("lat"),
  lng: numeric("lng"),
  deviceId: varchar("device_id", { length: 128 }),
});

// Relations
export const companiesRelations = relations(companies, ({ many }) => ({
  sites: many(sites),
  employees: many(employees),
}));

export const sitesRelations = relations(sites, ({ one, many }) => ({
  company: one(companies, {
    fields: [sites.companyId],
    references: [companies.id],
  }),
  employees: many(employees),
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

export const punchesRelations = relations(punches, ({ one }) => ({
  employee: one(employees, {
    fields: [punches.employeeId],
    references: [employees.id],
  }),
  site: one(sites, {
    fields: [punches.siteId],
    references: [sites.id],
  }),
}));

// Insert schemas
export const insertCompanySchema = createInsertSchema(companies).omit({
  id: true,
});

export const insertSiteSchema = createInsertSchema(sites).omit({
  id: true,
});

export const insertEmployeeSchema = createInsertSchema(employees).omit({
  id: true,
});

export const insertPunchSchema = createInsertSchema(punches).omit({
  id: true,
});

// Types
export type Company = typeof companies.$inferSelect;
export type InsertCompany = z.infer<typeof insertCompanySchema>;

export type Site = typeof sites.$inferSelect;
export type InsertSite = z.infer<typeof insertSiteSchema>;

export type Employee = typeof employees.$inferSelect;
export type InsertEmployee = z.infer<typeof insertEmployeeSchema>;

export type Punch = typeof punches.$inferSelect;
export type InsertPunch = z.infer<typeof insertPunchSchema>;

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
});

export type PinVerification = z.infer<typeof pinVerificationSchema>;
export type PunchRequest = z.infer<typeof punchRequestSchema>;
