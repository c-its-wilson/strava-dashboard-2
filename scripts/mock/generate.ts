/**
 * Deterministic generator of Strava-shaped mock data (DetailedAthlete +
 * SummaryActivity[]). Used by the mock Strava server (scripts/mock/server.ts)
 * so the real sync code path runs end-to-end without credentials.
 *
 * Output depends only on (seed, endDate's calendar day), so the dataset is
 * stable within a day and always ends "today".
 */
import { encodePolyline, type LatLng } from "../../src/lib/polyline.ts";
import type { DetailedAthlete, SummaryActivity, SummaryGear } from "../../src/types/strava.ts";

export interface MockData {
  athlete: DetailedAthlete;
  activities: SummaryActivity[]; // newest first, like Strava
}

export interface MockOptions {
  seed?: number;
  endDate?: Date;
  /** How many years of history to generate. Default 3. */
  years?: number;
}

const ATHLETE_ID = 1_000_001;
// Public landmark (Manchester city centre) as the anchor for fake routes.
const BASE: LatLng = [53.4794, -2.2453];

export function generateMockData(options: MockOptions = {}): MockData {
  const { seed = 42, endDate = new Date(), years = 3 } = options;
  const rand = mulberry32(seed);
  const r = {
    next: rand,
    between: (a: number, b: number) => a + (b - a) * rand(),
    int: (a: number, b: number) => Math.floor(a + (b - a + 1) * rand()),
    chance: (p: number) => rand() < p,
    pick: <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!,
    normal: (mean: number, sd: number) => {
      const u = Math.max(rand(), 1e-9);
      const v = rand();
      return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
  };

  const end = startOfUtcDay(endDate);
  const start = new Date(end);
  start.setUTCFullYear(start.getUTCFullYear() - years);

  const shoes: SummaryGear[] = [
    { id: "g1001", name: "Nike Pegasus 39", primary: false, distance: 0, retired: true, resource_state: 2 },
    { id: "g1004", name: "Brooks Ghost 15", primary: false, distance: 0, retired: true, resource_state: 2 },
    { id: "g1005", name: "Hoka Clifton 9", primary: false, distance: 0, retired: true, resource_state: 2 },
    { id: "g1006", name: "Nike Vomero 17", primary: false, distance: 0, retired: true, resource_state: 2 },
    { id: "g1002", name: "Saucony Endorphin Speed 4", primary: false, distance: 0, retired: false, resource_state: 2 },
    { id: "g1003", name: "ASICS Novablast 5", primary: true, distance: 0, retired: false, resource_state: 2 },
  ];
  const bikes: SummaryGear[] = [
    { id: "b2001", name: "Canyon Endurace", primary: true, distance: 0, retired: false, resource_state: 2 },
  ];

  const activities: SummaryActivity[] = [];
  let nextId = 9_000_000_000;
  const totalDays = Math.round((end.getTime() - start.getTime()) / 86_400_000);

  for (let d = 0; d <= totalDays; d++) {
    const day = new Date(start.getTime() + d * 86_400_000);
    const dow = (day.getUTCDay() + 6) % 7; // 0 = Monday
    const progress = d / totalDays; // fitness improves over time
    const month = day.getUTCMonth();
    const summer = month >= 4 && month <= 8;
    // A couple of "life happened" breaks with little activity.
    const inBreak = progress > 0.31 && progress < 0.35;
    const activityScale = inBreak ? 0.15 : 1;

    const planned: Array<() => SummaryActivity> = [];

    // Runs: Tue/Thu easy-ish, Sat long, Sun parkrun-style 5k sometimes.
    if ((dow === 1 || dow === 3) && r.chance(0.8 * activityScale)) planned.push(() => makeRun("easy"));
    if (dow === 5 && r.chance(0.75 * activityScale)) planned.push(() => makeRun("long"));
    if (dow === 5 && r.chance(0.25 * activityScale)) planned.push(() => makeRun("parkrun"));
    if (dow === 6 && r.chance(0.12 * activityScale)) planned.push(() => makeRun("race"));
    if (dow === 0 && r.chance(0.3 * activityScale)) planned.push(() => makeRun("intervals"));
    // Rides: more in summer.
    if (dow === 6 && r.chance((summer ? 0.7 : 0.3) * activityScale)) planned.push(() => makeRide(false));
    if (dow === 2 && r.chance((summer ? 0.15 : 0.35) * activityScale)) planned.push(() => makeRide(true));
    // Commute rides.
    if (dow < 5 && summer && r.chance(0.18 * activityScale)) planned.push(() => makeCommute());
    // Walks / hikes.
    if (r.chance(0.12 * activityScale)) planned.push(() => makeWalk(dow >= 5 && r.chance(0.4)));
    // Swims and gym.
    if (dow === 2 && r.chance(0.25 * activityScale)) planned.push(() => makeSwim());
    if (dow === 4 && r.chance(0.3 * activityScale)) planned.push(() => makeGym());

    for (const make of planned) activities.push(make());

    function stamp(hourLocal: number, minute: number) {
      const local = new Date(day);
      local.setUTCHours(hourLocal, minute, r.int(0, 59), 0);
      const offset = isBst(local) ? 3600 : 0;
      return {
        start_date_local: isoNoMs(local),
        start_date: isoNoMs(new Date(local.getTime() - offset * 1000)),
        utc_offset: offset,
        timezone: "(GMT+00:00) Europe/London",
      };
    }

    function base(
      sport: string,
      type: string,
      name: string,
      distance: number,
      movingTime: number,
      hour: number,
    ): SummaryActivity {
      const id = nextId++;
      const visibilityRoll = r.next();
      const visibility = visibilityRoll < 0.03 ? "only_me" : visibilityRoll < 0.07 ? "followers_only" : "everyone";
      return {
        resource_state: 2,
        athlete: { id: ATHLETE_ID, resource_state: 1 },
        id,
        id_str: String(id),
        name,
        distance: round1(distance),
        moving_time: Math.round(movingTime),
        elapsed_time: Math.round(movingTime * r.between(1.01, 1.12)),
        total_elevation_gain: 0,
        type,
        sport_type: sport,
        workout_type: null,
        ...stamp(hour, r.int(0, 59)),
        achievement_count: r.int(0, 3),
        kudos_count: r.int(0, 24),
        comment_count: r.int(0, 2),
        athlete_count: 1,
        photo_count: 0,
        total_photo_count: 0,
        map: { id: `a${id}`, summary_polyline: null, resource_state: 2 },
        trainer: false,
        commute: false,
        manual: false,
        private: visibility === "only_me",
        visibility,
        flagged: false,
        gear_id: null,
        average_speed: movingTime > 0 ? Math.round((distance / movingTime) * 1000) / 1000 : 0,
        max_speed: 0,
        has_heartrate: true,
        average_heartrate: round1(r.between(128, 162)),
        max_heartrate: round1(r.between(165, 188)),
        pr_count: r.chance(0.1) ? r.int(1, 3) : 0,
        device_name: r.chance(0.85) ? "Garmin Forerunner 265" : "Strava App",
      };
    }

    function makeRun(kind: "easy" | "long" | "parkrun" | "race" | "intervals"): SummaryActivity {
      const fitness = 1 + 0.12 * progress; // up to 12% faster by the end
      let km: number;
      let paceSecPerKm: number;
      let name: string;
      let hour: number;
      let workout = 0;
      switch (kind) {
        case "easy":
          km = Math.max(3, r.normal(7, 1.6));
          paceSecPerKm = r.normal(330, 18) / fitness;
          hour = r.pick([7, 7, 12, 18, 19]);
          name = r.chance(0.6)
            ? hour < 11
              ? "Morning Run"
              : hour < 15
                ? "Lunch Run"
                : "Evening Run"
            : r.pick(["Easy miles", "Recovery jog", "Canal loop", "Park laps"]);
          break;
        case "long":
          km = Math.max(10, r.normal(16 + 4 * progress, 3));
          paceSecPerKm = r.normal(345, 15) / fitness;
          name = r.pick(["Long Run", "Sunday long one", "Long slow distance", "Exploring the moors"]);
          hour = r.pick([8, 9, 9, 10]);
          workout = 2;
          break;
        case "parkrun":
          km = r.between(5.0, 5.08);
          paceSecPerKm = r.normal(272, 10) / fitness;
          name = "parkrun";
          hour = 9;
          break;
        case "race": {
          const dist = r.pick([5, 10, 10, 21.1, 21.1, 42.2]);
          km = dist * r.between(1.0, 1.015);
          const basePace = dist <= 5 ? 255 : dist <= 10 ? 268 : dist <= 21.1 ? 285 : 305;
          paceSecPerKm = r.normal(basePace, 6) / fitness;
          name = `${r.pick(["Manchester", "Salford", "Trafford", "Peak District", "Liverpool"])} ${dist === 5 ? "5K" : dist === 10 ? "10K" : dist === 21.1 ? "Half Marathon" : "Marathon"}`;
          hour = 9;
          workout = 1;
          break;
        }
        case "intervals":
          km = Math.max(5, r.normal(8, 1));
          paceSecPerKm = r.normal(300, 12) / fitness;
          name = r.pick(["6x800m", "Tempo Tuesday", "Track session", "Hill repeats", "5x1k"]);
          hour = r.pick([18, 19]);
          workout = 3;
          break;
      }
      const metres = km * 1000;
      const a = base("Run", "Run", name, metres, metres * (paceSecPerKm / 1000), hour);
      if (r.chance(0.08) && kind === "easy") a.sport_type = "TrailRun";
      a.workout_type = workout;
      a.total_elevation_gain = round1(km * r.between(3, kind === "long" ? 18 : 9));
      a.max_speed = round3(a.average_speed * r.between(1.25, 1.6));
      a.gear_id = kind === "race" || kind === "parkrun" ? "g1002" : shoeFor(progress);
      a.map!.summary_polyline = encodePolyline(makeRoute(metres, kind === "race" ? "line" : r.pick(["loop", "loop", "outback"])));
      return a;
    }

    function makeRide(indoor: boolean): SummaryActivity {
      const km = indoor ? r.normal(28, 6) : Math.max(25, r.normal(62 + 25 * progress, 20));
      const speedKmh = indoor ? r.normal(29, 2) : r.normal(26.5 + 2 * progress, 2);
      const metres = Math.max(5, km) * 1000;
      const a = base(
        indoor ? "VirtualRide" : r.chance(0.15) ? "GravelRide" : "Ride",
        indoor ? "VirtualRide" : "Ride",
        indoor
          ? r.pick(["Zwift - Watopia", "Turbo session", "Zwift - London"])
          : r.pick(["Morning Ride", "Peak District loop", "Cat and Fiddle", "Cheshire lanes", "Café ride"]),
        metres,
        metres / (speedKmh / 3.6),
        indoor ? 19 : r.pick([8, 9, 10]),
      );
      a.workout_type = 10;
      a.total_elevation_gain = round1((metres / 1000) * r.between(indoor ? 2 : 6, indoor ? 8 : 16));
      a.max_speed = round3(a.average_speed * r.between(1.5, 2.2));
      a.kilojoules = round1(r.between(500, 1800));
      a.average_watts = round1(r.between(150, 210));
      a.device_watts = indoor;
      a.gear_id = "b2001";
      if (indoor) {
        a.trainer = true; // trainer rides have no GPS route
        a.device_name = "Zwift";
      } else {
        a.map!.summary_polyline = encodePolyline(makeRoute(metres, "loop"));
      }
      return a;
    }

    function makeCommute(): SummaryActivity {
      const metres = r.between(7400, 8200);
      const a = base(
        "Ride",
        "Ride",
        r.pick(["Commute", "Ride to work", "Ride home"]),
        metres,
        metres / (r.normal(22, 1.5) / 3.6),
        r.pick([8, 17]),
      );
      a.commute = true;
      a.workout_type = 10;
      a.total_elevation_gain = round1(r.between(20, 45));
      a.gear_id = "b2001";
      a.map!.summary_polyline = encodePolyline(makeRoute(metres, "line"));
      return a;
    }

    function makeWalk(hike: boolean): SummaryActivity {
      const km = hike ? Math.max(6, r.normal(13, 3)) : Math.max(1.5, r.normal(4, 1.2));
      const metres = km * 1000;
      const a = base(
        hike ? "Hike" : "Walk",
        hike ? "Hike" : "Walk",
        hike
          ? r.pick(["Kinder Scout", "Mam Tor ridge", "Edale circular", "Lake District hike"])
          : r.pick(["Dog walk", "Canal stroll", "Walk round the park"]),
        metres,
        metres / (r.normal(hike ? 4.2 : 5.2, 0.4) / 3.6),
        hike ? 10 : r.pick([12, 13, 17]),
      );
      a.total_elevation_gain = round1(km * r.between(hike ? 35 : 3, hike ? 70 : 10));
      a.has_heartrate = false;
      delete a.average_heartrate;
      delete a.max_heartrate;
      a.map!.summary_polyline = encodePolyline(makeRoute(metres, "loop"));
      return a;
    }

    function makeSwim(): SummaryActivity {
      const metres = r.pick([1500, 1750, 2000, 2250, 2500]);
      const a = base("Swim", "Swim", r.pick(["Pool swim", "Lunch swim", "Lengths"]), metres, metres / r.normal(0.72, 0.05), 7);
      a.map!.summary_polyline = null; // pool swim: no GPS
      return a;
    }

    function makeGym(): SummaryActivity {
      const a = base(
        "WeightTraining",
        "WeightTraining",
        r.pick(["Strength & conditioning", "Leg day", "Core session"]),
        0,
        r.between(1800, 3600),
        18,
      );
      a.average_speed = 0;
      a.map!.summary_polyline = null;
      if (r.chance(0.3)) a.manual = true;
      return a;
    }

    function makeRoute(metres: number, shape: "loop" | "outback" | "line"): LatLng[] {
      // Random anchor within ~4 km of BASE.
      const anchor: LatLng = [BASE[0] + r.between(-0.035, 0.035), BASE[1] + r.between(-0.06, 0.06)];
      const mPerDegLat = 111_320;
      const mPerDegLng = 111_320 * Math.cos((anchor[0] * Math.PI) / 180);
      const step = 60; // metres between generated points
      const pts: LatLng[] = [];
      if (shape === "loop") {
        // Wobbly closed loop: radius modulated by low-frequency harmonics.
        const n = Math.max(24, Math.round(metres / step));
        const radius = metres / (2 * Math.PI * 1.15);
        const h = [r.between(0.1, 0.3), r.between(0.05, 0.2), r.between(0.02, 0.1)];
        const ph = [r.between(0, 6.28), r.between(0, 6.28), r.between(0, 6.28)];
        const rot = r.between(0, Math.PI * 2);
        const stretch = r.between(0.6, 1.4);
        for (let i = 0; i <= n; i++) {
          const t = (i / n) * Math.PI * 2;
          const rr =
            radius * (1 + h[0]! * Math.sin(2 * t + ph[0]!) + h[1]! * Math.sin(3 * t + ph[1]!) + h[2]! * Math.sin(5 * t + ph[2]!));
          let x = rr * Math.cos(t) * stretch;
          let y = (rr * Math.sin(t)) / stretch;
          [x, y] = [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)];
          pts.push([anchor[0] + (y + r.between(-6, 6)) / mPerDegLat, anchor[1] + (x + r.between(-6, 6)) / mPerDegLng]);
        }
      } else {
        // Meandering path; out-and-back mirrors it.
        const legMetres = shape === "outback" ? metres / 2 : metres;
        const n = Math.max(12, Math.round(legMetres / step));
        let heading = r.between(0, Math.PI * 2);
        let x = 0;
        let y = 0;
        const leg: LatLng[] = [];
        for (let i = 0; i <= n; i++) {
          leg.push([anchor[0] + y / mPerDegLat, anchor[1] + x / mPerDegLng]);
          heading += r.normal(0, 0.12);
          x += Math.cos(heading) * step * 0.92;
          y += Math.sin(heading) * step * 0.92;
        }
        pts.push(...leg);
        if (shape === "outback") pts.push(...leg.slice(0, -1).reverse());
      }
      return pts;
    }

    function shoeFor(p: number): string {
      // Daily trainers are replaced as they wear out; the racers are used for fast days.
      if (p < 0.25) return "g1001";
      if (p < 0.5) return "g1004";
      if (p < 0.72) return "g1005";
      if (p < 0.9) return "g1006";
      return r.chance(0.85) ? "g1003" : "g1002";
    }
  }

  // Nothing in the future: today's planned evening run hasn't happened yet.
  const visible = activities.filter((a) => new Date(a.start_date).getTime() <= endDate.getTime());
  visible.sort((a, b) => (a.start_date < b.start_date ? 1 : a.start_date > b.start_date ? -1 : b.id - a.id));

  // Gear totals derived from the activities that use them.
  const gearDistance = new Map<string, number>();
  for (const a of visible) {
    if (a.gear_id) gearDistance.set(a.gear_id, (gearDistance.get(a.gear_id) ?? 0) + a.distance);
  }
  for (const g of [...shoes, ...bikes]) g.distance = round1(gearDistance.get(g.id) ?? 0);
  const athlete: DetailedAthlete = {
    id: ATHLETE_ID,
    id_str: String(ATHLETE_ID),
    resource_state: 3,
    firstname: "Demo",
    lastname: "Athlete",
    bio: "Training to outrun wild bears 🐻 (this is mock data - connect Strava to see the real thing)",
    city: "Manchester",
    state: "England",
    country: "United Kingdom",
    sex: null,
    summit: true,
    created_at: isoNoMs(start),
    updated_at: isoNoMs(end),
    profile: "avatar/athlete/large.png",
    profile_medium: "avatar/athlete/medium.png",
    follower_count: 31,
    friend_count: 31,
    measurement_preference: "meters",
    shoes,
    bikes,
  };

  return { athlete, activities: visible };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** British Summer Time: last Sunday of March 01:00 UTC to last Sunday of October 01:00 UTC. */
function isBst(localAsUtc: Date): boolean {
  const y = localAsUtc.getUTCFullYear();
  const lastSunday = (month: number) => {
    const d = new Date(Date.UTC(y, month + 1, 0));
    d.setUTCDate(d.getUTCDate() - d.getUTCDay());
    return d;
  };
  const start = lastSunday(2);
  start.setUTCHours(1);
  const end = lastSunday(9);
  end.setUTCHours(1);
  return localAsUtc >= start && localAsUtc < end;
}

function isoNoMs(d: Date): string {
  return d.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}
function round3(n: number) {
  return Math.round(n * 1000) / 1000;
}
