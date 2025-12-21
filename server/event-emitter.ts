import { randomUUID } from "crypto";
import { storage } from "./storage";
import type { Punch, Employee, Job } from "@shared/schema";

export type TimeClockEventType = 
  | "TIME_PUNCH_IN" 
  | "TIME_PUNCH_OUT" 
  | "TIME_JOB_SWITCH" 
  | "TIME_PUNCH_EDITED";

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

type EventPayload = PunchEventPayload | JobSwitchEventPayload | PunchEditedEventPayload;

interface TimeClockEvent {
  eventId: string;
  eventType: TimeClockEventType;
  occurredAt: Date;
  tenantId: number;
  sourceSystem: "time_clock";
  payload: EventPayload;
  schemaVersion: number;
}

async function sendToEpoch(event: TimeClockEvent): Promise<boolean> {
  const epochApiUrl = process.env.EPOCH_API_URL;
  const epochApiKey = process.env.EPOCH_API_KEY;

  if (!epochApiUrl || !epochApiKey) {
    console.log("[EventEmitter] EPOCH not configured, skipping delivery");
    return false;
  }

  try {
    const response = await fetch(`${epochApiUrl}/events`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${epochApiKey}`,
      },
      body: JSON.stringify(event),
    });

    if (response.ok) {
      console.log(`[EventEmitter] Event ${event.eventId} delivered to EPOCH`);
      return true;
    } else {
      console.error(`[EventEmitter] EPOCH returned ${response.status}: ${await response.text()}`);
      return false;
    }
  } catch (error) {
    console.error("[EventEmitter] Failed to deliver to EPOCH:", error);
    return false;
  }
}

export async function emitTimeClockEvent(
  eventType: TimeClockEventType,
  tenantId: number,
  payload: EventPayload
): Promise<void> {
  const eventId = randomUUID();
  const occurredAt = new Date();

  const event: TimeClockEvent = {
    eventId,
    eventType,
    occurredAt,
    tenantId,
    sourceSystem: "time_clock",
    payload,
    schemaVersion: 1,
  };

  const delivered = await sendToEpoch(event);

  if (!delivered) {
    await storage.createOutboundEvent({
      eventId,
      eventType,
      occurredAt,
      tenantId,
      sourceSystem: "time_clock",
      payload: JSON.stringify(payload),
      schemaVersion: 1,
      status: "pending",
      attempts: 0,
    });
  }
}

export async function emitPunchEvent(
  type: "TIME_PUNCH_IN" | "TIME_PUNCH_OUT",
  punch: Punch,
  employee: Employee,
  job?: Job | null
): Promise<void> {
  const payload: PunchEventPayload = {
    employeeId: punch.employeeId,
    employeeExternalId: null,
    siteId: punch.siteId,
    timestamp: punch.at.toISOString(),
    punchId: punch.id,
    jobId: punch.jobId,
    jobCode: job?.code || null,
    deviceId: punch.deviceId,
    lat: punch.lat,
    lng: punch.lng,
  };

  await emitTimeClockEvent(type, employee.companyId, payload);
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

export async function retryPendingEvents(): Promise<{ processed: number; failed: number }> {
  const pendingEvents = await storage.getPendingOutboundEvents(50);
  let processed = 0;
  let failed = 0;

  for (const event of pendingEvents) {
    const attempts = event.attempts + 1;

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

      const delivered = await sendToEpoch(fullEvent);

      if (delivered) {
        await storage.updateOutboundEvent(event.id, {
          status: "sent",
          attempts,
          lastAttemptAt: new Date(),
        });
        processed++;
      } else {
        await storage.updateOutboundEvent(event.id, {
          status: attempts >= 5 ? "failed" : "pending",
          attempts,
          lastAttemptAt: new Date(),
          lastError: "Delivery failed",
        });
        failed++;
      }
    } catch (error) {
      await storage.updateOutboundEvent(event.id, {
        status: attempts >= 5 ? "failed" : "pending",
        attempts,
        lastAttemptAt: new Date(),
        lastError: error instanceof Error ? error.message : "Unknown error",
      });
      failed++;
    }
  }

  return { processed, failed };
}
