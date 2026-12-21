/**
 * Subset of the Strava API v3 models that this project reads.
 * Reference: https://developers.strava.com/docs/reference/
 *
 * Units (per the docs): distance metres, time seconds, speed m/s,
 * elevation metres. Fields observed in real responses but absent from the
 * official swagger schema are marked optional.
 */

export interface SummaryAthlete {
  id: number;
  id_str?: string;
  resource_state?: number;
  firstname: string;
  lastname: string;
  profile_medium?: string;
  profile?: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  sex?: "M" | "F" | null;
  summit?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface SummaryGear {
  id: string;
  resource_state?: number;
  primary: boolean;
  name: string;
  /** metres */
  distance: number;
  /** Not in the official schema; seen in real responses */
  retired?: boolean;
  nickname?: string | null;
  converted_distance?: number;
}

export interface DetailedAthlete extends SummaryAthlete {
  bio?: string | null;
  follower_count?: number;
  friend_count?: number;
  measurement_preference?: "feet" | "meters";
  ftp?: number | null;
  weight?: number | null;
  bikes?: SummaryGear[];
  shoes?: SummaryGear[];
}

export interface PolylineMap {
  id: string;
  polyline?: string | null;
  summary_polyline?: string | null;
  resource_state?: number;
}

export interface SummaryActivity {
  id: number;
  id_str?: string;
  resource_state?: number;
  external_id?: string | null;
  upload_id?: number | null;
  athlete: { id: number; resource_state?: number };
  name: string;
  distance: number;
  moving_time: number;
  elapsed_time: number;
  total_elevation_gain: number;
  elev_high?: number;
  elev_low?: number;
  /** Deprecated by Strava - prefer sport_type */
  type?: string;
  sport_type: string;
  /** Wall-clock UTC, e.g. "2022-06-22T17:08:35Z" */
  start_date: string;
  /** Athlete's LOCAL wall-clock time, misleadingly suffixed with "Z" */
  start_date_local: string;
  timezone?: string;
  utc_offset?: number;
  start_latlng?: [number, number] | [] | null;
  end_latlng?: [number, number] | [] | null;
  achievement_count?: number;
  kudos_count?: number;
  comment_count?: number;
  athlete_count?: number;
  photo_count?: number;
  total_photo_count?: number;
  map?: PolylineMap | null;
  device_name?: string | null;
  trainer?: boolean;
  commute?: boolean;
  manual?: boolean;
  /** true when visibility is "Only You" */
  private?: boolean;
  /** Not in swagger; seen in real responses: "everyone" | "followers_only" | "only_me" */
  visibility?: string;
  flagged?: boolean;
  workout_type?: number | null;
  average_speed: number;
  max_speed: number;
  average_cadence?: number;
  average_heartrate?: number;
  max_heartrate?: number;
  has_heartrate?: boolean;
  kilojoules?: number;
  average_watts?: number;
  device_watts?: boolean;
  max_watts?: number;
  weighted_average_watts?: number;
  pr_count?: number;
  suffer_score?: number | null;
  gear_id?: string | null;
}
