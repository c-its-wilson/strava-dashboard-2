import { describe, expect, it } from "vitest";
import {
  clipZones,
  decodePolyline,
  encodePolyline,
  haversine,
  segmentDistance,
  simplify,
  type LatLng,
} from "../../src/lib/polyline.ts";

describe("polyline", () => {
  // Example from Google's polyline algorithm documentation.
  const GOOGLE = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";
  const POINTS: LatLng[] = [
    [38.5, -120.2],
    [40.7, -120.95],
    [43.252, -126.453],
  ];

  it("decodes the reference example", () => {
    expect(decodePolyline(GOOGLE)).toEqual(POINTS);
  });

  it("encodes the reference example", () => {
    expect(encodePolyline(POINTS)).toBe(GOOGLE);
  });

  it("round-trips arbitrary coordinates at 1e-5 precision", () => {
    const pts: LatLng[] = [
      [53.47941, -2.24531],
      [53.48, -2.2],
      [-33.86882, 151.20929],
      [0, 0],
      [-0.00001, 0.00001],
    ];
    expect(decodePolyline(encodePolyline(pts))).toEqual(pts);
  });

  it("handles empty and truncated input without throwing", () => {
    expect(decodePolyline("")).toEqual([]);
    expect(decodePolyline(GOOGLE.slice(0, 7))).toEqual([]); // lng of first pair incomplete
    expect(decodePolyline(GOOGLE.slice(0, 10))).toEqual([POINTS[0]]);
  });

  it("measures distance with haversine", () => {
    // 0.001 degree of latitude is ~111 m
    expect(haversine([53, -2], [53.001, -2])).toBeCloseTo(111.2, 0);
  });

  it("cuts privacy zones around start and finish", () => {
    const line: LatLng[] = Array.from({ length: 101 }, (_, i) => [53 + i * 0.0001, -2]); // ~11 m apart, ~1.1 km
    const segs = clipZones(line, [
      { centre: line[0]!, radius: 200 },
      { centre: line[100]!, radius: 200 },
    ]);
    expect(segs).toHaveLength(1);
    for (const p of segs.flat()) {
      expect(haversine(line[0]!, p)).toBeGreaterThanOrEqual(200);
      expect(haversine(line[100]!, p)).toBeGreaterThanOrEqual(200);
    }
  });

  it("removes a start point the route passes through mid-way (laps) and splits there", () => {
    // Two laps of a ~1 km square starting and ending at "home".
    const home: LatLng = [53.48, -2.24];
    const side = 250 / 111_320; // ~250 m in degrees latitude
    const sideLng = 250 / (111_320 * Math.cos((home[0] * Math.PI) / 180));
    const corners: LatLng[] = [
      home,
      [home[0] + side, home[1]],
      [home[0] + side, home[1] + sideLng],
      [home[0], home[1] + sideLng],
    ];
    const lap: LatLng[] = [];
    for (let c = 0; c < 4; c++) {
      const [a, b] = [corners[c]!, corners[(c + 1) % 4]!];
      for (let i = 0; i < 25; i++) lap.push([a[0] + ((b[0] - a[0]) * i) / 25, a[1] + ((b[1] - a[1]) * i) / 25]);
    }
    const route = [...lap, ...lap, home];
    const segs = clipZones(route, [
      { centre: home, radius: 150 },
      { centre: home, radius: 150 },
    ]);
    expect(segs.length).toBeGreaterThanOrEqual(2); // split at the lap junction
    const closest = Math.min(...segs.flat().map((p) => haversine(home, p)));
    expect(closest).toBeGreaterThanOrEqual(150);
  });

  it("splits a straight segment that crosses a zone without a point inside it", () => {
    const zone = { centre: [53.0, -2.0] as LatLng, radius: 100 };
    const route: LatLng[] = [
      [52.995, -2.0],
      [53.005, -2.0], // ~1.1 km jump straight through the zone
      [53.006, -2.0],
    ];
    const segs = clipZones(route, [zone]);
    expect(segs).toEqual([[route[1], route[2]]]);
    expect(segmentDistance(zone.centre, route[0]!, route[1]!)).toBeLessThan(1);
  });

  it("returns nothing when the whole route is inside a zone", () => {
    const short: LatLng[] = [
      [53, -2],
      [53.001, -2],
    ];
    expect(clipZones(short, [{ centre: short[0]!, radius: 300 }])).toEqual([]);
  });

  it("zero-radius zones leave the route intact", () => {
    const pts: LatLng[] = [
      [1, 1],
      [2, 2],
    ];
    expect(clipZones(pts, [{ centre: pts[0]!, radius: 0 }])).toEqual([pts]);
  });

  it("simplifies collinear points down to the ends", () => {
    const line: LatLng[] = Array.from({ length: 50 }, (_, i) => [53 + i * 0.0001, -2]);
    expect(simplify(line, 1)).toEqual([line[0], line[49]]);
  });

  it("keeps corners when simplifying", () => {
    const corner: LatLng[] = [
      [53, -2],
      [53.0005, -2],
      [53.001, -2],
      [53.001, -1.999],
      [53.001, -1.998],
    ];
    const s = simplify(corner, 5);
    expect(s).toContainEqual([53.001, -2]);
    expect(s).toHaveLength(3);
  });
});
