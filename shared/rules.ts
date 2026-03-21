/**
 * Business rules and utilities for timeclock functionality
 */

import { fromZonedTime } from "date-fns-tz";

/**
 * Round a punch timestamp to the nearest minute
 */
export function roundPunch(date: Date): Date {
  return new Date(Math.round(date.getTime() / 60000) * 60000);
}

/**
 * Check if an employee has an open shift (most recent punch was IN)
 * Note: Expects punches array ordered newest-first (descending by timestamp)
 */
export function hasOpenShift(punches: { type: "IN" | "OUT" }[]): boolean {
  if (punches.length === 0) return false;
  const mostRecentPunch = punches[0];
  return mostRecentPunch.type === "IN";
}

/**
 * Determine the next valid punch type based on current state
 */
export function getNextPunchType(currentlyIn: boolean): "IN" | "OUT" {
  return currentlyIn ? "OUT" : "IN";
}

/**
 * Validate punch sequence - ensures alternating IN/OUT
 */
export function validatePunchSequence(
  currentlyIn: boolean,
  requestedType: "IN" | "OUT"
): { valid: boolean; error?: string } {
  if (!currentlyIn && requestedType === "IN") {
    return { valid: true };
  }
  if (currentlyIn && requestedType === "OUT") {
    return { valid: true };
  }
  
  if (currentlyIn && requestedType === "IN") {
    return { valid: false, error: "You are already clocked in" };
  }
  
  return { valid: false, error: "You must clock in first" };
}

/**
 * Format punch time for display
 */
export function formatPunchTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/**
 * Format punch date and time for display
 */
export function formatPunchDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/**
 * Calculate distance between two GPS coordinates in meters (Haversine formula)
 */
export function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * Check if a point is inside a polygon (ray casting algorithm)
 */
export function isPointInPolygon(
  lat: number,
  lng: number,
  polygon: Array<{ lat: number; lng: number }>
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;

    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Validate geofence for a punch location
 */
export function validateGeofence(
  punchLat: number,
  punchLng: number,
  geofenceType: "none" | "radius" | "polygon",
  geofenceCenter: string | null,
  geofenceRadiusM: string | null,
  geofencePolygon: string | null
): { valid: boolean; error?: string; distance?: number } {
  if (geofenceType === "none") {
    return { valid: true };
  }

  if (geofenceType === "radius") {
    if (!geofenceCenter || !geofenceRadiusM) {
      return { valid: false, error: "Geofence not configured for this site" };
    }

    try {
      const [centerLat, centerLng] = geofenceCenter.split(",").map(Number);
      const radiusMeters = parseFloat(geofenceRadiusM);

      const distance = calculateDistance(punchLat, punchLng, centerLat, centerLng);

      if (distance > radiusMeters) {
        return {
          valid: false,
          error: `You are ${Math.round(distance)}m from the site (max ${Math.round(radiusMeters)}m)`,
          distance,
        };
      }

      return { valid: true, distance };
    } catch {
      return { valid: false, error: "Invalid geofence configuration" };
    }
  }

  if (geofenceType === "polygon") {
    if (!geofencePolygon) {
      return { valid: false, error: "Geofence not configured for this site" };
    }

    try {
      const polygon = JSON.parse(geofencePolygon) as Array<{ lat: number; lng: number }>;
      const inside = isPointInPolygon(punchLat, punchLng, polygon);

      if (!inside) {
        return { valid: false, error: "You are outside the allowed work area" };
      }

      return { valid: true };
    } catch {
      return { valid: false, error: "Invalid geofence configuration" };
    }
  }

  return { valid: false, error: "Unknown geofence type" };
}

/**
 * Calculate hours worked from punch pairs
 * Returns total hours as a decimal (e.g., 8.5 for 8 hours 30 minutes)
 * 
 * @param punches - Array of punch records (must be sorted by time)
 * @param rangeEnd - Optional end date to cap open shifts (for reporting)
 */
export function calculateHoursFromPunches(
  punches: Array<{ type: "IN" | "OUT"; at: Date | string }>,
  rangeEnd?: Date,
  rangeStart?: Date
): number {
  if (punches.length === 0) return 0;

  let totalMilliseconds = 0;
  let lastIn: Date | null = null;

  for (const punch of punches) {
    const punchTime = typeof punch.at === "string" ? new Date(punch.at) : punch.at;

    if (punch.type === "IN") {
      lastIn = punchTime;
    } else if (punch.type === "OUT" && lastIn) {
      // Calculate the overlap between the shift and the range window
      const shiftStart = lastIn.getTime();
      const shiftEnd = punchTime.getTime();
      
      // Clamp the shift to the range window if specified
      const effectiveStart = rangeStart ? Math.max(shiftStart, rangeStart.getTime()) : shiftStart;
      const effectiveEnd = rangeEnd ? Math.min(shiftEnd, rangeEnd.getTime()) : shiftEnd;
      
      // Only add duration if there's overlap
      if (effectiveEnd > effectiveStart) {
        totalMilliseconds += (effectiveEnd - effectiveStart);
      }
      
      lastIn = null;
    }
  }

  // If still clocked in, count time until now (never count future or "past future" hours for open shifts)
  if (lastIn) {
    const now = new Date().getTime();
    const shiftStart = lastIn.getTime();
    
    // For open shifts, ALWAYS cap at current time, never beyond
    // Even if rangeEnd is specified, we only count hours actually worked (up to now)
    const effectiveEnd = now;
    
    // Clamp start to range window if specified (but end is always "now" for open shifts)
    const effectiveStart = rangeStart ? Math.max(shiftStart, rangeStart.getTime()) : shiftStart;
    
    // If rangeEnd is specified and is before now, cap at rangeEnd instead
    const cappedEnd = rangeEnd ? Math.min(effectiveEnd, rangeEnd.getTime()) : effectiveEnd;
    
    // Only add duration if there's overlap within the range
    if (cappedEnd > effectiveStart) {
      totalMilliseconds += (cappedEnd - effectiveStart);
    }
  }

  // Convert milliseconds to hours
  return totalMilliseconds / (1000 * 60 * 60);
}

/**
 * Get start and end of today in a given timezone
 */
export function getTodayRange(tz: string): { start: Date; end: Date } {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  
  const parts = formatter.formatToParts(now);
  const year = parseInt(parts.find(p => p.type === "year")!.value);
  const month = parseInt(parts.find(p => p.type === "month")!.value) - 1;
  const day = parseInt(parts.find(p => p.type === "day")!.value);
  
  // Create midnight in the target timezone, then convert to UTC
  const localMidnight = new Date(year, month, day, 0, 0, 0, 0);
  const start = fromZonedTime(localMidnight, tz);
  
  const localEndOfDay = new Date(year, month, day, 23, 59, 59, 999);
  const end = fromZonedTime(localEndOfDay, tz);
  
  return { start, end };
}

/**
 * Get start and end of a week based on weekStartDay
 * Uses timezone-aware date calculation
 * @param baseDate - Optional date to calculate week range for (defaults to current date)
 */
export function getWeekRange(weekStartDay: number, tz: string, baseDate?: Date): { start: Date; end: Date } {
  const now = baseDate || new Date();
  
  // Get current date in the specified timezone
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  
  const parts = formatter.formatToParts(now);
  const year = parseInt(parts.find(p => p.type === "year")!.value);
  const month = parseInt(parts.find(p => p.type === "month")!.value) - 1;
  const day = parseInt(parts.find(p => p.type === "day")!.value);
  
  // Get day of week in the target timezone
  const dayFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "short",
  });
  const dayName = dayFormatter.format(now);
  const dayMap: { [key: string]: number } = {
    "Sun": 0, "Mon": 1, "Tue": 2, "Wed": 3, "Thu": 4, "Fri": 5, "Sat": 6
  };
  const currentDay = dayMap[dayName];
  
  // Calculate days difference to week start
  let daysToSubtract = currentDay - weekStartDay;
  if (daysToSubtract < 0) daysToSubtract += 7;
  
  // Calculate week start and end in local time
  const weekStartLocal = new Date(year, month, day - daysToSubtract, 0, 0, 0, 0);
  const weekEndLocal = new Date(year, month, day - daysToSubtract + 6, 23, 59, 59, 999);
  
  // Convert to UTC
  const start = fromZonedTime(weekStartLocal, tz);
  const end = fromZonedTime(weekEndLocal, tz);
  
  return { start, end };
}

/**
 * Get start and end of a pay period
 * Uses timezone-aware date calculation
 * @param baseDate - Optional date to calculate pay period for (defaults to current date)
 */
export function getPayPeriodRange(
  payPeriodType: "weekly" | "bi-weekly" | "semi-monthly" | "monthly",
  payPeriodStartDate: Date,
  weekStartDay: number,
  tz: string,
  baseDate?: Date
): { start: Date; end: Date } {
  const now = baseDate || new Date();
  
  if (payPeriodType === "weekly") {
    return getWeekRange(weekStartDay, tz, baseDate);
  }
  
  // Get current date in the specified timezone
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  
  const parts = formatter.formatToParts(now);
  const year = parseInt(parts.find(p => p.type === "year")!.value);
  const month = parseInt(parts.find(p => p.type === "month")!.value) - 1;
  const day = parseInt(parts.find(p => p.type === "day")!.value);
  
  const today = new Date(year, month, day);
  
  if (payPeriodType === "bi-weekly") {
    const startDate = new Date(payPeriodStartDate);
    const startDateLocal = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    
    const daysSinceStart = Math.floor((today.getTime() - startDateLocal.getTime()) / (1000 * 60 * 60 * 24));
    const periodNumber = Math.floor(daysSinceStart / 14);
    
    const periodStartLocal = new Date(startDateLocal);
    periodStartLocal.setDate(startDateLocal.getDate() + (periodNumber * 14));
    periodStartLocal.setHours(0, 0, 0, 0);
    
    const periodEndLocal = new Date(periodStartLocal);
    periodEndLocal.setDate(periodStartLocal.getDate() + 13);
    periodEndLocal.setHours(23, 59, 59, 999);
    
    const start = fromZonedTime(periodStartLocal, tz);
    const end = fromZonedTime(periodEndLocal, tz);
    
    return { start, end };
  }
  
  if (payPeriodType === "semi-monthly") {
    const currentDate = day;
    const currentMonth = month;
    const currentYear = year;
    
    if (currentDate <= 15) {
      const startLocal = new Date(currentYear, currentMonth, 1, 0, 0, 0);
      const endLocal = new Date(currentYear, currentMonth, 15, 23, 59, 59, 999);
      return {
        start: fromZonedTime(startLocal, tz),
        end: fromZonedTime(endLocal, tz),
      };
    } else {
      const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
      const startLocal = new Date(currentYear, currentMonth, 16, 0, 0, 0);
      const endLocal = new Date(currentYear, currentMonth, lastDayOfMonth, 23, 59, 59, 999);
      return {
        start: fromZonedTime(startLocal, tz),
        end: fromZonedTime(endLocal, tz),
      };
    }
  }
  
  if (payPeriodType === "monthly") {
    const currentMonth = month;
    const currentYear = year;
    const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    
    const startLocal = new Date(currentYear, currentMonth, 1, 0, 0, 0);
    const endLocal = new Date(currentYear, currentMonth, lastDayOfMonth, 23, 59, 59, 999);
    
    return {
      start: fromZonedTime(startLocal, tz),
      end: fromZonedTime(endLocal, tz),
    };
  }
  
  // Fallback to current month
  const currentMonth = month;
  const currentYear = year;
  const lastDayOfMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const startLocal = new Date(currentYear, currentMonth, 1, 0, 0, 0);
  const endLocal = new Date(currentYear, currentMonth, lastDayOfMonth, 23, 59, 59, 999);
  return {
    start: fromZonedTime(startLocal, tz),
    end: fromZonedTime(endLocal, tz),
  };
}

/**
 * Format hours as "X.XX hrs" or "Xh XXm"
 */
export function formatHours(hours: number, showMinutes = true): string {
  if (!showMinutes) {
    return `${hours.toFixed(2)} hrs`;
  }
  
  const wholeHours = Math.floor(hours);
  const minutes = Math.round((hours - wholeHours) * 60);
  
  if (minutes === 0) {
    return `${wholeHours}h`;
  }
  
  return `${wholeHours}h ${minutes}m`;
}
