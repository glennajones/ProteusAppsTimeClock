import type { Request, Response, NextFunction } from "express";
import crypto from "crypto";

const MAX_TIMESTAMP_DRIFT_SECONDS = 300; // 5 minutes

interface ProteusHeaders {
  source: string;
  signature: string;
  timestamp: string;
}

function getProteusHeaders(req: Request): ProteusHeaders | null {
  const source = req.headers["x-proteus-source"] as string | undefined;
  const signature = req.headers["x-proteus-signature"] as string | undefined;
  const timestamp = req.headers["x-proteus-timestamp"] as string | undefined;

  if (!source || !signature || !timestamp) {
    return null;
  }

  return { source, signature, timestamp };
}

function getApiKeyForSource(source: string): string | null {
  // API keys stored as environment variables: PROTEUS_KEY_{SOURCE}
  // e.g., PROTEUS_KEY_EPOCH, PROTEUS_KEY_HR_SYSTEM
  const envKey = `PROTEUS_KEY_${source.toUpperCase().replace(/-/g, "_")}`;
  return process.env[envKey] || null;
}

function computeHmacSignature(payload: string, apiKey: string, timestamp: string): string {
  // HMAC-SHA256 of timestamp + payload
  const message = `${timestamp}.${payload}`;
  return crypto.createHmac("sha256", apiKey).update(message).digest("hex");
}

function isTimestampValid(timestamp: string): { valid: boolean; error?: string } {
  const requestTime = parseInt(timestamp, 10);
  
  if (isNaN(requestTime)) {
    return { valid: false, error: "Invalid timestamp format" };
  }

  const now = Math.floor(Date.now() / 1000);
  const drift = Math.abs(now - requestTime);

  if (drift > MAX_TIMESTAMP_DRIFT_SECONDS) {
    return { 
      valid: false, 
      error: `Request timestamp too stale (${drift}s drift, max ${MAX_TIMESTAMP_DRIFT_SECONDS}s allowed)` 
    };
  }

  return { valid: true };
}

function verifySignature(payload: string, signature: string, apiKey: string, timestamp: string): boolean {
  const expectedSignature = computeHmacSignature(payload, apiKey, timestamp);
  
  // Use timing-safe comparison to prevent timing attacks
  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature, "hex"),
      Buffer.from(expectedSignature, "hex")
    );
  } catch {
    // Buffer lengths don't match or invalid hex
    return false;
  }
}

export function requireProteusAuth(req: Request, res: Response, next: NextFunction) {
  const headers = getProteusHeaders(req);

  if (!headers) {
    console.warn("[TrustBoundary] Missing required Proteus headers");
    return res.status(401).json({ 
      message: "Missing authentication headers",
      required: ["X-Proteus-Source", "X-Proteus-Signature", "X-Proteus-Timestamp"]
    });
  }

  // Validate timestamp freshness
  const timestampCheck = isTimestampValid(headers.timestamp);
  if (!timestampCheck.valid) {
    console.warn(`[TrustBoundary] Stale request from ${headers.source}: ${timestampCheck.error}`);
    return res.status(401).json({ message: timestampCheck.error });
  }

  // Get API key for this source
  const apiKey = getApiKeyForSource(headers.source);
  if (!apiKey) {
    console.warn(`[TrustBoundary] Unknown source: ${headers.source}`);
    return res.status(401).json({ message: "Unknown source" });
  }

  // Get raw body for signature verification
  const rawBody = JSON.stringify(req.body);

  // Verify HMAC signature
  if (!verifySignature(rawBody, headers.signature, apiKey, headers.timestamp)) {
    console.warn(`[TrustBoundary] Invalid signature from ${headers.source}`);
    return res.status(401).json({ message: "Invalid signature" });
  }

  // Attach source to request for downstream use
  (req as any).proteusSource = headers.source;

  console.log(`[TrustBoundary] Authenticated request from ${headers.source}`);
  next();
}

// Helper for external systems to generate valid signatures
export function generateSignature(payload: string, apiKey: string): { signature: string; timestamp: string } {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = computeHmacSignature(payload, apiKey, timestamp);
  return { signature, timestamp };
}
