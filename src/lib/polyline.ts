/**
 * Google encoded polyline algorithm (precision 5), the format Strava uses for
 * `map.summary_polyline`. Spec:
 * https://developers.google.com/maps/documentation/utilities/polylinealgorithm
 */

export type LatLng = [lat: number, lng: number];

const FACTOR = 1e5;

export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    const dLat = readValue();
    const dLng = readValue();
    if (dLat === null || dLng === null) break; // truncated input: keep what we have
    lat += dLat;
    lng += dLng;
    points.push([lat / FACTOR, lng / FACTOR]);
  }
  return points;

  function readValue(): number | null {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      if (index >= encoded.length) return null;
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  }
}

export function encodePolyline(points: readonly LatLng[]): string {
  let out = "";
  let prevLat = 0;
  let prevLng = 0;
  for (const [latDeg, lngDeg] of points) {
    const lat = Math.round(latDeg * FACTOR);
    const lng = Math.round(lngDeg * FACTOR);
    out += encodeValue(lat - prevLat) + encodeValue(lng - prevLng);
    prevLat = lat;
    prevLng = lng;
  }
  return out;
}

function encodeValue(value: number): string {
  let v = value < 0 ? ~(value << 1) : value << 1;
  let out = "";
  while (v >= 0x20) {
    out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
    v >>= 5;
  }
  return out + String.fromCharCode(v + 63);
}

/** Great-circle distance in metres (haversine). */
export function haversine([lat1, lng1]: LatLng, [lat2, lng2]: LatLng): number {
  const R = 6_371_008.8;
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLng = (lng2 - lng1) * toRad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

export interface PrivacyZone {
  centre: LatLng;
  /** metres */
  radius: number;
}

/**
 * Remove every part of a route that comes within a privacy zone - not just the
 * leading/trailing runs - and split the route where it does. A route that
 * passes back through its start (laps, out-and-backs) would otherwise publish
 * the start point itself. Straight segments between two kept points are also
 * split if the line between them crosses a zone, because summary polylines can
 * have points hundreds of metres apart.
 *
 * Returns the surviving segments (each with >= 2 points).
 */
export function clipZones(points: readonly LatLng[], zones: readonly PrivacyZone[]): LatLng[][] {
  const active = zones.filter((z) => z.radius > 0);
  if (active.length === 0) return points.length >= 2 ? [[...points]] : [];
  const inside = (p: LatLng) => active.some((z) => haversine(z.centre, p) < z.radius);
  const crosses = (a: LatLng, b: LatLng) => active.some((z) => segmentDistance(z.centre, a, b) < z.radius);

  const segments: LatLng[][] = [];
  let current: LatLng[] = [];
  const flush = () => {
    if (current.length >= 2) segments.push(current);
    current = [];
  };
  for (const p of points) {
    if (inside(p)) {
      flush();
      continue;
    }
    const prev = current[current.length - 1];
    if (prev && crosses(prev, p)) flush();
    current.push(p);
  }
  flush();
  return segments;
}

/** Shortest distance in metres from `p` to the segment a-b (local flat projection). */
export function segmentDistance(p: LatLng, a: LatLng, b: LatLng): number {
  const mPerDegLat = 111_320;
  const mPerDegLng = 111_320 * Math.cos((p[0] * Math.PI) / 180);
  const ax = (a[1] - p[1]) * mPerDegLng;
  const ay = (a[0] - p[0]) * mPerDegLat;
  const bx = (b[1] - p[1]) * mPerDegLng;
  const by = (b[0] - p[0]) * mPerDegLat;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

/**
 * Ramer–Douglas–Peucker simplification in a local equirectangular projection.
 * `tolerance` is in metres. Iterative to avoid deep recursion on long routes.
 */
export function simplify(points: readonly LatLng[], tolerance: number): LatLng[] {
  if (points.length <= 2) return [...points];
  const lat0 = (points[0]![0] * Math.PI) / 180;
  const mPerDegLat = 111_320;
  const mPerDegLng = 111_320 * Math.cos(lat0);
  const xy = points.map(([lat, lng]) => [lng * mPerDegLng, lat * mPerDegLat] as const);

  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  const tolSq = tolerance * tolerance;

  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = xy[a]!;
    const [bx, by] = xy[b]!;
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let maxDist = -1;
    let maxIdx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = xy[i]!;
      let distSq: number;
      if (lenSq === 0) {
        distSq = (px - ax) ** 2 + (py - ay) ** 2;
      } else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
        distSq = (px - (ax + t * dx)) ** 2 + (py - (ay + t * dy)) ** 2;
      }
      if (distSq > maxDist) {
        maxDist = distSq;
        maxIdx = i;
      }
    }
    if (maxIdx !== -1 && maxDist > tolSq) {
      keep[maxIdx] = 1;
      stack.push([a, maxIdx], [maxIdx, b]);
    }
  }
  return points.filter((_, i) => keep[i] === 1);
}
