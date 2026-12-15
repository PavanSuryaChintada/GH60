// Response shapes, per docs/API_CONTRACT.md. All times are minutes from the
// call; all probabilities 0-1.

export type CapabilityKey =
  | 'ct' | 'neurosurgery' | 'orthopaedics' | 'general_surgery'
  | 'blood_bank' | 'icu_ventilated' | 'burns'

export type RequiredCapability = Partial<Record<CapabilityKey, number>>

export interface Constants {
  golden_hour_min: number
  t_call_to_dispatch: number
  t_scene_base: number
  t_scene_entrapment: number
  t_handover: number
  t_stabilise_min: number
  t_stabilise_max: number
  v_highway: number
  v_feeder: number
  night_speed_factor: number
  rain_speed_factor: number
  ambulance_bases_km: number[]
  provenance_warning: string
}

export interface Anchor { name: string; km: number; lat: number; lon: number }

export interface Corridor {
  name: string
  state: string
  length_km: number
  provenance: { alignment: string; note: string }
  anchors: Anchor[]
}

export interface Capability {
  ct: boolean
  ct_hours: string | null
  neurosurgery: boolean
  orthopaedics: boolean
  general_surgery: boolean
  blood_bank: boolean
  icu_ventilated: number
  burns: boolean
}

export type Freshness = 'fresh' | 'ageing' | 'stale' | 'unknown'

export interface Facility {
  id: string
  name: string
  tier: string
  corridor_km: number
  detour_km: number
  lat: number
  lon: number
  capability: Capability
  occupancy: number
  provenance: {
    names: string
    capability_values: string
    verified_days_ago: number | null
    note: string
  }
  freshness?: Freshness
}

export interface Facilities { provenance_warning: string; facilities: Facility[] }

export interface CapabilityChange {
  field: string
  old_value: string | null
  new_value: string | null
  changed_by: string
  reason: string | null
  changed_at: string
}

export interface FacilityDetail extends Facility { changes: CapabilityChange[] }

export interface InjuryProfile {
  label: string
  required: RequiredCapability
  severe: boolean
  confidence: number
  share: number
}

export type InjuryProfiles = Record<string, InjuryProfile>

export interface Incident {
  id: string
  corridor_km: number
  lat: number
  lon: number
  hour: number
  night: boolean
  rain: boolean
  vehicle: string
  entrapment: boolean
  profile: string
  profile_label: string
  severe: boolean
  confidence: number
  stabilise_min: number
}

export interface Candidate {
  facility_id: string
  facility_name: string
  arrival_min: number
  expected_definitive_min: number
  p_transfer: number
  capability_match: number
  missing: CapabilityKey[]
  onward_to: string | null
}

export interface Segment { key: string; label: string; min: number }

export interface Side extends Candidate {
  within_60: boolean
  timeline: Segment[]
  path_min: number
}

export interface Decision {
  incident_id: string
  severe: boolean
  profile: string
  profile_label: string
  confidence: number
  required_capability: RequiredCapability
  candidates: Candidate[]
  baseline: Side
  recommendation: Side
  agrees_with_current_practice: boolean
  golden_hour_min: number
  incident?: Incident
  provenance_warning: string
}

export interface Call {
  corridor_km: number
  hour: number
  profile: string
  rain: boolean
  entrapment: boolean
}

export interface CapabilityPatch {
  ct?: boolean
  ct_hours?: string
  neurosurgery?: boolean
  orthopaedics?: boolean
  general_surgery?: boolean
  blood_bank?: boolean
  icu_ventilated?: number
  burns?: boolean
  occupancy?: number
  reason?: string
  changed_by?: string
}

export interface PatchResult {
  facility: Facility
  applied: Record<string, { from: unknown; to: unknown }>
  incidents_rerouted: number
  moved: { incident_id: string; from: string; to: string }[]
}

export interface CoverageRow {
  km: number
  min_to_definitive: number
  facility_id: string
  within_60: boolean
}

export interface Coverage {
  condition: 'clear' | 'rain'
  profile: string
  hour: number
  /** what-if 'facility_id:capability' treated as out of service, or null */
  disabled: string | null
  golden_hour_min: number
  uncovered_km: number
  uncovered_span: [number, number] | null
  uncovered_runs: [number, number][]
  profile_rows: CoverageRow[]
}

export interface ImpactRow {
  incident_id: string
  severe: boolean
  baseline_min: number
  gh60_min: number
  baseline_within_60: boolean
  gh60_within_60: boolean
  agrees: boolean
  baseline_facility: string
  gh60_facility: string
}

export interface Impact {
  n_incidents: number
  n_severe: number
  n_stable: number
  ghcr_baseline_pct: number
  ghcr_gh60_pct: number
  mean_definitive_baseline_min: number
  mean_definitive_gh60_min: number
  mean_time_saved_min: number
  agreement_pct: number
  agreement_n: number
  severe_to_chc_baseline: number
  load_baseline: Record<string, number>
  load_gh60: Record<string, number>
  severe_load_baseline: Record<string, number>
  severe_load_gh60: Record<string, number>
  rows: ImpactRow[]
  caveat: string
}

export interface Sensitivity {
  sensitivity: { capability_error_rate: number; ghcr_pct: number }[]
  note: string
}

export interface Prearrival {
  incident_id: string
  facility: { id: string; name: string }
  eta_min: number
  mechanism: string | null
  entrapment: boolean
  conditions: { hour: number; night: boolean; rain: boolean }
  required_capability: RequiredCapability
  confidence: number
  profile_label: string
  caveat: string
}
