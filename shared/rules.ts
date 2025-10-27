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
