// ─── Auth Types ──────────────────────────────────────────────────────
export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'plant_admin' | 'user';
  plant_id: string | null;
  plant_name: string | null;
  is_active: boolean;
  created_at: string;
  created_by?: number | null;
}

export interface AuthResponse {
  user: User;
  token?: string;
  message: string;
}


export interface InviteResponse {
  invite_url: string;
  token: string;
  expires_at: string;
}

export interface SignupPayload {
  email: string;
  password: string;
  full_name: string;
  plant_name: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterViaInvitePayload {
  token: string;
  email: string;
  password: string;
  full_name: string;
}

export interface InvitePayload {
  email?: string;
}

// ─── Dashboard Types ─────────────────────────────────────────────────
export const TARGET_DEFECTS = [
  "Blow_Hole",
  "Crack",
  "Non_filling",
  "Porosity",
  "Shrinkage",
  "Chipoff",
] as const;

export type TargetDefect = (typeof TARGET_DEFECTS)[number];

export const DEFECT_COLORS: Record<string, string> = {
  Blow_Hole: "#3B82F6",
  Crack: "#EF4444",
  Non_filling: "#22D3EE",
  Porosity: "#FACC15",
  Shrinkage: "#EC4899",
  Chipoff: "#34D399",
  // Aliases for backward compatibility
  Blowhole: "#3B82F6",
  "Non-filling": "#22D3EE",
  "Chip-off": "#34D399",
};

export const getDefectColor = (defect: string): string => {
  return DEFECT_COLORS[defect] || "#94A3B8";
};

export interface DashboardSummary {
  total_parts: number;
  defective_parts: number;
  defect_rate: number;
  period_label?: string;
  subtitle_period?: string;
  subtitle_defects?: string;
}

export interface DashboardFilterOption {
  label: string;
  value: string;
}

export interface DashboardFiltersMetadata {
  clients: string[];
  machines: string[];
  dies: string[];
  periods: DashboardFilterOption[];
}

export interface DefectBreakdownRow {
  name: string;
  count: number;
  formatted_count: string;
  percent: string;
  rate: string;
  color?: string;
  hex?: string;
  width?: string;
}

export interface ChartSlice {
  name: string;
  value: number;
  color?: string;
}

export interface DashboardStatsResponse {
  summary: DashboardSummary;
  defects_breakdown: DefectBreakdownRow[];
  chart_data: ChartSlice[];
}

export interface DashboardFilterParams {
  client?: string;
  machine?: string;
  die?: string;
  period?: string;
  start_date?: string;
  end_date?: string;
}

export interface DefectComparisonRow {
  category: string;
  p1_count: number;
  p1_rate: number;
  p2_count: number;
  p2_rate: number;
  count_diff: number;
  rate_diff: number;
  relative_change: number;
  status: 'improved' | 'degraded' | 'unchanged';
}

export interface PeriodCompareParams {
  client?: string;
  machine?: string;
  die?: string;
  p1_period?: string;
  p1_start?: string;
  p1_end?: string;
  p2_period?: string;
  p2_start?: string;
  p2_end?: string;
}

export interface PeriodCompareResponse {
  period_1: DashboardSummary;
  period_2: DashboardSummary;
  delta: {
    rate_diff: number;
    relative_change: number;
    total_parts_diff: number;
    defective_diff: number;
    status: 'improved' | 'degraded' | 'unchanged';
    status_text: string;
  };
  defect_comparison: DefectComparisonRow[];
}

export interface LongitudinalPoint {
  date: string;
  label: string;
  total_parts: number;
  defective_parts: number;
  defect_rate: number;
  defects: Record<string, number>;
  [key: string]: string | number | Record<string, number>;
}

export interface LongitudinalParams {
  client?: string;
  machine?: string;
  die?: string;
  period?: string;
  start_date?: string;
  end_date?: string;
  interval?: 'day' | 'week' | 'month';
}

export interface LongitudinalResponse {
  interval: 'day' | 'week' | 'month';
  period_label: string;
  categories: string[];
  timeline: LongitudinalPoint[];
  total_buckets: number;
}

// ─── Monitor / Predictor Types ────────────────────────────────────────
export interface PredictionData {
  blowhole: number;
  crack: number;
  non_filling: number;
  porosity: number;
  shrinkage: number;
  chipoff: number;
}

export interface ParameterReading {
  part_id: string;
  timestamp: string;
  [key: string]: string | number;
}

export interface CalibrationRange {
  baseline: number;
  lower_tolerance: number;
  upper_tolerance: number;
}

export interface RangeMismatchValues {
  baseline: number | null;
  lower: number | null;
  upper: number | null;
}

export interface RangeMismatchItem {
  parameter: string;
  monitor: RangeMismatchValues;
  calibration: RangeMismatchValues;
  diff: RangeMismatchValues;
  percent_diff: RangeMismatchValues;
  baseline_mismatch: boolean;
}

export interface RangeMismatchAlert {
  has_mismatch: boolean;
  count: number;
  items: RangeMismatchItem[];
  missing_in_calibration: string[];
  missing_in_monitor: string[];
}

export type MonitorResponse = [
  ParameterReading,
  Record<string, CalibrationRange>,
  RangeMismatchAlert,
];

// ─── Calibration Types ───────────────────────────────────────────────
export interface RangeData {
  baseline: number;
  tolerance: number;
  min_range: number;
  max_range: number;
  unit?: string;
}

export interface CalibrationRangesResponse {
  ranges: Record<string, RangeData>;
  samples_analyzed: number;
}

export interface CalibrationLatestItem {
  baseline: number;
  min_range: number;
  max_range: number;
}

export type CalibrationLatestResponse = Record<string, CalibrationLatestItem>;
export type CalibrationPayload = Record<string, RangeData>;

export interface CalibrationApplyResponse {
  message: string;
}

// ─── Common Types ────────────────────────────────────────────────────
export type RiskLevel = 'LOW' | 'MED' | 'HIGH';
export type StatusType = 'OK' | 'FAIL';
export type UserRole = 'plant_admin' | 'user';

export const DIE_OPTIONS = ['S14', 'S16', 'S17', "S18"] as const;
export const MACHINE_OPTIONS = ['UBE 850T-1', 'UBE 850T-2', 'UBE 850T-3'] as const;
export type Die = typeof DIE_OPTIONS[number];
export type Machine = typeof MACHINE_OPTIONS[number];

// ─── Reports & Export Types ──────────────────────────────────────────
export interface PrescribedParameterRecord {
  machine_id: string;
  die_id: string;
  prescription_id: string;
  date_provided: string;
  effective_from?: string;
  effective_to?: string;
  is_active?: boolean;
  parts_linked_count?: number;
  units?: Record<string, string>;
  parameters: Record<string, { min: number | string; mean: number | string; max: number | string; unit?: string }>;
}

export interface PartDefectComparisonRecord {
  source: string;
  today_date: string;
  machine_id: string;
  die_id: string;
  manufactured_date: string;
  manufactured_time: string;
  part_serial: string;
  customer_qr: string;
  status?: string;               // Traceability status from rico.part.status
  inspection_state?: string;
  prescription_id: string;
  predicted: {
    ok: number | string;
    blow_hole: number | string;
    non_filling: number | string;
    porosity: number | string;
    shrinkage: number | string;
    chip_off: number | string;
    crack: number | string;
  };
  recorded: {
    ok: number | string;
    blow_hole: number | string;
    non_filling: number | string;
    porosity: number | string;
    shrinkage: number | string;
    chip_off: number | string;
    crack: number | string;
    other: number | string;
  };
  // OOR monitoring fields (from rico.part_quality)
  monitor_verdict: string;       // "PASS" | "FAIL" | ""
  params_out_of_range: number;   // how many parameters are outside calibrated range
  params_compared: number;       // how many parameters were compared
  params_total: number;          // total parameters in the shot
  max_calibrated_prob_pct?: number;
  max_implied_raw_prob_pct?: number;
  parameters?: Record<string, number | null | string>;
}

export interface DefectAccuracyItem {
  defect_type: string;
  predicted_count: number;
  gains: number;
  losses: number;
  actual_count?: number;
  missed_count?: number;
  recall_pct?: number;
  accuracy_pct: number;
}

export interface AccuracyPartAuditRow {
  part_serial: string;
  customer_qr: string;
  status?: string;               // Traceability status from rico.part.status
  inspection_state?: string;
  prescription_id: string;
  machine_id: string;
  die_id: string;
  manufactured_date: string;
  manufactured_time: string;
  defect_type: string;
  predicted_label: string;
  recorded_label: string;
  outcome: "GAIN" | "LOSS" | "MISSED";
}

export interface PredictionAccuracyReport {
  sample_size: number;
  total_gains: number;
  total_losses: number;
  overall_accuracy_pct: number;
  ok_accuracy_pct?: number;
  ng_accuracy_pct?: number;
  balanced_accuracy_pct?: number;
  part_precision_pct?: number;
  f1_score_pct?: number;
  total_parts_evaluated?: number;
  unscanned_count?: number;
  pending_inspection_count?: number;
  true_ok_count?: number;
  false_ng_count?: number;
  false_ok_count?: number;
  true_ng_count?: number;
  actual_ok_count?: number;
  actual_ng_count?: number;
  actual_ng_in_scope_count?: number;
  actual_ng_other_only_count?: number;
  true_ng_in_scope_count?: number;
  ng_in_scope_recall_pct?: number;
  max_calibrated_prob_pct?: number;
  max_implied_raw_prob_pct?: number;
  calibration_k_used?: number | null;
  threshold_pct?: number;
  oor_gate?: number;
  accuracy_interpretation_note?: string;
  breakdown: DefectAccuracyItem[];
  audit_rows: AccuracyPartAuditRow[];
  missed_defects?: AccuracyPartAuditRow[];
}

export interface HourlyMismatchRecord {
  date: string;
  hour_window: string;
  machine_id: string;
  die_id: string;
  total_shots: number;
  mismatched_shots: number;
  mismatch_rate_pct: number;
  recorded_defects: number;
  predicted_defects: number;
  top_deviations?: string;
}

export interface HourlyRecipeMismatchRecord {
  date: string;
  hour_window: string;
  machine_id: string;
  die_id: string;
  total_shots: number;
  setpoint_covered_shots?: number;
  missing_setpoint_shots?: number;
  mismatched_shots: number;
  mismatch_rate_pct: number;
  deviated_parameters_count: number;
  unavailable_parameters_count?: number;
  lower_mismatches?: string[];
  upper_mismatches?: string[];
  deviated_parameters: string[];
  unavailable_parameters?: string[];
  status: "COMPLIANT" | "MISMATCH DETECTED" | "NO SETPOINTS";
}

export interface PartDossierResult {
  found: boolean;
  message?: string;
  part_info?: {
    id_part: string;
    customer_qr: string;
    die_id: string;
    machine_id: string;
    manufactured_date: string;
    manufactured_time: string;
    prescription_id: string;
    status: string;
    inspection_state?: string;
    shot_number?: number;
  };
  prediction?: {
    verdict: "OK" | "DEFECT";
    monitor_verdict: string;
    params_out_of_range: number;
    params_compared: number;
    max_calibrated_prob_pct?: number;
    max_implied_raw_prob_pct?: number;
    defects: Record<string, string>;
  };
  plant_inspection?: {
    verdict: string;
    inspection_state?: string;
    defects: string[];
  };
  parameters?: Record<string, number | null>;
  parameter_units?: Record<string, string>;
}

export interface ReportMonthOption {
  value: string;
  label: string;
}

export interface ReportFilterCounts {
  total_parts: number;
  recorded_ok: number;
  recorded_defect: number;
  recorded_defect_in_progress: number;
  recorded_in_progress: number;
  pending_inspection: number;
  overdue_inspection: number;
  recorded_unknown: number;
  status_mismatch: number;
  predicted_ok: number;
  predicted_defect: number;
  not_scanned: number;
  scanned_parts: number;
  coverage_pct: number;
}

export interface ReportPreviewResponse {
  prescribed_parameters: PrescribedParameterRecord[];
  part_defect_records: PartDefectComparisonRecord[];
  prediction_accuracy?: PredictionAccuracyReport;
  hourly_mismatches?: HourlyMismatchRecord[];
  hourly_recipe_mismatches?: HourlyRecipeMismatchRecord[];
  summary: {
    total_prescriptions: number;
    total_parts: number;
    period: string;
    die: string;
    machine: string;
    matching_parts?: number;
    filtered_total?: number;
    page?: number;
    page_size?: number;
    total_pages?: number;
    preview_truncated?: boolean;
    too_large?: boolean;
    size_warning?: string | null;
    available_months?: ReportMonthOption[];
    filter_counts?: ReportFilterCounts;
    parameter_units?: Record<string, string>;
  };
}
