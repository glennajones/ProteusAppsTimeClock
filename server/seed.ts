import { db } from "./db";
import { companies, sites, employees } from "@shared/schema";
import bcrypt from "bcrypt";

async function seed() {
  console.log("🌱 Seeding database...");

  try {
    // Create a test company with PIN authentication
    const [company] = await db
      .insert(companies)
      .values({
        name: "Demo Company",
        logoUrl: null,
        primaryColor: "#2563eb",
        secondaryColor: "#1e40af",
        authMethod: "pin",
      })
      .returning();

    console.log("✅ Created company:", company.name, "(Auth: PIN)");

    // Create a test site
    const [site] = await db
      .insert(sites)
      .values({
        companyId: company.id,
        name: "Main Office",
        tz: "America/New_York",
        address: "123 Main Street, New York, NY 10001",
        geofenceType: "none",
      })
      .returning();

    console.log("✅ Created site:", site.name);

    // Create test employees with PINs and face templates
    const testEmployees = [
      { 
        name: "John Smith", 
        email: "john@demo.com", 
        pin: "1234", 
        role: "employee" as const,
        faceTemplate: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD" // Sample face template for testing
      },
      { 
        name: "Jane Doe", 
        email: "jane@demo.com", 
        pin: "5678", 
        role: "employee" as const,
        faceTemplate: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAE" // Different face template
      },
      { 
        name: "Admin User", 
        email: "admin@demo.com", 
        pin: "9999", 
        role: "admin" as const,
        faceTemplate: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAF" // Different face template
      },
    ];

    for (const emp of testEmployees) {
      const pinHash = await bcrypt.hash(emp.pin, 10);
      
      const [employee] = await db
        .insert(employees)
        .values({
          companyId: company.id,
          displayName: emp.name,
          email: emp.email,
          pinHash,
          faceTemplateUrl: emp.faceTemplate,
          role: emp.role,
          active: true,
        })
        .returning();

      console.log(`✅ Created employee: ${employee.displayName} (PIN: ${emp.pin}, Face: enrolled)`);
    }

    console.log("\n🎉 Seeding completed successfully!");
    console.log("\nTest credentials:");
    console.log("- John Smith: PIN 1234");
    console.log("- Jane Doe: PIN 5678");
    console.log("- Admin User: PIN 9999");
    console.log("\nSite ID: 1 (Main Office)");

  } catch (error) {
    console.error("❌ Seeding failed:", error);
    throw error;
  } finally {
    process.exit(0);
  }
}

seed();
