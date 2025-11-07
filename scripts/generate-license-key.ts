import { generateLicenseKey } from "../shared/licensing";

// Generate a sample license key for testing
// Company ID: 1 (Demo Company)
// Feature: api_integration (Premium API Integration)
// Expiry: Never expires (null)

const companyId = 1;
const featureKey = "api_integration";
const expiresAt = null; // No expiration

const licenseKey = generateLicenseKey(featureKey, companyId, expiresAt);

console.log("\n🔑 SAMPLE LICENSE KEY GENERATED");
console.log("================================");
console.log(`Feature: ${featureKey}`);
console.log(`Company ID: ${companyId}`);
console.log(`Expires: Never`);
console.log(`\nLicense Key:\n${licenseKey}`);
console.log("\n📋 Copy this key and paste it in Admin Settings > Features tab");
console.log("================================\n");
