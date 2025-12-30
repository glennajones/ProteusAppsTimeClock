import { db } from "../db";
import { employees } from "@shared/schema";
import { eq } from "drizzle-orm";

export async function resolveIdentity({ email, canonicalId }: { email?: string; canonicalId?: string }) {
  if (canonicalId) {
    const employee = await db.select().from(employees)
      .where(eq(employees.canonicalId, canonicalId)).limit(1);
    if (employee.length) return employee[0];
  }

  if (email) {
    const employee = await db.select().from(employees)
      .where(eq(employees.email, email)).limit(1);
    if (employee.length) return employee[0];
  }

  return null;
}
