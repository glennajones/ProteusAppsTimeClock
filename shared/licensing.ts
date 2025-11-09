import crypto from "crypto";

const VALID_FEATURE_KEYS = [
  "api_integration",
  "advanced_reporting",
  "custom_branding",
] as const;

export type FeatureKey = typeof VALID_FEATURE_KEYS[number];

export interface LicenseValidationResult {
  valid: boolean;
  featureKey?: FeatureKey;
  expiresAt?: Date;
  error?: string;
}

const SECRET_SALT = process.env.LICENSE_SECRET_SALT || "timeclock-kit-default-salt-change-in-production";

export function generateLicenseKey(
  featureKey: FeatureKey,
  companyId: number,
  expiresAt: Date | null = null
): string {
  const expiryTimestamp = expiresAt ? expiresAt.getTime() : 0;
  const payload = `${featureKey}:${companyId}:${expiryTimestamp}`;
  
  const hash = crypto
    .createHmac("sha256", SECRET_SALT)
    .update(payload)
    .digest("hex")
    .substring(0, 16)
    .toUpperCase();
  
  const encoded = Buffer.from(payload).toString("base64");
  
  return `TK-${hash}-${encoded}`;
}

export function validateLicenseKey(
  licenseKey: string,
  featureKey: FeatureKey,
  companyId: number
): LicenseValidationResult {
  try {
    if (!licenseKey.startsWith("TK-")) {
      return { valid: false, error: "Invalid license key format" };
    }

    const parts = licenseKey.substring(3).split("-");
    if (parts.length !== 2) {
      return { valid: false, error: "Invalid license key format" };
    }

    const [providedHash, encoded] = parts;
    const payload = Buffer.from(encoded, "base64").toString("utf-8");
    const [keyFeature, keyCompanyId, expiryTimestamp] = payload.split(":");

    if (keyFeature !== featureKey) {
      return { valid: false, error: "License key is for a different feature" };
    }

    if (parseInt(keyCompanyId) !== companyId) {
      return { valid: false, error: "License key is for a different company" };
    }

    const expectedHash = crypto
      .createHmac("sha256", SECRET_SALT)
      .update(payload)
      .digest("hex")
      .substring(0, 16)
      .toUpperCase();

    if (providedHash !== expectedHash) {
      return { valid: false, error: "License key signature is invalid" };
    }

    const expiry = parseInt(expiryTimestamp);
    if (expiry > 0) {
      const expiresAt = new Date(expiry);
      if (expiresAt < new Date()) {
        return { valid: false, error: "License key has expired", expiresAt };
      }
      return { valid: true, featureKey: keyFeature as FeatureKey, expiresAt };
    }

    return { valid: true, featureKey: keyFeature as FeatureKey };
  } catch (error) {
    return { valid: false, error: "Failed to validate license key" };
  }
}

export function isFeatureEnabled(
  featureKey: FeatureKey,
  features: Array<{ featureKey: string; enabled: boolean; expiresAt: Date | null }>
): boolean {
  const feature = features.find((f) => f.featureKey === featureKey);
  if (!feature || !feature.enabled) {
    return false;
  }

  if (feature.expiresAt && feature.expiresAt < new Date()) {
    return false;
  }

  return true;
}

export { VALID_FEATURE_KEYS };
