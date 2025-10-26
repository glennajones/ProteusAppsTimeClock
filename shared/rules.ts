/**
 * Business rules and utilities for timeclock functionality
 */

/**
 * Round a punch timestamp to the nearest minute
 */
export function roundPunch(date: Date): Date {
  return new Date(Math.round(date.getTime() / 60000) * 60000);
}

/**
 * Check if an employee has an open shift (last punch was IN)
 */
export function hasOpenShift(punches: { type: "IN" | "OUT" }[]): boolean {
  if (punches.length === 0) return false;
  const lastPunch = punches[punches.length - 1];
  return lastPunch.type === "IN";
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
