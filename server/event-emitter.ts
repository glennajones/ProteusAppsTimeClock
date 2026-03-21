import { randomUUID, createHmac } from "crypto";
import { storage } from "./storage";
import type { Punch, Employee, Job } from "@shared/schema";

export type TimeClockEventType = 
  | "PUNCH_RECORDED"
  | "TIME_JOB_SWITCH" 
  | "TIME_PUNCH_EDITED";

const MAX_ATTEMPTS = 10;
const RETRY_INTERVAL_MS = 60 * 1000; // 60 seconds

// PUNCH_RECORDED payload - no PII beyond canonicalId
interface PunchRecordedPayload {
  event: "PUNCH_RECORDED";
  canonicalId: string;
  workerId: number;
  type: "IN" | "OUT";
  siteId: number;
  jobId: number | null;
  timestamp: string;
  deviceId: string | null;
}

interface BaseEventPayload {
  employeeId: number;
  employeeExternalId?: string | null;
  siteId: number;
  timestamp: string;
}

interface PunchEventPayload extends BaseEventPayload {
  punchId: number;
  jobId?: number | null;
  jobCode?: string | null;
  deviceId?: string | null;
  lat?: string | null;
  lng?: string | null;
}

interface JobSwitchEventPayload extends BaseEventPayload {
  fromJobId: number | null;
  fromJobCode?: string | null;
  toJobId: number;
  toJobCode?: string | null;
  outPunchId: number;
  inPunchId: number;
}

interface PunchEditedEventPayload extends BaseEventPayload {
  punchId: number;
  editedBy: number;
  reason?: string | null;
  changes: {
    field: string;
    oldValue: string | null;
    newValue: string | null;
  }[];
}

type EventPayload = PunchRecordedPayload | PunchEventPayload | JobSwitchEventPayload | PunchEditedEventPayload;

interface TimeClockEvent {
  eventId: string;
  eventType: TimeClockEventType;
  occurredAt: Date;
  tenantId: number;
  sourceSystem: "time_clock";
  payload: EventPayload;
  schemaVersion: number;
}

function calculateBackoffMinutes(attemptCount: number): number {
  return attemptCount * attemptCount; // attemptCount^2 minutes
}

function calculateNextAttemptAt(attemptCount: number): Date {
  const backoffMinutes = calculateBackoffMinutes(attemptCount);
  const nextAttempt = new Date();
  nextAttempt.setMinutes(nextAttempt.getMinutes() + backoffMinutes);
  return nextAttempt;
}

async function sendToEpoch(
  event: TimeClockEvent, 
  targetUrl?: string, 
  headers?: Record<string, string>
): Promise<{ success: boolean; error?: string }> {
  const epochApiUrl = targetUrl || process.env.EPOCH_API_URL;
  const epochApiKey = process.env.EPOCH_API_KEY;

  if (!epochApiUrl) {
    return { success: false, error: "EPOCH_API_URL not configured" };
  }

  if (!epochApiKey) {
    return { success: false, error: "EPOCH_API_KEY not configured" };
  }

  const requestHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${epochApiKey}`,
    ...headers,
  };

  try {
    const response = await fetch(`${epochApiUrl}/events`, {
      method: "POST",
      headers: requestHeaders,
      body: JSON.stringify(event),
    });

    if (response.ok) {
      console.log(`[EventEmitter] Event ${event.eventId} delivered to EPOCH`);
      return { success: true };
    } else {
      const errorText = await response.text();
      console.error(`[EventEmitter] EPOCH returned ${response.status}: ${errorText}`);
      return { success: false, error: `HTTP ${response.status}: ${errorText}` };
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("[EventEmitter] Failed to deliver to EPOCH:", errorMessage);
    return { success: false, error: errorMessage };
  }
}

export async function emitTimeClockEvent(
  eventType: TimeClockEventType,
  tenantId: number,
  payload: EventPayload
): Promise<void> {
  const eventId = randomUUID();
  const occurredAt = new Date();
  const epochApiUrl = process.env.EPOCH_API_URL;

  const event: TimeClockEvent = {
    eventId,
    eventType,
    occurredAt,
    tenantId,
    sourceSystem: "time_clock",
    payload,
    schemaVersion: 1,
  };

  // Attempt immediate delivery
  const result = await sendToEpoch(event);

  if (!result.success) {
    // Persist for retry with exponential backoff
    const attemptCount = 1;
    const nextAttemptAt = calculateNextAttemptAt(attemptCount);
    
    console.log(`[EventEmitter] Enqueueing event ${eventId} for retry at ${nextAttemptAt.toISOString()}`);
    
    try {
      await storage.createOutboundEvent({
        eventId,
        eventType,
        occurredAt,
        tenantId,
        sourceSystem: "time_clock",
        payload: JSON.stringify(payload),
        schemaVersion: 1,
        targetUrl: epochApiUrl || null,
        headers: null,
        status: "pending",
        attemptCount,
        lastAttemptAt: new Date(),
        nextAttemptAt,
        lastError: result.error || null,
      });
    } catch (error) {
      // Never throw - just log the error
      console.error("[EventEmitter] Failed to persist event for retry:", error);
    }
  }
}

async function sendToKentro(punch: Punch, employee: Employee): Promise<void> {
  console.log("📡 sendToKentro invoked");
  
  const kentroUrl = process.env.KENTRO_URL;
  const apiKey = process.env.PROTEUS_API_KEY_KENTRO;
  
  if (!kentroUrl || !apiKey) {
    return;
  }

  const payload = {
    type: "PUNCH_RECORDED",
    punch: {
      id: punch.id,
      employeeId: punch.employeeId,
      siteId: punch.siteId,
      jobId: punch.jobId,
      type: punch.type,
      at: punch.at.toISOString(),
      deviceId: punch.deviceId,
    },
    employee: {
      id: employee.id,
      canonicalId: employee.canonicalId,
      email: employee.email,
      companyId: employee.companyId,
    },
  };

  const timestamp = Math.floor(Date.now() / 1000).toString();
  const bodyStr = JSON.stringify(payload);
  const message = `${timestamp}.${bodyStr}`;
  const signature = createHmac("sha256", apiKey).update(message).digest("hex");

  console.log("🔐 HMAC prepared, sending webhook →", `${kentroUrl}/api/timeclock/webhook`);

  fetch(`${kentroUrl}/api/timeclock/webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Proteus-Source": "TIMECLOCK",
      "X-Proteus-Timestamp": timestamp,
      "X-Proteus-Signature": signature,
    },
    body: bodyStr,
  })
    .then(r => console.log("[Webhook->Kentro] status:", r.status))
    .catch(err => console.error("[Webhook->Kentro] ERROR:", err.message));
}

export async function emitPunchEvent(
  punch: Punch,
  employee: Employee
): Promise<void> {
  console.log("🔥 emitPunchEvent fired:", punch.type, "Employee:", employee.id);
  
  // PUNCH_RECORDED payload - no PII beyond canonicalId
  const payload: PunchRecordedPayload = {
    event: "PUNCH_RECORDED",
    canonicalId: employee.canonicalId,
    workerId: punch.employeeId,
    type: punch.type as "IN" | "OUT",
    siteId: punch.siteId,
    jobId: punch.jobId,
    timestamp: punch.at.toISOString(),
    deviceId: punch.deviceId,
  };

  // Emit to EPOCH (primary integration)
  await emitTimeClockEvent("PUNCH_RECORDED", employee.companyId, payload);

  // Also sync to Kentro if configured (fire-and-forget)
  console.log("🚀 sending to Kentro (if configured)");
  sendToKentro(punch, employee).catch(() => {});
}

export async function emitJobSwitchEvent(
  outPunch: Punch,
  inPunch: Punch,
  employee: Employee,
  fromJob: Job | null,
  toJob: Job
): Promise<void> {
  const payload: JobSwitchEventPayload = {
    employeeId: inPunch.employeeId,
    employeeExternalId: null,
    siteId: inPunch.siteId,
    timestamp: inPunch.at.toISOString(),
    fromJobId: outPunch.jobId,
    fromJobCode: fromJob?.code || null,
    toJobId: toJob.id,
    toJobCode: toJob.code,
    outPunchId: outPunch.id,
    inPunchId: inPunch.id,
  };

  await emitTimeClockEvent("TIME_JOB_SWITCH", employee.companyId, payload);
}

export async function emitPunchEditedEvent(
  punch: Punch,
  employee: Employee,
  editedBy: number,
  changes: { field: string; oldValue: string | null; newValue: string | null }[],
  reason?: string | null
): Promise<void> {
  const payload: PunchEditedEventPayload = {
    employeeId: punch.employeeId,
    employeeExternalId: null,
    siteId: punch.siteId,
    timestamp: punch.at.toISOString(),
    punchId: punch.id,
    editedBy,
    reason,
    changes,
  };

  await emitTimeClockEvent("TIME_PUNCH_EDITED", employee.companyId, payload);
}

export async function retryPendingEvents(): Promise<{ processed: number; delivered: number; failed: number }> {
  const pendingEvents = await storage.getRetryableOutboundEvents(50);
  let processed = 0;
  let delivered = 0;
  let failed = 0;

  for (const event of pendingEvents) {
    processed++;
    const newAttemptCount = event.attemptCount + 1;

    try {
      const fullEvent: TimeClockEvent = {
        eventId: event.eventId,
        eventType: event.eventType,
        occurredAt: event.occurredAt,
        tenantId: event.tenantId,
        sourceSystem: "time_clock",
        payload: JSON.parse(event.payload),
        schemaVersion: event.schemaVersion,
      };

      const headers = event.headers ? JSON.parse(event.headers) : undefined;
      const result = await sendToEpoch(fullEvent, event.targetUrl || undefined, headers);

      if (result.success) {
        console.log(`[EventEmitter] Retry success for event ${event.eventId}`);
        await storage.updateOutboundEvent(event.id, {
          status: "delivered",
          attemptCount: newAttemptCount,
          lastAttemptAt: new Date(),
          lastError: null,
        });
        delivered++;
      } else {
        const nextAttemptAt = calculateNextAttemptAt(newAttemptCount);
        const isPermanentFailure = newAttemptCount >= MAX_ATTEMPTS;
        
        if (isPermanentFailure) {
          console.error(`[EventEmitter] Permanent failure for event ${event.eventId} after ${newAttemptCount} attempts`);
        } else {
          console.log(`[EventEmitter] Retry attempt ${newAttemptCount} failed for event ${event.eventId}, next retry at ${nextAttemptAt.toISOString()}`);
        }

        await storage.updateOutboundEvent(event.id, {
          status: isPermanentFailure ? "failed" : "pending",
          attemptCount: newAttemptCount,
          lastAttemptAt: new Date(),
          nextAttemptAt: isPermanentFailure ? null : nextAttemptAt,
          lastError: result.error || "Delivery failed",
        });
        failed++;
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      const nextAttemptAt = calculateNextAttemptAt(newAttemptCount);
      const isPermanentFailure = newAttemptCount >= MAX_ATTEMPTS;

      console.error(`[EventEmitter] Error processing event ${event.eventId}:`, errorMessage);

      await storage.updateOutboundEvent(event.id, {
        status: isPermanentFailure ? "failed" : "pending",
        attemptCount: newAttemptCount,
        lastAttemptAt: new Date(),
        nextAttemptAt: isPermanentFailure ? null : nextAttemptAt,
        lastError: errorMessage,
      });
      failed++;
    }
  }

  if (processed > 0) {
    console.log(`[EventEmitter] Retry batch complete: ${delivered} delivered, ${failed} failed`);
  }

  return { processed, delivered, failed };
}

let retryWorkerInterval: NodeJS.Timeout | null = null;

export function startRetryWorker(): void {
  if (retryWorkerInterval) {
    console.log("[EventEmitter] Retry worker already running");
    return;
  }

  console.log("[EventEmitter] Starting retry worker (60s interval)");
  
  retryWorkerInterval = setInterval(async () => {
    try {
      await retryPendingEvents();
    } catch (error) {
      console.error("[EventEmitter] Retry worker error:", error);
    }
  }, RETRY_INTERVAL_MS);
}

export function stopRetryWorker(): void {
  if (retryWorkerInterval) {
    clearInterval(retryWorkerInterval);
    retryWorkerInterval = null;
    console.log("[EventEmitter] Retry worker stopped");
  }
}
