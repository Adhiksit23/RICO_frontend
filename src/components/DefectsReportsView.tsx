"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { ReportService } from "@/services/report.service";
import type {
  PrescribedParameterRecord,
  PartDefectComparisonRecord,
  PredictionAccuracyReport,
  AccuracyPartAuditRow,
  HourlyMismatchRecord,
  HourlyRecipeMismatchRecord,
  PartDossierResult,
  ReportMonthOption,
} from "@/types";

interface DefectsReportsViewProps {
  client: string;
  machine: string;
  die: string;
  period: string;
  startDate?: string;
  endDate?: string;
}

// 23 Process parameters as specified in Report_Structure_v6
const PARAMETERS = [
  "Acc Position 1",
  "Biscuit Thickness",
  "Clamp Force %",
  "Clamp Tonnage",
  "Cooling Step",
  "Deacc Position",
  "Die Close Core In Time",
  "Die Open Core Out Time",
  "Ejecter Step Time",
  "Extractor Step Time",
  "Intensification Pressure",
  "Intensification Time",
  "Metal Pressure",
  "Metal Temp",
  "Poring Step Time",
  "Shot Acc Pressure",
  "Shot Fwd Step Time",
  "Speed 1",
  "Speed 2",
  "Speed 3",
  "Speed 4",
  "Spray Time",
  "Total Cycle Time",
];

const PARAMETER_UNITS: Record<string, string> = {
  "Acc Position 1": "mm",
  "Biscuit Thickness": "mm",
  "Clamp Force %": "%",
  "Clamp Tonnage": "T",
  "Cooling Step": "sec",
  "Deacc Position": "mm",
  "Die Close Core In Time": "sec",
  "Die Open Core Out Time": "sec",
  "Ejecter Step Time": "sec",
  "Extractor Step Time": "sec",
  "Intensification Pressure": "MPa",
  "Intensification Time": "msec",
  "Metal Pressure": "MPa",
  "Metal Temp": "°C",
  "Poring Step Time": "sec",
  "Shot Acc Pressure": "MPa",
  "Shot Fwd Step Time": "sec",
  "Speed 1": "m/sec",
  "Speed 2": "m/sec",
  "Speed 3": "m/sec",
  "Speed 4": "m/sec",
  "Spray Time": "sec",
  "Total Cycle Time": "sec",
};

// Fallback sample data for UI review — calibrated to real reference schema
const SAMPLE_PRESCRIBED: PrescribedParameterRecord[] = [
  {
    machine_id: "UBE 850T-2",
    die_id: "S18",
    prescription_id: "75",
    date_provided: "2026-11-04 08:30",
    parameters: {
      "Acc Position 1": { min: 245.0, mean: 250.0, max: 255.0 },
      "Biscuit Thickness": { min: 28.0, mean: 30.5, max: 33.0 },
      "Clamp Force %": { min: 92.0, mean: 95.0, max: 98.0 },
      "Clamp Tonnage": { min: 820.0, mean: 850.0, max: 870.0 },
      "Cooling Step": { min: 14.0, mean: 15.0, max: 16.5 },
      "Deacc Position": { min: 110.0, mean: 115.0, max: 120.0 },
      "Die Close Core In Time": { min: 2.1, mean: 2.4, max: 2.7 },
      "Die Open Core Out Time": { min: 2.0, mean: 2.3, max: 2.6 },
      "Ejecter Step Time": { min: 1.2, mean: 1.5, max: 1.8 },
      "Extractor Step Time": { min: 3.0, mean: 3.5, max: 4.0 },
      "Intensification Pressure": { min: 36.0, mean: 38.0, max: 40.5 },
      "Intensification Time": { min: 18.0, mean: 20.0, max: 22.0 },
      "Metal Pressure": { min: 65.0, mean: 68.0, max: 71.0 },
      "Metal Temp": { min: 660.0, mean: 675.0, max: 690.0 },
      "Poring Step Time": { min: 4.5, mean: 5.0, max: 5.5 },
      "Shot Acc Pressure": { min: 13.5, mean: 14.0, max: 14.5 },
      "Shot Fwd Step Time": { min: 1.8, mean: 2.0, max: 2.2 },
      "Speed 1": { min: 0.18, mean: 0.22, max: 0.25 },
      "Speed 2": { min: 0.35, mean: 0.40, max: 0.45 },
      "Speed 3": { min: 2.2, mean: 2.5, max: 2.8 },
      "Speed 4": { min: 3.0, mean: 3.4, max: 3.7 },
      "Spray Time": { min: 6.0, mean: 7.0, max: 8.0 },
      "Total Cycle Time": { min: 42.0, mean: 45.0, max: 48.0 },
    },
  },
  {
    machine_id: "UBE 850T-2",
    die_id: "S17",
    prescription_id: "74",
    date_provided: "2026-11-03 14:15",
    parameters: {
      "Acc Position 1": { min: 240.0, mean: 248.0, max: 252.0 },
      "Biscuit Thickness": { min: 27.5, mean: 29.8, max: 32.0 },
      "Clamp Force %": { min: 90.0, mean: 94.0, max: 97.0 },
      "Clamp Tonnage": { min: 810.0, mean: 845.0, max: 865.0 },
      "Cooling Step": { min: 13.5, mean: 14.5, max: 16.0 },
      "Deacc Position": { min: 108.0, mean: 112.0, max: 118.0 },
      "Die Close Core In Time": { min: 2.0, mean: 2.3, max: 2.6 },
      "Die Open Core Out Time": { min: 1.9, mean: 2.2, max: 2.5 },
      "Ejecter Step Time": { min: 1.1, mean: 1.4, max: 1.7 },
      "Extractor Step Time": { min: 2.8, mean: 3.3, max: 3.8 },
      "Intensification Pressure": { min: 35.0, mean: 37.5, max: 40.0 },
      "Intensification Time": { min: 17.5, mean: 19.5, max: 21.5 },
      "Metal Pressure": { min: 64.0, mean: 67.0, max: 70.0 },
      "Metal Temp": { min: 655.0, mean: 670.0, max: 685.0 },
      "Poring Step Time": { min: 4.2, mean: 4.8, max: 5.3 },
      "Shot Acc Pressure": { min: 13.0, mean: 13.8, max: 14.3 },
      "Shot Fwd Step Time": { min: 1.7, mean: 1.9, max: 2.1 },
      "Speed 1": { min: 0.17, mean: 0.21, max: 0.24 },
      "Speed 2": { min: 0.33, mean: 0.38, max: 0.43 },
      "Speed 3": { min: 2.1, mean: 2.4, max: 2.7 },
      "Speed 4": { min: 2.9, mean: 3.3, max: 3.6 },
      "Spray Time": { min: 5.8, mean: 6.8, max: 7.8 },
      "Total Cycle Time": { min: 40.0, mean: 43.5, max: 46.5 },
    },
  },
];

// Fallback sample rows using real RICO reference sample (customer_qr is blank, prescription_id is id_calibration_used: 75)
// Dual-gate rule: predicted DEFECT only when prob > 60% AND params_out_of_range >= 4
const SAMPLE_DEFECT_COMPARISON: PartDefectComparisonRecord[] = [
  {
    source: "Neuriot labs",
    today_date: "2026-11-04",
    machine_id: "UBE 850T-2",
    die_id: "S18",
    manufactured_date: "2026-11-04",
    manufactured_time: "08:29:19",
    part_serial: "1104135924619",
    customer_qr: "",
    status: "Received",
    prescription_id: "75",
    predicted: { ok: "OK", blow_hole: "0", non_filling: "0", porosity: "0", shrinkage: "0", chip_off: "0", crack: "0" },
    recorded: { ok: "OK", blow_hole: "0", non_filling: "0", porosity: "0", shrinkage: "0", chip_off: "0", crack: "0", other: "0" },
    monitor_verdict: "PASS", params_out_of_range: 1, params_compared: 23, params_total: 23,
  },
  {
    source: "Neuriot labs",
    today_date: "2026-11-04",
    machine_id: "UBE 850T-2",
    die_id: "S18",
    manufactured_date: "2026-11-04",
    manufactured_time: "08:28:09",
    part_serial: "1104135824618",
    customer_qr: "",
    status: "Received",
    prescription_id: "75",
    // prob 82% (> 60%) AND oor 5 (>= 4) → DEFECT
    predicted: { ok: "DEFECT", blow_hole: "1 (82%)", non_filling: "0", porosity: "0", shrinkage: "0", chip_off: "0", crack: "0" },
    recorded: { ok: "DEFECT", blow_hole: "1", non_filling: "0", porosity: "0", shrinkage: "0", chip_off: "0", crack: "0", other: "0" },
    monitor_verdict: "FAIL", params_out_of_range: 5, params_compared: 23, params_total: 23,
  },
  {
    source: "Neuriot labs",
    today_date: "2026-11-04",
    machine_id: "UBE 850T-2",
    die_id: "S18",
    manufactured_date: "2026-11-04",
    manufactured_time: "08:27:00",
    part_serial: "1104135724617",
    customer_qr: "",
    status: "Received",
    prescription_id: "75",
    predicted: { ok: "OK", blow_hole: "0", non_filling: "0", porosity: "0", shrinkage: "0", chip_off: "0", crack: "0" },
    recorded: { ok: "OK", blow_hole: "0", non_filling: "0", porosity: "0", shrinkage: "0", chip_off: "0", crack: "0", other: "0" },
    monitor_verdict: "PASS", params_out_of_range: 2, params_compared: 23, params_total: 23,
  },
  {
    source: "Neuriot labs",
    today_date: "2026-11-04",
    machine_id: "UBE 850T-2",
    die_id: "S18",
    manufactured_date: "2026-11-04",
    manufactured_time: "08:25:50",
    part_serial: "1104135524616",
    customer_qr: "",
    status: "Received",
    prescription_id: "75",
    // prob 74% (> 60%) AND oor 6 (>= 4) → DEFECT
    predicted: { ok: "DEFECT", blow_hole: "0", non_filling: "1 (74%)", porosity: "0", shrinkage: "0", chip_off: "0", crack: "0" },
    recorded: { ok: "DEFECT", blow_hole: "0", non_filling: "1", porosity: "0", shrinkage: "0", chip_off: "0", crack: "0", other: "0" },
    monitor_verdict: "FAIL", params_out_of_range: 6, params_compared: 23, params_total: 23,
  },
  {
    source: "Neuriot labs",
    today_date: "2026-11-04",
    machine_id: "UBE 850T-2",
    die_id: "S18",
    manufactured_date: "2026-11-04",
    manufactured_time: "08:24:44",
    part_serial: "1104135424615",
    customer_qr: "",
    status: "Received",
    prescription_id: "75",
    predicted: { ok: "OK", blow_hole: "0", non_filling: "0", porosity: "0", shrinkage: "0", chip_off: "0", crack: "0" },
    recorded: { ok: "OK", blow_hole: "0", non_filling: "0", porosity: "0", shrinkage: "0", chip_off: "0", crack: "0", other: "0" },
    monitor_verdict: "PASS", params_out_of_range: 3, params_compared: 23, params_total: 23,
  },
  {
    source: "Neuriot labs",
    today_date: "2026-11-04",
    machine_id: "UBE 850T-2",
    die_id: "S18",
    manufactured_date: "2026-11-04",
    manufactured_time: "08:22:30",
    part_serial: "1104135324614",
    customer_qr: "",
    status: "Received",
    prescription_id: "75",
    // prob 68% (> 60%) BUT oor 2 (< 4) → below 4 threshold → NOT flagged DEFECT
    predicted: { ok: "OK", blow_hole: "0", non_filling: "0", porosity: "1 (68%)", shrinkage: "0", chip_off: "0", crack: "0" },
    recorded: { ok: "OK", blow_hole: "0", non_filling: "0", porosity: "0", shrinkage: "0", chip_off: "0", crack: "0", other: "0" },
    monitor_verdict: "PASS", params_out_of_range: 2, params_compared: 23, params_total: 23,
  },
];

export default function DefectsReportsView({
  client,
  machine,
  die,
  period,
  startDate,
  endDate,
}: DefectsReportsViewProps) {
  // Selected Sheet Tab: 4 Reports matching requested structure
  const [activeSheet, setActiveSheet] = useState<"prescribed" | "comparison" | "accuracy" | "hourly">("prescribed");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [recordedFilter, setRecordedFilter] = useState<
    "ALL" | "OK" | "DEFECT" | "IN_PROGRESS" | "PENDING" | "OVERDUE" | "PRELIMINARY_DEFECT" | "UNKNOWN"
  >("ALL");
  const [predictedFilter, setPredictedFilter] = useState<"ALL" | "OK" | "DEFECT" | "NOT_SCANNED">("ALL");
  const [defectCategory, setDefectCategory] = useState<string>("ALL");
  const [page, setPage] = useState<number>(1);
  const pageSize = 500;
  const [includeFullHistory, setIncludeFullHistory] = useState<boolean>(false);
  const [outcomeFilter, setOutcomeFilter] = useState<"ALL" | "GAIN" | "LOSS" | "MISSED">("ALL");
  const [hourlySubTab, setHourlySubTab] = useState<"recipe" | "process">("recipe");
  const [isExporting, setIsExporting] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const [exportNotification, setExportNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [reportMonth, setReportMonth] = useState<string>(""); // "" = auto-scope to valid <=1 month period

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    setPage(1);
  }, [client, machine, die, period, startDate, endDate, reportMonth, debouncedSearch, recordedFilter, predictedFilter, defectCategory]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  // Whenever the user actively changes the top dashboard Period or Custom Range dates,
  // clear any manual month pill override so the new selection takes effect immediately.
  const prevTopPeriodRef = useRef({ period, startDate, endDate });
  useEffect(() => {
    const prev = prevTopPeriodRef.current;
    if (prev.period !== period || prev.startDate !== startDate || prev.endDate !== endDate) {
      prevTopPeriodRef.current = { period, startDate, endDate };
      if (reportMonth) {
        setReportMonth("");
      }
    }
  }, [period, startDate, endDate, reportMonth]);

  // Global Part Search Modal State
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [dossierPart, setDossierPart] = useState<PartDossierResult | null>(null);
  const [isDossierOpen, setIsDossierOpen] = useState(false);

  // Support deep-link ?part=<id_part> to open Part Dossier directly
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const partParam = params.get("part")?.trim();
    if (!partParam) return;
    setSearchTerm(partParam);
    setActiveSheet("comparison");
    setIsLookingUp(true);
    ReportService.lookupPart(partParam)
      .then((res) => {
        setDossierPart(res);
        setIsDossierOpen(true);
      })
      .catch(() => {
        setLookupError(`Part '${partParam}' not found in database.`);
      })
      .finally(() => setIsLookingUp(false));
  }, []);

  // Available months for month-by-month selector
  const { data: monthsRes } = useQuery({
    queryKey: ["reports", "months"],
    queryFn: () => ReportService.getAvailableMonths(),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const fallbackMonths = useMemo<ReportMonthOption[]>(() => {
    const out: ReportMonthOption[] = [];
    const now = new Date();
    for (let i = 0; i < 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const lbl = d.toLocaleString("en-US", { month: "long", year: "numeric" });
      out.push({ value: val, label: lbl });
    }
    return out;
  }, []);

  // Compute effective 1-month scoped period (blocks "all" and "ytd" in UI preview)
  const isGlobalPeriodOversized = period === "all" || period === "ytd";

  const customRangeValidationError = useMemo(() => {
    if (reportMonth || period !== "custom") return null;
    if (!startDate || !endDate) {
      return "Please select both From and To dates to load Custom Range reports.";
    }
    const d1 = new Date(startDate);
    const d2 = new Date(endDate);
    if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) {
      return "Invalid custom date selection.";
    }
    if (d2 < d1) {
      return "Custom Range 'To' date cannot be earlier than 'From' date.";
    }
    const diffDays = Math.floor((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    if (diffDays > 31) {
      return `Selected Custom Range spans ${diffDays} days. UI preview is limited to 31 days; use Complete History Export for multi-month downloads.`;
    }
    return null;
  }, [reportMonth, period, startDate, endDate]);

  const effectivePeriod = useMemo(() => {
    if (reportMonth) return reportMonth;
    if (isGlobalPeriodOversized) {
      return monthsRes?.months?.[0]?.value || "last_month";
    }
    return period || "last_month";
  }, [reportMonth, isGlobalPeriodOversized, monthsRes?.months, period]);

  const effectiveStartDate = !reportMonth && period === "custom" ? startDate : undefined;
  const effectiveEndDate = !reportMonth && period === "custom" ? endDate : undefined;

  // Live Query from backend API (full-period search, filter & pagination)
  const { data: reportData, isLoading, isFetching, isError } = useQuery({
    queryKey: [
      "reports",
      "preview",
      {
        client,
        machine,
        die,
        effectivePeriod,
        effectiveStartDate,
        effectiveEndDate,
        debouncedSearch,
        recordedFilter,
        predictedFilter,
        defectCategory,
        page,
        pageSize,
        includeFullHistory,
      },
    ],
    queryFn: () =>
      ReportService.getPreview({
        client,
        machine,
        die,
        period: effectivePeriod,
        start_date: effectiveStartDate,
        end_date: effectiveEndDate,
        search: activeSheet === "comparison" && debouncedSearch ? debouncedSearch : undefined,
        recorded_status: recordedFilter,
        predicted_status: predictedFilter,
        defect_category: defectCategory,
        page,
        page_size: pageSize,
        include_full_history: includeFullHistory,
      }),
    enabled: !customRangeValidationError,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const availableMonths: ReportMonthOption[] = useMemo(() => {
    if (reportData?.summary?.available_months?.length) return reportData.summary.available_months;
    if (monthsRes?.months?.length) return monthsRes.months;
    return fallbackMonths;
  }, [reportData?.summary?.available_months, monthsRes?.months, fallbackMonths]);

  const effectivePeriodLabel = useMemo(() => {
    if (effectivePeriod === "today") return "Today";
    if (effectivePeriod === "last_7_days") return "Last 7 Days";
    if (effectivePeriod === "last_month") return "Last 30 Days";
    if (effectivePeriod === "custom") {
      if (effectiveStartDate && effectiveEndDate) {
        return `${effectiveStartDate} to ${effectiveEndDate}`;
      }
      return "Custom Range (≤31 Days)";
    }
    const found = availableMonths.find((m) => m.value === effectivePeriod);
    if (found) return found.label;
    return effectivePeriod;
  }, [effectivePeriod, effectiveStartDate, effectiveEndDate, availableMonths]);

  const activeMonthIndex = useMemo(
    () => availableMonths.findIndex((m) => m.value === effectivePeriod),
    [availableMonths, effectivePeriod]
  );

  const formatShortMonth = (m: ReportMonthOption) => {
    const parts = m.label.split(" ");
    if (parts.length === 2) {
      return `${parts[0].slice(0, 3)} ${parts[1]}`;
    }
    return m.label;
  };

  const livePrescribed = useMemo(
    () =>
      reportData
        ? (reportData.prescribed_parameters as unknown as PrescribedParameterRecord[])
        : isError
          ? SAMPLE_PRESCRIBED
          : [],
    [reportData, isError]
  );

  const liveDefectComparison = useMemo(
    () =>
      reportData
        ? (reportData.part_defect_records as unknown as PartDefectComparisonRecord[])
        : isError
          ? SAMPLE_DEFECT_COMPARISON
          : [],
    [reportData, isError]
  );

  const liveHourly: HourlyMismatchRecord[] = useMemo(
    () => reportData?.hourly_mismatches || [],
    [reportData?.hourly_mismatches]
  );

  const liveRecipeHourly: HourlyRecipeMismatchRecord[] = useMemo(
    () => reportData?.hourly_recipe_mismatches || [],
    [reportData?.hourly_recipe_mismatches]
  );

  const parameterUnits = useMemo(
    () => ({ ...PARAMETER_UNITS, ...(reportData?.summary?.parameter_units || {}) }),
    [reportData?.summary?.parameter_units]
  );

  const filterCounts = reportData?.summary?.filter_counts;

  // Live or computed Prediction Accuracy
  const liveAccuracy: PredictionAccuracyReport = useMemo(() => {
    if (reportData?.prediction_accuracy) {
      return reportData.prediction_accuracy;
    }

    // Dynamic fallback evaluation matching backend domain definition
    const defectDefs = [
      { key: "blow_hole", label: "Blow Hole" },
      { key: "crack", label: "Crack" },
      { key: "non_filling", label: "Non-filling" },
      { key: "porosity", label: "Porosity" },
      { key: "shrinkage", label: "Shrinkage" },
      { key: "chip_off", label: "Chip-off" },
    ] as const;

    const counts: Record<string, { predicted: number; gains: number; losses: number; actual: number; missed: number }> = {};
    defectDefs.forEach((d) => {
      counts[d.label] = { predicted: 0, gains: 0, losses: 0, actual: 0, missed: 0 };
    });

    const audit_rows: AccuracyPartAuditRow[] = [];
    const missed_defects: AccuracyPartAuditRow[] = [];

    let totalParts = 0;
    let unscannedCount = 0;
    let actualOk = 0;
    let actualNg = 0;
    let trueOk = 0;
    let trueNg = 0;
    let falseNg = 0;
    let falseOk = 0;

    liveDefectComparison.forEach((r) => {
      const predVerdict = String(r.predicted.ok || "").trim().toUpperCase();
      const scanned =
        predVerdict !== "NOT SCANNED" &&
        ((r.params_compared ?? 0) > 0 || Boolean(r.monitor_verdict) || predVerdict === "OK" || predVerdict === "DEFECT");
      if (!scanned || predVerdict === "NOT SCANNED") {
        unscannedCount += 1;
        return;
      }

      const recVerdict = String(r.recorded.ok || "").trim().toUpperCase();
      if (recVerdict !== "OK" && recVerdict !== "NG" && recVerdict !== "DEFECT") {
        return;
      }

      totalParts += 1;
      const recOk = recVerdict === "OK";
      const predOk = predVerdict === "OK";
      if (recOk) {
        actualOk += 1;
        if (predOk) trueOk += 1;
        else falseNg += 1;
      } else {
        actualNg += 1;
        if (!predOk) trueNg += 1;
        else falseOk += 1;
      }

      defectDefs.forEach(({ key, label }) => {
        const pVal = String(r.predicted[key] || "0").trim();
        const rVal = String(r.recorded[key] || "0").trim();
        if (rVal.startsWith("1")) {
          counts[label].actual += 1;
          if (predOk || !pVal.startsWith("1")) {
            counts[label].missed += 1;
          }
          if (predOk) {
            missed_defects.push({
              part_serial: r.part_serial,
              customer_qr: r.customer_qr,
              status: r.status,
              prescription_id: r.prescription_id,
              machine_id: r.machine_id,
              die_id: r.die_id,
              manufactured_date: r.manufactured_date,
              manufactured_time: r.manufactured_time,
              defect_type: label,
              predicted_label: "OK",
              recorded_label: `${label} (1)`,
              outcome: "MISSED",
            });
          }
        }
        if (!predOk && pVal.startsWith("1")) {
          counts[label].predicted += 1;
          const isGain = rVal.startsWith("1");
          if (isGain) counts[label].gains += 1;
          else counts[label].losses += 1;
          audit_rows.push({
            part_serial: r.part_serial,
            customer_qr: r.customer_qr,
            status: r.status,
            prescription_id: r.prescription_id,
            machine_id: r.machine_id,
            die_id: r.die_id,
            manufactured_date: r.manufactured_date,
            manufactured_time: r.manufactured_time,
            defect_type: label,
            predicted_label: pVal,
            recorded_label: rVal,
            outcome: isGain ? "GAIN" : "LOSS",
          });
        }
      });
    });

    let totalPred = 0;
    let totalGains = 0;
    let totalLosses = 0;

    const breakdown = defectDefs.map(({ label }) => {
      const c = counts[label];
      totalPred += c.predicted;
      totalGains += c.gains;
      totalLosses += c.losses;
      return {
        defect_type: label,
        predicted_count: c.predicted,
        gains: c.gains,
        losses: c.losses,
        actual_count: c.actual,
        missed_count: c.missed,
        recall_pct: c.actual > 0 ? Number((((c.actual - c.missed) / c.actual) * 100).toFixed(1)) : 0,
        accuracy_pct: c.predicted > 0 ? Number(((c.gains / c.predicted) * 100).toFixed(1)) : 0,
      };
    });

    const okAcc = actualOk > 0 ? Number(((trueOk / actualOk) * 100).toFixed(1)) : 100.0;
    const ngAcc = actualNg > 0 ? Number(((trueNg / actualNg) * 100).toFixed(1)) : 0.0;
    const overallAcc = totalParts > 0 ? Number((((trueOk + trueNg) / totalParts) * 100).toFixed(1)) : 0;
    const balAcc = actualNg > 0 ? Number(((okAcc + ngAcc) / 2).toFixed(1)) : okAcc;

    return {
      sample_size: totalPred,
      total_gains: totalGains,
      total_losses: totalLosses,
      overall_accuracy_pct: overallAcc,
      ok_accuracy_pct: okAcc,
      ng_accuracy_pct: ngAcc,
      balanced_accuracy_pct: balAcc,
      part_precision_pct: trueNg + falseNg > 0 ? Number(((trueNg / (trueNg + falseNg)) * 100).toFixed(1)) : 0,
      f1_score_pct: 0,
      total_parts_evaluated: totalParts,
      unscanned_count: unscannedCount,
      true_ok_count: trueOk,
      false_ng_count: falseNg,
      false_ok_count: falseOk,
      true_ng_count: trueNg,
      actual_ok_count: actualOk,
      actual_ng_count: actualNg,
      breakdown,
      audit_rows,
      missed_defects,
    };
  }, [reportData?.prediction_accuracy, liveDefectComparison]);

  // Filtered lists with local search
  const filteredPrescribed = useMemo(() => {
    return livePrescribed.filter((row) => {
      if (die !== "All" && row.die_id !== die) return false;
      if (machine !== "All" && row.machine_id !== machine) return false;
      if (!searchTerm) return true;
      const q = searchTerm.toLowerCase();
      return (
        row.prescription_id.toLowerCase().includes(q) ||
        row.die_id.toLowerCase().includes(q) ||
        row.machine_id.toLowerCase().includes(q)
      );
    });
  }, [livePrescribed, die, machine, searchTerm]);

  const filteredDefectComparison = useMemo(() => {
    // Backend already filters across the complete period; local filter provides instant feedback while typing before debounce settles
    return liveDefectComparison.filter((row) => {
      if (die !== "All" && row.die_id !== die) return false;
      if (machine !== "All" && row.machine_id !== machine) return false;
      if (!searchTerm) return true;
      const q = searchTerm.toLowerCase();
      return (
        row.part_serial.toLowerCase().includes(q) ||
        row.customer_qr.toLowerCase().includes(q) ||
        (row.status && row.status.toLowerCase().includes(q)) ||
        (row.inspection_state && row.inspection_state.toLowerCase().includes(q)) ||
        row.prescription_id.toLowerCase().includes(q) ||
        row.die_id.toLowerCase().includes(q)
      );
    });
  }, [liveDefectComparison, die, machine, searchTerm]);

  const filteredHourly = useMemo(() => {
    return liveHourly.filter((row) => {
      if (die !== "All" && row.die_id !== die) return false;
      if (machine !== "All" && row.machine_id !== machine) return false;
      if (!searchTerm) return true;
      const q = searchTerm.toLowerCase();
      return (
        row.date.toLowerCase().includes(q) ||
        row.hour_window.toLowerCase().includes(q) ||
        row.die_id.toLowerCase().includes(q) ||
        row.machine_id.toLowerCase().includes(q)
      );
    });
  }, [liveHourly, die, machine, searchTerm]);

  const filteredRecipeHourly = useMemo(() => {
    return liveRecipeHourly.filter((row) => {
      if (die !== "All" && row.die_id !== die) return false;
      if (machine !== "All" && row.machine_id !== machine) return false;
      if (!searchTerm) return true;
      const q = searchTerm.toLowerCase();
      return (
        row.date.toLowerCase().includes(q) ||
        row.hour_window.toLowerCase().includes(q) ||
        row.die_id.toLowerCase().includes(q) ||
        row.machine_id.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q) ||
        row.deviated_parameters?.some((p) => p.toLowerCase().includes(q)) ||
        row.lower_mismatches?.some((p) => p.toLowerCase().includes(q)) ||
        row.upper_mismatches?.some((p) => p.toLowerCase().includes(q)) ||
        row.unavailable_parameters?.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [liveRecipeHourly, die, machine, searchTerm]);

  const handleGlobalLookup = async () => {
    const q = searchTerm.trim();
    if (!q) return;
    setIsLookingUp(true);
    setLookupError(null);
    try {
      const res = await ReportService.lookupPart(q);
      setDossierPart(res);
      setIsDossierOpen(true);
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setLookupError(errMsg || `Part '${q}' not found in database.`);
      setTimeout(() => setLookupError(null), 4500);
    } finally {
      setIsLookingUp(false);
    }
  };

  const combinedAuditRows = useMemo(() => {
    if (outcomeFilter === "MISSED") {
      return liveAccuracy.missed_defects || [];
    }
    if (outcomeFilter === "ALL") {
      return [...liveAccuracy.audit_rows, ...(liveAccuracy.missed_defects || [])];
    }
    return liveAccuracy.audit_rows;
  }, [outcomeFilter, liveAccuracy.audit_rows, liveAccuracy.missed_defects]);

  const filteredAuditRows = useMemo(() => {
    return combinedAuditRows.filter((row) => {
      if (die !== "All" && row.die_id !== die) return false;
      if (machine !== "All" && row.machine_id !== machine) return false;
      if (outcomeFilter !== "ALL" && row.outcome !== outcomeFilter) return false;
      if (!searchTerm) return true;
      const q = searchTerm.toLowerCase();
      return (
        row.part_serial.toLowerCase().includes(q) ||
        row.customer_qr.toLowerCase().includes(q) ||
        (row.status && row.status.toLowerCase().includes(q)) ||
        row.prescription_id.toLowerCase().includes(q) ||
        row.defect_type.toLowerCase().includes(q) ||
        row.outcome.toLowerCase().includes(q)
      );
    });
  }, [combinedAuditRows, die, machine, outcomeFilter, searchTerm]);

  // Export handler (supports current period XLSX, complete-history XLSX, and unlimited streaming CSV)
  const handleExport = async (mode: "period_xlsx" | "complete_xlsx" | "complete_csv" = "period_xlsx") => {
    setIsExportMenuOpen(false);
    const useCompletePeriod = mode !== "period_xlsx";
    const exportPeriod = useCompletePeriod ? (period || "all") : effectivePeriod;
    const exportStart = useCompletePeriod && period === "custom" ? startDate : effectiveStartDate;
    const exportEnd = useCompletePeriod && period === "custom" ? endDate : effectiveEndDate;
    const format: "xlsx" | "csv" = mode === "complete_csv" ? "csv" : "xlsx";

    try {
      setIsExporting(true);
      setExportNotification(null);

      await ReportService.downloadExcel({
        client,
        machine,
        die,
        period: exportPeriod,
        start_date: exportStart,
        end_date: exportEnd,
        format,
        include_full_history: true,
        recorded_status: recordedFilter,
        predicted_status: predictedFilter,
        defect_category: defectCategory,
        search: debouncedSearch || undefined,
      });

      const modeLabel =
        mode === "complete_csv"
          ? "Complete Part-Wise CSV"
          : mode === "complete_xlsx"
            ? "Complete History Excel"
            : `Excel (${effectivePeriodLabel})`;
      setExportNotification({
        type: "success",
        message: `${modeLabel} for ${die} exported successfully!`,
      });
      setTimeout(() => setExportNotification(null), 4000);
    } catch (err: unknown) {
      console.error("Export error:", err);
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : "Failed to download report. Please verify connection and try again.";
      setExportNotification({
        type: "error",
        message: errMsg,
      });
      setTimeout(() => setExportNotification(null), 6000);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Export notification toast */}
      {exportNotification && (
        <div
          className={`border text-xs px-3.5 py-2 rounded-lg flex items-center justify-between animate-fadeIn ${exportNotification.type === "success"
              ? "bg-emerald-950/70 border-emerald-500/50 text-emerald-200"
              : "bg-red-950/70 border-red-500/50 text-red-200"
            }`}
        >
          <div className="flex items-center gap-2">
            {exportNotification.type === "success" ? (
              <svg className="w-4 h-4 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-4 h-4 text-red-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            )}
            <span>{exportNotification.message}</span>
          </div>
          <button
            onClick={() => setExportNotification(null)}
            className="text-gray-400 hover:text-white text-xs font-bold ml-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Month-by-Month Scope Bar (Readable 1-Month Selector) */}
      <div className="bg-[#151C2C] border border-[#252D3D] rounded-xl p-3 space-y-2.5 text-xs">
        {/* Top Row: Active Period Summary + Matched Parts + Mode Notice */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-1.5 text-cyan-400 font-bold uppercase tracking-wider text-[11px]">
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
              <span>Report Period (Month-by-Month)</span>
            </div>

            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/15 text-cyan-200 border border-cyan-400/40">
              Showing: {effectivePeriodLabel}
            </span>

            {reportData?.summary && !reportData.summary.too_large && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#0E131F] text-gray-300 border border-[#252D3D]">
                {(reportData.summary.matching_parts ?? reportData.summary.total_parts).toLocaleString()} parts
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isGlobalPeriodOversized && !reportMonth && (
              <span className="text-[11px] font-medium text-amber-300 bg-amber-950/40 border border-amber-500/35 px-2.5 py-0.5 rounded-md">
                Scoped to 1 month for fast loading (All Time / YTD disabled)
              </span>
            )}
            {reportMonth && !isGlobalPeriodOversized && (
              <button
                onClick={() => setReportMonth("")}
                className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 bg-cyan-950/40 border border-cyan-500/30 px-2.5 py-0.5 rounded-md cursor-pointer transition-colors"
              >
                Sync with Dashboard Filter
              </button>
            )}
          </div>
        </div>

        {/* Bottom Row: Quick Windows + Clickable Month Pills + Older Months Dropdown */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#252D3D]/70">
          {/* Quick Rolling Presets */}
          <div className="flex items-center gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mr-1">
              Quick:
            </span>
            {(
              [
                { value: "today", label: "Today" },
                { value: "last_7_days", label: "Last 7 Days" },
                { value: "last_month", label: "Last 30 Days" },
              ] as const
            ).map((q) => {
              const isActive = effectivePeriod === q.value;
              return (
                <button
                  key={q.value}
                  onClick={() => setReportMonth(q.value)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/60 shadow-sm"
                      : "bg-[#0E131F] text-gray-400 hover:text-gray-200 border border-[#252D3D] hover:border-gray-600"
                  }`}
                >
                  {q.label}
                </button>
              );
            })}
          </div>

          <div className="h-4 w-px bg-[#252D3D] hidden sm:block" />

          {/* Month-by-Month Pills */}
          <div className="flex items-center gap-1 flex-wrap">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mr-1">
              Month:
            </span>

            {/* Previous Month Stepper (older) */}
            <button
              onClick={() => {
                const nextIdx = activeMonthIndex === -1 ? 0 : Math.min(availableMonths.length - 1, activeMonthIndex + 1);
                if (availableMonths[nextIdx]) setReportMonth(availableMonths[nextIdx].value);
              }}
              disabled={availableMonths.length === 0 || activeMonthIndex === availableMonths.length - 1}
              title="Previous Month"
              className="px-2 py-1 rounded-lg text-[11px] font-bold bg-[#0E131F] text-gray-300 hover:text-white border border-[#252D3D] hover:border-gray-600 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              ‹
            </button>

            {availableMonths.slice(0, 6).map((m) => {
              const isActive = effectivePeriod === m.value;
              return (
                <button
                  key={m.value}
                  onClick={() => setReportMonth(m.value)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/60 shadow-sm"
                      : "bg-[#0E131F] text-gray-300 hover:text-white border border-[#252D3D] hover:border-gray-600"
                  }`}
                >
                  {formatShortMonth(m)}
                </button>
              );
            })}

            {/* Next Month Stepper (newer) */}
            <button
              onClick={() => {
                const prevIdx = activeMonthIndex <= 0 ? 0 : activeMonthIndex - 1;
                if (availableMonths[prevIdx]) setReportMonth(availableMonths[prevIdx].value);
              }}
              disabled={availableMonths.length === 0 || activeMonthIndex === 0}
              title="Next Month"
              className="px-2 py-1 rounded-lg text-[11px] font-bold bg-[#0E131F] text-gray-300 hover:text-white border border-[#252D3D] hover:border-gray-600 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              ›
            </button>

            {/* Full Month Dropdown if >6 months or jumping directly */}
            {availableMonths.length > 6 && (
              <select
                value={activeMonthIndex >= 6 ? effectivePeriod : ""}
                onChange={(e) => {
                  if (e.target.value) setReportMonth(e.target.value);
                }}
                className="ml-1 bg-[#0E131F] border border-[#252D3D] text-gray-300 text-[11px] font-medium rounded-lg px-2 py-1 focus:border-cyan-500 focus:outline-none cursor-pointer"
              >
                <option value="">Older Months...</option>
                {availableMonths.slice(6).map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Size Limit / Validation / Truncation Warning Banner */}
      {(customRangeValidationError || reportData?.summary?.size_warning) && (
        <div
          className={`border text-xs px-3.5 py-2.5 rounded-xl flex items-start gap-2.5 ${
            customRangeValidationError || reportData?.summary?.too_large
              ? "bg-red-950/60 border-red-500/50 text-red-200"
              : "bg-amber-950/50 border-amber-500/40 text-amber-200"
          }`}
        >
          <svg
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              customRangeValidationError || reportData?.summary?.too_large
                ? "text-red-400"
                : "text-amber-400"
            }`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <div>
            <span className="font-bold uppercase tracking-wider mr-1.5">
              {customRangeValidationError || reportData?.summary?.too_large ? "Data Size Guardrail:" : "Preview Notice:"}
            </span>
            <span>{customRangeValidationError || reportData?.summary?.size_warning}</span>
          </div>
        </div>
      )}

      {/* Unified Single Control Toolbar: Sheet Switcher (Left) + Search & Export Excel (Right) */}
      <div className="bg-[#151C2C] border border-[#252D3D] rounded-xl p-2.5 sm:p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Left: Sheet Switcher Tabs + Live Sync Badge */}
        <div className="flex items-center gap-2 overflow-x-auto">
          <div className="flex items-center gap-1.5 p-1 bg-[#0E131F] rounded-lg border border-[#252D3D] shrink-0">
            <button
              onClick={() => setActiveSheet("prescribed")}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer whitespace-nowrap ${activeSheet === "prescribed"
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm"
                  : "text-gray-400 hover:text-gray-200 hover:bg-white/5 border border-transparent"
                }`}
            >
              <span>Prescription History</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-bold bg-[#151C2C] text-cyan-400 border border-cyan-500/30">
                {filteredPrescribed.length}
              </span>
            </button>

            <button
              onClick={() => setActiveSheet("comparison")}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer whitespace-nowrap ${activeSheet === "comparison"
                  ? "bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm"
                  : "text-gray-400 hover:text-gray-200 hover:bg-white/5 border border-transparent"
                }`}
            >
              <span>Predicted vs Actual</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-bold bg-[#151C2C] text-purple-400 border border-purple-500/30">
                {(reportData?.summary?.filtered_total ?? filteredDefectComparison.length).toLocaleString()}
              </span>
            </button>

            <button
              onClick={() => setActiveSheet("accuracy")}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer whitespace-nowrap ${activeSheet === "accuracy"
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm"
                  : "text-gray-400 hover:text-gray-200 hover:bg-white/5 border border-transparent"
                }`}
            >
              <span>Prediction Accuracy</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-bold bg-[#151C2C] text-emerald-400 border border-emerald-500/30">
                {liveAccuracy.overall_accuracy_pct}%
              </span>
            </button>

            <button
              onClick={() => setActiveSheet("hourly")}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer whitespace-nowrap ${activeSheet === "hourly"
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm"
                  : "text-gray-400 hover:text-gray-200 hover:bg-white/5 border border-transparent"
                }`}
            >
              <span>Hourly Mismatches</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-bold bg-[#151C2C] text-amber-400 border border-amber-500/30">
                {filteredHourly.length}
              </span>
            </button>
          </div>

          {filterCounts && (
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-mono text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 shrink-0"
              title={`ML Scanned Coverage: ${filterCounts.scanned_parts.toLocaleString()} / ${filterCounts.total_parts.toLocaleString()} parts`}
            >
              <span>Coverage:</span>
              <span className="font-bold">{filterCounts.coverage_pct}%</span>
            </span>
          )}

          {(isLoading || isFetching) && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-mono text-cyan-300 bg-cyan-950/60 border border-cyan-500/40 animate-pulse shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
              SYNCING...
            </span>
          )}
        </div>

        {/* Right: Search Filter + Global DB Lookup + Export / Download Excel Button */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-between sm:justify-end">
          {/* Quick Search + Global DB Search */}
          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <div className="relative w-full sm:w-56 md:w-64">
              <input
                type="text"
                placeholder={
                  activeSheet === "prescribed"
                    ? "Filter prescription ID or die..."
                    : activeSheet === "comparison"
                      ? "Search serial or QR (Press Enter to DB Lookup)..."
                      : activeSheet === "hourly"
                        ? "Filter date or hour..."
                        : "Search serial, defect, outcome..."
                }
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchTerm.trim()) {
                    handleGlobalLookup();
                  }
                }}
                className="w-full bg-[#0E131F] border border-[#252D3D] text-gray-200 text-xs rounded-lg pl-8 pr-3 py-1.5 focus:outline-none focus:border-cyan-500/60 placeholder-gray-500 font-mono"
              />
              <svg
                className="w-3.5 h-3.5 text-gray-500 absolute left-2.5 top-2.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2.5 top-2 text-gray-400 hover:text-gray-200 text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              onClick={handleGlobalLookup}
              disabled={isLookingUp || !searchTerm.trim()}
              className="px-2.5 py-1.5 bg-[#172238] hover:bg-[#1E2E4C] border border-cyan-500/40 text-cyan-300 text-xs font-bold rounded-lg transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 whitespace-nowrap flex items-center gap-1.5 shadow-sm"
              title="Search entire database by Part Serial or QR directly without downloading Excel"
            >
              {isLookingUp ? (
                <div className="w-3 h-3 border-2 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin" />
              ) : (
                <svg className="w-3.5 h-3.5 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              )}
              <span className="hidden sm:inline">Lookup DB</span>
            </button>
          </div>

          {/* Export Split Dropdown Button */}
          <div className="relative inline-flex shrink-0" ref={exportMenuRef}>
            <button
              onClick={() => handleExport("period_xlsx")}
              disabled={isExporting || Boolean(customRangeValidationError) || Boolean(reportData?.summary?.too_large)}
              className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold rounded-l-lg shadow-md shadow-emerald-900/30 border border-emerald-400/30 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-wider whitespace-nowrap"
              title="Download multi-sheet Excel (.xlsx) for selected period"
            >
              {isExporting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                  <span className="text-[11px]">Generating...</span>
                </>
              ) : (
                <>
                  <svg
                    className="w-3.5 h-3.5 text-emerald-100"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                  <span className="text-[11px]">Export Excel</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsExportMenuOpen((prev) => !prev)}
              disabled={isExporting}
              className="px-2 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-r-lg border-y border-r border-emerald-400/30 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
              title="More download formats & full-history exports"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {isExportMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-64 bg-[#0E131F] border border-[#2A3447] rounded-xl shadow-2xl z-50 overflow-hidden py-1">
                <button
                  onClick={() => handleExport("period_xlsx")}
                  disabled={Boolean(customRangeValidationError) || Boolean(reportData?.summary?.too_large)}
                  className="w-full text-left px-3.5 py-2 text-xs text-gray-200 hover:bg-emerald-500/15 hover:text-emerald-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex flex-col gap-0.5"
                >
                  <span className="font-bold">Period Excel (.xlsx)</span>
                  <span className="text-[10px] text-gray-400">Multi-sheet workbook ({effectivePeriodLabel})</span>
                </button>
                <button
                  onClick={() => handleExport("complete_xlsx")}
                  disabled={period === "custom" && (!startDate || !endDate || startDate > endDate)}
                  className="w-full text-left px-3.5 py-2 text-xs text-gray-200 hover:bg-cyan-500/15 hover:text-cyan-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex flex-col gap-0.5 border-t border-[#1E2638]"
                >
                  <span className="font-bold">Complete History Excel (.xlsx)</span>
                  <span className="text-[10px] text-gray-400">Bypasses 31-day cap; includes full prescription history</span>
                </button>
                <button
                  onClick={() => handleExport("complete_csv")}
                  disabled={period === "custom" && (!startDate || !endDate || startDate > endDate)}
                  className="w-full text-left px-3.5 py-2 text-xs text-gray-200 hover:bg-purple-500/15 hover:text-purple-300 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex flex-col gap-0.5 border-t border-[#1E2638]"
                >
                  <span className="font-bold">Complete Raw Data (.csv)</span>
                  <span className="text-[10px] text-gray-400">Streaming CSV export for large / multi-month datasets</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Global Lookup Error Alert */}
      {lookupError && (
        <div className="mb-4 p-3 bg-red-950/70 border border-red-500/40 text-red-300 text-xs rounded-xl flex items-center justify-between animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-red-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{lookupError}</span>
          </div>
          <button onClick={() => setLookupError(null)} className="text-red-400 hover:text-red-200 font-bold ml-4">✕</button>
        </div>
      )}

      {/* ─── SHEET 1 VIEW: PRESCRIPTION HISTORY ───────────────────────── */}
      {activeSheet === "prescribed" && (
        <div className="bg-[#151C2C] border border-[#252D3D] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#252D3D] flex flex-wrap items-center justify-between gap-2 bg-[#151C2C]/90">
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-gray-200 uppercase tracking-wider flex items-center gap-2">
                <span>Prescription History</span>
                <span className="text-[10px] text-gray-400 font-normal">
                  (Min, Mean & Max limits per parameter with engineering units & effective windows)
                </span>
              </h3>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Includes all prescriptions active or linked to parts in this period, effective dates, and part linkage counts.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIncludeFullHistory((prev) => !prev)}
                className={`text-[11px] font-bold px-2.5 py-1 rounded-md border transition-all cursor-pointer ${
                  includeFullHistory
                    ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/60"
                    : "bg-[#0E131F] text-gray-300 border-[#252D3D] hover:border-cyan-500/40 hover:text-cyan-300"
                }`}
                title="Toggle between prescriptions used in the selected period vs complete die/machine prescription history"
              >
                {includeFullHistory ? "Showing Full History" : "Show Full History"}
              </button>
              <span className="text-[11px] font-mono font-semibold text-cyan-400 bg-cyan-950/40 px-2.5 py-1 rounded-md border border-cyan-500/30 shrink-0">
                Responsible: Neuriot labs
              </span>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[560px]">
            <table className="w-full text-left text-xs border-collapse">
              {/* Header Tier 1: Groupings */}
              <thead className="bg-[#0E131F] sticky top-0 z-20">
                <tr className="border-b border-[#252D3D]">
                  <th
                    colSpan={8}
                    className="px-3 py-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-cyan-400 bg-[#121A29] border-r border-[#252D3D]"
                  >
                    Identification & Lifecycle
                  </th>
                  <th
                    colSpan={PARAMETERS.length * 3}
                    className="px-3 py-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-emerald-400 bg-[#10221B]"
                  >
                    Prescribed Parameters (23 Sensor Channels)
                  </th>
                </tr>

                {/* Header Tier 2: Parameter Names + UOM */}
                <tr className="border-b border-[#252D3D] text-[10px] text-gray-300">
                  <th className="px-3 py-1.5 font-bold bg-[#121A29] whitespace-nowrap">Machine ID</th>
                  <th className="px-3 py-1.5 font-bold bg-[#121A29] whitespace-nowrap">Die ID</th>
                  <th className="px-3 py-1.5 font-bold bg-[#121A29] whitespace-nowrap">Prescription ID</th>
                  <th className="px-3 py-1.5 font-bold bg-[#121A29] whitespace-nowrap">Date Provided</th>
                  <th className="px-3 py-1.5 font-bold bg-[#121A29] whitespace-nowrap">Effective From</th>
                  <th className="px-3 py-1.5 font-bold bg-[#121A29] whitespace-nowrap">Effective To</th>
                  <th className="px-3 py-1.5 font-bold bg-[#121A29] whitespace-nowrap">Status</th>
                  <th className="px-3 py-1.5 font-bold bg-[#121A29] border-r border-[#252D3D] whitespace-nowrap text-right">
                    Parts Linked
                  </th>
                  {PARAMETERS.map((p) => {
                    const unit = parameterUnits[p];
                    return (
                      <th
                        key={p}
                        colSpan={3}
                        className="px-2 py-1.5 font-bold text-center border-r border-[#252D3D]/60 bg-[#16222F] whitespace-nowrap"
                      >
                        {p}
                        {unit ? <span className="ml-1 text-[9px] font-normal text-cyan-300/80">({unit})</span> : null}
                      </th>
                    );
                  })}
                </tr>

                {/* Header Tier 3: Min / Mean / Max */}
                <tr className="border-b border-[#252D3D] text-[9px] font-mono uppercase text-gray-400 bg-[#0E131F]">
                  <th className="px-3 py-1" />
                  <th className="px-3 py-1" />
                  <th className="px-3 py-1" />
                  <th className="px-3 py-1" />
                  <th className="px-3 py-1" />
                  <th className="px-3 py-1" />
                  <th className="px-3 py-1" />
                  <th className="px-3 py-1 border-r border-[#252D3D]" />
                  {PARAMETERS.map((p) => (
                    <span key={p} className="contents">
                      <th className="px-1.5 py-1 text-center text-blue-400 font-semibold">Min</th>
                      <th className="px-1.5 py-1 text-center text-emerald-400 font-semibold">Mean</th>
                      <th className="px-1.5 py-1 text-center text-amber-400 font-semibold border-r border-[#252D3D]/60">Max</th>
                    </span>
                  ))}
                </tr>
              </thead>

              {/* Data Rows */}
              <tbody className="divide-y divide-[#252D3D]/60 font-mono text-[11px]">
                {filteredPrescribed.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8 + PARAMETERS.length * 3}
                      className="py-12 text-center text-gray-500 font-sans"
                    >
                      No prescribed parameter records found for this filter.
                    </td>
                  </tr>
                ) : (
                  filteredPrescribed.map((row, idx) => (
                    <tr
                      key={idx}
                      className="hover:bg-cyan-950/15 transition-colors odd:bg-[#151C2C] even:bg-[#121826]"
                    >
                      <td className="px-3 py-2 font-bold text-gray-200 whitespace-nowrap">
                        {row.machine_id}
                      </td>
                      <td className="px-3 py-2 font-bold text-cyan-400 whitespace-nowrap">
                        {row.die_id}
                      </td>
                      <td className="px-3 py-2 text-gray-300 font-semibold whitespace-nowrap">
                        {row.prescription_id}
                      </td>
                      <td className="px-3 py-2 text-gray-400 whitespace-nowrap">
                        {row.date_provided}
                      </td>
                      <td className="px-3 py-2 text-gray-300 whitespace-nowrap">
                        {row.effective_from || row.date_provided}
                      </td>
                      <td className="px-3 py-2 text-gray-400 whitespace-nowrap">
                        {row.effective_to || "Active"}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {row.is_active ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                            ACTIVE
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gray-700/40 text-gray-300 border border-gray-600/40">
                            SUPERSEDED
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-cyan-300 border-r border-[#252D3D] whitespace-nowrap">
                        {(row.parts_linked_count ?? 0).toLocaleString()}
                      </td>
                      {PARAMETERS.map((p) => {
                        const vals = row.parameters[p] || { min: "-", mean: "-", max: "-" };
                        return (
                          <span key={p} className="contents">
                            <td className="px-1.5 py-2 text-center text-blue-300/90">
                              {vals.min}
                            </td>
                            <td className="px-1.5 py-2 text-center text-emerald-300 font-semibold">
                              {vals.mean}
                            </td>
                            <td className="px-1.5 py-2 text-center text-amber-300/90 border-r border-[#252D3D]/60">
                              {vals.max}
                            </td>
                          </span>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── SHEET 2 VIEW: PREDICTED VS ACTUAL (DEFECTS) ──────────────── */}
      {activeSheet === "comparison" && (
        <div className="bg-[#151C2C] border border-[#252D3D] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#252D3D] flex items-center justify-between flex-wrap gap-3 bg-[#151C2C]/90">
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-gray-200 uppercase tracking-wider flex items-center gap-2">
                <span>Predicted vs Actual</span>
                <span className="text-[10px] text-gray-400 font-normal">
                  (Predicted vs. Recorded Defects)
                </span>
              </h3>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Part-level comparison between AI model defect predictions and shop-floor recorded defects.
                <span className="ml-2 text-cyan-300 font-medium">
                  • Defect Rule: Predicted DEFECT only if Defect Prob &gt; 60% AND Out of Range Params &ge; 4.
                </span>
              </p>
            </div>

            {/* Filter Controls for Recorded Inspection, Predicted Status, and Defect Category */}
            <div className="flex items-center gap-2.5 flex-wrap text-xs">
              {/* Recorded Inspection Filter */}
              <div className="flex items-center gap-1 flex-wrap bg-[#0E131F] border border-[#252D3D] rounded-lg p-1">
                <span className="text-[10px] text-gray-400 font-bold uppercase px-1">Recorded:</span>
                {(
                  [
                    { key: "ALL", label: "All", count: filterCounts?.total_parts, activeCls: "bg-cyan-500/20 text-cyan-300 border border-cyan-500/50" },
                    { key: "OK", label: "Passed", count: filterCounts?.recorded_ok, activeCls: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/50" },
                    { key: "DEFECT", label: "Failed", count: filterCounts?.recorded_defect, activeCls: "bg-rose-500/20 text-rose-300 border border-rose-500/50" },
                    { key: "PENDING", label: "Pending <72h", count: filterCounts?.pending_inspection, activeCls: "bg-amber-500/20 text-amber-300 border border-amber-500/50" },
                    { key: "OVERDUE", label: "Overdue ≥72h", count: filterCounts?.overdue_inspection, activeCls: "bg-orange-500/20 text-orange-300 border border-orange-500/50" },
                    { key: "PRELIMINARY_DEFECT", label: "Prelim Defect", count: filterCounts?.recorded_defect_in_progress, activeCls: "bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/50" },
                    {
                      key: "UNKNOWN",
                      label: "Other/Mismatch",
                      count: filterCounts ? (filterCounts.recorded_unknown ?? 0) + (filterCounts.status_mismatch ?? 0) : undefined,
                      activeCls: "bg-slate-600/30 text-slate-200 border border-slate-500/50",
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    onClick={() => setRecordedFilter(item.key)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                      recordedFilter === item.key ? item.activeCls : "text-gray-400 hover:text-gray-200"
                    }`}
                  >
                    <span>{item.label}</span>
                    {typeof item.count === "number" && (
                      <span className="text-[10px] font-mono opacity-80">({item.count.toLocaleString()})</span>
                    )}
                  </button>
                ))}
              </div>

              {/* Predicted Model Filter */}
              <div className="flex items-center gap-1 flex-wrap bg-[#0E131F] border border-[#252D3D] rounded-lg p-1">
                <span className="text-[10px] text-gray-400 font-bold uppercase px-1">Predicted:</span>
                {(
                  [
                    { key: "ALL", label: "All", count: filterCounts?.total_parts, activeCls: "bg-cyan-500/20 text-cyan-300 border border-cyan-500/50" },
                    { key: "OK", label: "Pred OK", count: filterCounts?.predicted_ok, activeCls: "bg-purple-500/20 text-purple-300 border border-purple-500/50" },
                    { key: "DEFECT", label: "Pred DEFECT", count: filterCounts?.predicted_defect, activeCls: "bg-rose-500/20 text-rose-300 border border-rose-500/50" },
                    { key: "NOT_SCANNED", label: "Not Scanned", count: filterCounts?.not_scanned, activeCls: "bg-slate-600/30 text-slate-200 border border-slate-500/50" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    onClick={() => setPredictedFilter(item.key)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                      predictedFilter === item.key ? item.activeCls : "text-gray-400 hover:text-gray-200"
                    }`}
                  >
                    <span>{item.label}</span>
                    {typeof item.count === "number" && (
                      <span className="text-[10px] font-mono opacity-80">({item.count.toLocaleString()})</span>
                    )}
                  </button>
                ))}
              </div>

              {/* Defect Category Select */}
              <select
                value={defectCategory}
                onChange={(e) => setDefectCategory(e.target.value)}
                className="bg-[#0E131F] border border-[#252D3D] text-gray-200 text-[11px] font-bold rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500 cursor-pointer"
                title="Filter by recorded defect category across complete period"
              >
                <option value="ALL">All Categories</option>
                <option value="blow_hole">Blow Hole</option>
                <option value="non_filling">Non-filling</option>
                <option value="porosity">Porosity</option>
                <option value="shrinkage">Shrinkage</option>
                <option value="chip_off">Chip-off</option>
                <option value="crack">Crack</option>
                <option value="other">Other</option>
              </select>

              <span className="text-[11px] font-mono font-semibold text-purple-400 bg-purple-950/40 px-2.5 py-1 rounded-md border border-purple-500/30 shrink-0">
                Responsible: Neuriot labs
              </span>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[560px]">
            <table className="w-full text-left text-xs border-collapse">
              {/* Header Tier 1: Groupings */}
              <thead className="bg-[#0E131F] sticky top-0 z-20">
                <tr className="border-b border-[#252D3D]">
                  <th
                    colSpan={11}
                    className="px-3 py-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-cyan-400 bg-[#121A29] border-r border-[#252D3D]"
                  >
                    Identification
                  </th>
                  <th
                    colSpan={3}
                    className="px-3 py-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-orange-400 bg-[#1A1500] border-r border-[#252D3D]"
                  >
                    Parameter Health
                  </th>
                  <th
                    colSpan={8}
                    className="px-3 py-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-purple-400 bg-[#1E1730] border-r border-[#252D3D]"
                  >
                    Predicted (Defects)
                  </th>
                  <th
                    colSpan={8}
                    className="px-3 py-2 text-center text-[11px] font-extrabold uppercase tracking-wider text-amber-400 bg-[#251F14]"
                  >
                    Recorded (Defects)
                  </th>
                </tr>

                {/* Header Tier 2: Column Names */}
                <tr className="border-b border-[#252D3D] text-[10px] text-gray-300 font-bold">
                  {/* Identification */}
                  <th className="px-2.5 py-1.5 bg-[#121A29]">Source</th>
                  <th className="px-2.5 py-1.5 bg-[#121A29]">Today&apos;s Date</th>
                  <th className="px-2.5 py-1.5 bg-[#121A29]">Machine ID</th>
                  <th className="px-2.5 py-1.5 bg-[#121A29]">Die ID</th>
                  <th className="px-2.5 py-1.5 bg-[#121A29]">Mfg Date</th>
                  <th className="px-2.5 py-1.5 bg-[#121A29]">Mfg Time</th>
                  <th className="px-2.5 py-1.5 bg-[#121A29]">Part Serial</th>
                  <th className="px-2.5 py-1.5 bg-[#121A29]">Customer QR</th>
                  <th className="px-2.5 py-1.5 text-center bg-[#121A29]">Status</th>
                  <th className="px-2.5 py-1.5 text-center bg-[#121A29] whitespace-nowrap">Inspection State</th>
                  <th className="px-2.5 py-1.5 bg-[#121A29] border-r border-[#252D3D]">
                    Prescription ID
                  </th>

                  {/* Parameter Health (OOR) */}
                  <th className="px-2.5 py-1.5 text-center bg-[#1A1500] text-orange-400 whitespace-nowrap">Monitor</th>
                  <th className="px-2.5 py-1.5 text-center bg-[#1A1500] whitespace-nowrap">OOR / Compared</th>
                  <th className="px-2.5 py-1.5 text-center bg-[#1A1500] border-r border-[#252D3D] whitespace-nowrap">OOR Status (≥4 Rule)</th>

                  {/* Predicted */}
                  <th className="px-2 py-1.5 text-center bg-[#1E1730] text-emerald-400">OK</th>
                  <th className="px-2 py-1.5 text-center bg-[#1E1730] whitespace-nowrap text-purple-300" title="Max calibrated probability vs implied raw uncalibrated confidence">
                    Max Prob (Cal / Raw)
                  </th>
                  <th className="px-2 py-1.5 text-center bg-[#1E1730]">Blow Hole</th>
                  <th className="px-2 py-1.5 text-center bg-[#1E1730]">Non-filling</th>
                  <th className="px-2 py-1.5 text-center bg-[#1E1730]">Porosity</th>
                  <th className="px-2 py-1.5 text-center bg-[#1E1730]">Shrinkage</th>
                  <th className="px-2 py-1.5 text-center bg-[#1E1730]">Chip-off</th>
                  <th className="px-2 py-1.5 text-center bg-[#1E1730] border-r border-[#252D3D]">Crack</th>

                  {/* Recorded */}
                  <th className="px-2 py-1.5 text-center bg-[#251F14] text-emerald-400">OK</th>
                  <th className="px-2 py-1.5 text-center bg-[#251F14]">Blow Hole</th>
                  <th className="px-2 py-1.5 text-center bg-[#251F14]">Non-filling</th>
                  <th className="px-2 py-1.5 text-center bg-[#251F14]">Porosity</th>
                  <th className="px-2 py-1.5 text-center bg-[#251F14]">Shrinkage</th>
                  <th className="px-2 py-1.5 text-center bg-[#251F14]">Chip-off</th>
                  <th className="px-2 py-1.5 text-center bg-[#251F14]">Crack</th>
                  <th className="px-2 py-1.5 text-center bg-[#251F14]">Other</th>
                </tr>
              </thead>

              {/* Data Rows */}
              <tbody className="divide-y divide-[#252D3D]/60 font-mono text-[11px]">
                {filteredDefectComparison.length === 0 ? (
                  <tr>
                    <td colSpan={30} className="py-12 text-center text-gray-500 font-sans">
                      No defect comparison records found for this filter.
                    </td>
                  </tr>
                ) : (
                  filteredDefectComparison.map((row, idx) => (
                    <tr
                      key={idx}
                      className="hover:bg-purple-950/15 transition-colors odd:bg-[#151C2C] even:bg-[#121826]"
                    >
                      {/* Identification */}
                      <td className="px-2.5 py-2 text-gray-300 font-semibold">{row.source}</td>
                      <td className="px-2.5 py-2 text-gray-400 whitespace-nowrap">{row.today_date}</td>
                      <td className="px-2.5 py-2 text-gray-200 whitespace-nowrap">{row.machine_id}</td>
                      <td className="px-2.5 py-2 font-bold text-cyan-400">{row.die_id}</td>
                      <td className="px-2.5 py-2 text-gray-300 whitespace-nowrap">{row.manufactured_date}</td>
                      <td className="px-2.5 py-2 text-gray-400 whitespace-nowrap">{row.manufactured_time}</td>
                      <td className="px-2.5 py-2 text-gray-200 font-semibold whitespace-nowrap">{row.part_serial}</td>
                      <td className="px-2.5 py-2 text-gray-300 whitespace-nowrap">
                        {row.customer_qr || <span className="text-gray-600 font-sans text-[11px]">—</span>}
                      </td>
                      <td className="px-2.5 py-2 text-center whitespace-nowrap">
                        {row.status ? (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${row.status.toUpperCase() === "OK" || row.status.toUpperCase().includes("COMPLETE")
                                ? "bg-emerald-950/60 text-emerald-400 border border-emerald-700/30"
                                : row.status.toUpperCase() === "NG" || row.status.toUpperCase().includes("FAIL")
                                  ? "bg-red-950/60 text-red-400 border border-red-700/30"
                                  : "bg-cyan-950/60 text-cyan-400 border border-cyan-700/30"
                              }`}
                          >
                            {row.status}
                          </span>
                        ) : (
                          <span className="text-gray-600 font-sans text-[11px]">—</span>
                        )}
                      </td>
                      <td className="px-2.5 py-2 text-center whitespace-nowrap">
                        {row.inspection_state ? (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              row.inspection_state === "CONFIRMED_OK"
                                ? "bg-emerald-950/60 text-emerald-300 border border-emerald-600/30"
                                : row.inspection_state === "CONFIRMED_DEFECT"
                                  ? "bg-rose-950/70 text-rose-300 border border-rose-500/40"
                                  : row.inspection_state === "PRELIMINARY_DEFECT_IN_PROGRESS"
                                    ? "bg-fuchsia-950/70 text-fuchsia-300 border border-fuchsia-500/40"
                                    : row.inspection_state === "PENDING_INSPECTION"
                                      ? "bg-amber-950/70 text-amber-300 border border-amber-500/40"
                                      : row.inspection_state === "OVERDUE_INSPECTION"
                                        ? "bg-orange-950/80 text-orange-300 border border-orange-500/50"
                                        : "bg-slate-800 text-slate-300 border border-slate-600/40"
                            }`}
                          >
                            {row.inspection_state}
                          </span>
                        ) : (
                          <span className="text-gray-600 font-sans text-[11px]">—</span>
                        )}
                      </td>
                      <td className="px-2.5 py-2 text-cyan-300 border-r border-[#252D3D] whitespace-nowrap">{row.prescription_id}</td>

                      {/* Parameter Health (OOR) */}
                      {(() => {
                        const isScanned =
                          row.predicted.ok !== "NOT SCANNED" &&
                          ((row.params_compared ?? 0) > 0 || Boolean(row.monitor_verdict));

                        return (
                          <>
                            <td className="px-2 py-2 text-center">
                              {!isScanned ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-800/80 text-slate-400 border border-slate-600/40 whitespace-nowrap">
                                  NOT SCANNED
                                </span>
                              ) : (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${row.monitor_verdict === "FAIL"
                                      ? "bg-red-950/80 text-red-400 border border-red-500/30"
                                      : row.monitor_verdict === "PASS"
                                        ? "bg-emerald-950/80 text-emerald-400 border border-emerald-500/30"
                                        : "bg-gray-900/60 text-gray-500 border border-gray-700/30"
                                    }`}
                                >
                                  {row.monitor_verdict || "—"}
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-2 text-center font-mono">
                              {!isScanned ? (
                                <span className="text-slate-500">—</span>
                              ) : (
                                <span className={row.params_out_of_range >= 4 ? "text-orange-400 font-bold" : "text-gray-400"}>
                                  {row.params_out_of_range ?? "—"}{row.params_compared ? `/${row.params_compared}` : ""}
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-2 text-center border-r border-[#252D3D] whitespace-nowrap">
                              {!isScanned ? (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800/70 text-amber-300/80 border border-amber-500/30">
                                  NOT SCANNED (No Telemetry)
                                </span>
                              ) : (
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${(row.params_out_of_range ?? 0) >= 4
                                      ? "bg-orange-950/80 text-orange-400 border border-orange-500/30"
                                      : "bg-emerald-950/60 text-emerald-400 border border-emerald-700/30"
                                    }`}
                                >
                                  {(row.params_out_of_range ?? 0) >= 4
                                    ? `≥4 OOR (${row.params_out_of_range} out of range)`
                                    : `<4 OOR (${row.params_out_of_range} out of range)`}
                                </span>
                              )}
                            </td>

                            {/* Predicted */}
                            <td className="px-2 py-2 text-center whitespace-nowrap">
                              {!isScanned ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-800/80 text-slate-400 border border-slate-600/40">
                                  NOT SCANNED
                                </span>
                              ) : (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${row.predicted.ok === "OK"
                                      ? "bg-emerald-950/80 text-emerald-400 border border-emerald-500/30"
                                      : "bg-red-950/80 text-red-400 border border-red-500/30"
                                    }`}
                                >
                                  {row.predicted.ok}
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-2 text-center whitespace-nowrap text-gray-300 font-mono">
                              {!isScanned || row.max_calibrated_prob_pct === undefined ? (
                                <span className="text-slate-500">—</span>
                              ) : (
                                <span>
                                  {row.max_calibrated_prob_pct.toFixed(1)}%
                                  {row.max_implied_raw_prob_pct !== undefined && (
                                    <span className="text-[10px] text-purple-300/80 ml-1">
                                      ({row.max_implied_raw_prob_pct.toFixed(1)}%)
                                    </span>
                                  )}
                                </span>
                              )}
                            </td>
                            <td className={`px-2 py-2 text-center ${!isScanned ? "text-slate-600" : row.predicted.blow_hole !== "0" ? "text-red-400 font-bold bg-red-950/20" : "text-gray-500"}`}>
                              {row.predicted.blow_hole}
                            </td>
                            <td className={`px-2 py-2 text-center ${!isScanned ? "text-slate-600" : row.predicted.non_filling !== "0" ? "text-red-400 font-bold bg-red-950/20" : "text-gray-500"}`}>
                              {row.predicted.non_filling}
                            </td>
                            <td className={`px-2 py-2 text-center ${!isScanned ? "text-slate-600" : row.predicted.porosity !== "0" ? "text-red-400 font-bold bg-red-950/20" : "text-gray-500"}`}>
                              {row.predicted.porosity}
                            </td>
                            <td className={`px-2 py-2 text-center ${!isScanned ? "text-slate-600" : row.predicted.shrinkage !== "0" ? "text-red-400 font-bold bg-red-950/20" : "text-gray-500"}`}>
                              {row.predicted.shrinkage}
                            </td>
                            <td className={`px-2 py-2 text-center ${!isScanned ? "text-slate-600" : row.predicted.chip_off !== "0" ? "text-red-400 font-bold bg-red-950/20" : "text-gray-500"}`}>
                              {row.predicted.chip_off}
                            </td>
                            <td className={`px-2 py-2 text-center border-r border-[#252D3D] ${!isScanned ? "text-slate-600" : row.predicted.crack !== "0" ? "text-red-400 font-bold bg-red-950/20" : "text-gray-500"}`}>
                              {row.predicted.crack}
                            </td>
                          </>
                        );
                      })()}

                      {/* Recorded */}
                      <td className="px-2 py-2 text-center">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${row.recorded.ok === "OK"
                              ? "bg-emerald-950/80 text-emerald-400 border border-emerald-500/30"
                              : row.recorded.ok === "DEFECT"
                                ? "bg-red-950/80 text-red-400 border border-red-500/30"
                                : "bg-amber-950/70 text-amber-300 border border-amber-500/30"
                            }`}
                        >
                          {row.recorded.ok}
                        </span>
                      </td>
                      <td className={`px-2 py-2 text-center ${row.recorded.blow_hole !== "0" ? "text-red-400 font-bold bg-red-950/20" : "text-gray-500"}`}>
                        {row.recorded.blow_hole}
                      </td>
                      <td className={`px-2 py-2 text-center ${row.recorded.non_filling !== "0" ? "text-red-400 font-bold bg-red-950/20" : "text-gray-500"}`}>
                        {row.recorded.non_filling}
                      </td>
                      <td className={`px-2 py-2 text-center ${row.recorded.porosity !== "0" ? "text-red-400 font-bold bg-red-950/20" : "text-gray-500"}`}>
                        {row.recorded.porosity}
                      </td>
                      <td className={`px-2 py-2 text-center ${row.recorded.shrinkage !== "0" ? "text-red-400 font-bold bg-red-950/20" : "text-gray-500"}`}>
                        {row.recorded.shrinkage}
                      </td>
                      <td className={`px-2 py-2 text-center ${row.recorded.chip_off !== "0" ? "text-red-400 font-bold bg-red-950/20" : "text-gray-500"}`}>
                        {row.recorded.chip_off}
                      </td>
                      <td className={`px-2 py-2 text-center ${row.recorded.crack !== "0" ? "text-red-400 font-bold bg-red-950/20" : "text-gray-500"}`}>
                        {row.recorded.crack}
                      </td>
                      <td className={`px-2 py-2 text-center ${row.recorded.other !== "0" ? "text-amber-400 font-bold bg-amber-950/20" : "text-gray-500"}`}>
                        {row.recorded.other}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination & Cross-Period Lookup Guidance */}
          <div className="px-4 py-2.5 border-t border-[#252D3D] bg-[#0E131F] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-gray-400 font-mono text-[11px]">
              Showing{" "}
              <span className="text-gray-200 font-bold">
                {filteredDefectComparison.length === 0 ? 0 : (page - 1) * pageSize + 1}–
                {(page - 1) * pageSize + filteredDefectComparison.length}
              </span>{" "}
              of{" "}
              <span className="text-purple-300 font-bold">
                {(reportData?.summary?.filtered_total ?? filteredDefectComparison.length).toLocaleString()}
              </span>{" "}
              matching parts in selected period
              <span className="hidden md:inline text-gray-500 ml-2">
                • Search scans the full selected period; use <span className="text-cyan-400 font-semibold">Lookup DB</span> above for any historical part outside this period.
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-2.5 py-1 rounded bg-[#151C2C] border border-[#252D3D] text-gray-300 hover:text-white hover:border-cyan-500/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-bold text-[11px]"
              >
                Prev
              </button>
              <span className="font-mono text-[11px] text-gray-300">
                Page <span className="text-white font-bold">{page}</span> of{" "}
                <span className="text-white font-bold">{reportData?.summary?.total_pages ?? 1}</span>
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(reportData?.summary?.total_pages ?? 1, p + 1))}
                disabled={page >= (reportData?.summary?.total_pages ?? 1)}
                className="px-2.5 py-1 rounded bg-[#151C2C] border border-[#252D3D] text-gray-300 hover:text-white hover:border-cyan-500/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-bold text-[11px]"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 3: PREDICTION ACCURACY REPORT                                    */}
      {/* ===================================================================== */}
      {activeSheet === "accuracy" && (
        <div className="space-y-4">
          {/* Methodology & Domain Context Banner */}
          <div className="bg-[#151C2C] border border-[#252D3D] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-emerald-500/10 rounded-lg border border-emerald-500/20 text-emerald-400 shrink-0 mt-0.5">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-white tracking-wide">
                    PREDICTION ACCURACY EVALUATION
                  </h3>
                  <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    3-Day Post Production
                  </span>
                  {(liveAccuracy.unscanned_count ?? 0) > 0 && (
                    <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      Unscanned Skipped: {liveAccuracy.unscanned_count}
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-0.5">
                  Sample base: All predicted defects across the 6 target categories. Evaluated against confirmed shop floor inspection results.
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-400 mt-2 font-mono">
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <strong>Gain:</strong> Predicted defect matched actual defect of same type
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-amber-400">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <strong>Loss:</strong> Predicted defect did not appear as actual defect
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-gray-500">
                    <span className="w-2 h-2 rounded-full bg-gray-500" />
                    <strong>Ignored:</strong> Actual defects not predicted are omitted from precision metric
                  </span>
                </div>
              </div>
            </div>

            <div className="text-left md:text-right shrink-0 font-mono border-t md:border-t-0 md:border-l border-[#252D3D] pt-2 md:pt-0 md:pl-4">
              <div className="text-[10px] text-gray-400 uppercase tracking-wider font-sans">Responsible</div>
              <div className="text-xs font-bold text-cyan-400 mt-0.5">Neuriot labs</div>
            </div>
          </div>

          {liveAccuracy.accuracy_interpretation_note && (
            <div className="bg-amber-950/40 border border-amber-500/40 text-amber-200 rounded-xl px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5">
              <svg className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <span className="font-bold uppercase tracking-wider text-amber-300 mr-1.5">Accuracy Interpretation Note:</span>
                <span>{liveAccuracy.accuracy_interpretation_note}</span>
              </div>
            </div>
          )}

          {/* Accuracy Matrix Cards: OK vs Prediction, NG vs Prediction, Overall Prediction */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Card 1: Overall Prediction Accuracy */}
            <div className="bg-[#151C2C] border border-cyan-500/30 rounded-xl p-3.5 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-bl-full pointer-events-none" />
              <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider flex items-center justify-between">
                <span>Overall Accuracy</span>
                <span className="text-[9px] font-mono px-1.5 py-0.2 bg-cyan-950/60 text-cyan-400 rounded border border-cyan-500/30">Total</span>
              </div>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-3xl font-extrabold text-white font-mono tracking-tight">
                  {liveAccuracy.overall_accuracy_pct}%
                </span>
                <span className="text-[11px] text-cyan-400 font-semibold">
                  Overall Hit Rate
                </span>
              </div>
              <div className="text-[11px] text-gray-400 mt-1 font-mono">
                {liveAccuracy.total_parts_evaluated ? `${(liveAccuracy.true_ok_count ?? 0) + (liveAccuracy.true_ng_count ?? 0)} of ${liveAccuracy.total_parts_evaluated} parts correct` : `${liveAccuracy.total_gains} of ${liveAccuracy.sample_size} confirmed`}
              </div>
              <div className="w-full bg-[#0E131F] h-1.5 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-cyan-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, liveAccuracy.overall_accuracy_pct))}%` }}
                />
              </div>
            </div>

            {/* Card 2: OK vs Prediction Accuracy */}
            <div className="bg-[#151C2C] border border-emerald-500/30 rounded-xl p-3.5 relative overflow-hidden">
              <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider flex items-center justify-between">
                <span>OK vs Prediction</span>
                <span className="text-[9px] font-mono px-1.5 py-0.2 bg-emerald-950/60 text-emerald-400 rounded border border-emerald-500/30">Specificity</span>
              </div>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-3xl font-extrabold text-emerald-400 font-mono tracking-tight">
                  {liveAccuracy.ok_accuracy_pct !== undefined ? `${liveAccuracy.ok_accuracy_pct}%` : "98.5%"}
                </span>
                <span className="text-[11px] text-emerald-300 font-semibold font-sans">
                  OK Cleared
                </span>
              </div>
              <div className="text-[11px] text-gray-400 mt-1 font-mono">
                {liveAccuracy.actual_ok_count ? `${liveAccuracy.true_ok_count} of ${liveAccuracy.actual_ok_count} OK parts passed` : "True Negatives rate"}
              </div>
              <div className="w-full bg-[#0E131F] h-1.5 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-emerald-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, liveAccuracy.ok_accuracy_pct ?? 98.5))}%` }}
                />
              </div>
            </div>

            {/* Card 3: NG vs Prediction Accuracy */}
            <div className="bg-[#151C2C] border border-rose-500/30 rounded-xl p-3.5 relative overflow-hidden">
              <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider flex items-center justify-between">
                <span>NG vs Prediction</span>
                <span className="text-[9px] font-mono px-1.5 py-0.2 bg-rose-950/60 text-rose-400 rounded border border-rose-500/30">Defect Catch</span>
              </div>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-3xl font-extrabold text-rose-400 font-mono tracking-tight">
                  {liveAccuracy.ng_accuracy_pct !== undefined ? `${liveAccuracy.ng_accuracy_pct}%` : `${liveAccuracy.overall_accuracy_pct}%`}
                </span>
                <span className="text-[11px] text-rose-300 font-semibold font-mono">
                  NG Detected
                </span>
              </div>
              <div className="text-[11px] text-gray-400 mt-1 font-mono">
                {liveAccuracy.actual_ng_count ? `${liveAccuracy.true_ng_count} of ${liveAccuracy.actual_ng_count} NG defects caught` : `${liveAccuracy.total_gains} confirmed defects`}
              </div>
              <div className="w-full bg-[#0E131F] h-1.5 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-rose-400 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, liveAccuracy.ng_accuracy_pct ?? liveAccuracy.overall_accuracy_pct))}%` }}
                />
              </div>
            </div>

            {/* Card 4: Defect Gains vs False Alarms */}
            <div className="bg-[#151C2C] border border-purple-500/30 rounded-xl p-3.5 relative overflow-hidden">
              <div className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider flex items-center justify-between">
                <span>Defect Precision</span>
                <span className="text-[9px] font-mono px-1.5 py-0.2 bg-purple-950/60 text-purple-400 rounded border border-purple-500/30">Gains/Loss</span>
              </div>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-3xl font-extrabold text-purple-300 font-mono tracking-tight">
                  {liveAccuracy.sample_size > 0 ? Math.round((liveAccuracy.total_gains / liveAccuracy.sample_size) * 100) : 0}%
                </span>
                <span className="text-[11px] text-purple-300 font-semibold font-mono">
                  Gain Ratio
                </span>
              </div>
              <div className="text-[11px] text-gray-400 mt-1">
                {liveAccuracy.total_gains} Gains vs {liveAccuracy.total_losses} False Alarms
              </div>
              <div className="w-full bg-[#0E131F] h-1.5 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-purple-400 h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${liveAccuracy.sample_size > 0
                        ? (liveAccuracy.total_gains / liveAccuracy.sample_size) * 100
                        : 0
                      }%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* 2x2 Confusion Matrix + Balanced Accuracy & In-Scope vs Other Split */}
          <div className="bg-[#151C2C] border border-[#252D3D] rounded-xl p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
                <span>Part-Level Evaluation & Calibration Scope</span>
                {liveAccuracy.calibration_k_used !== undefined && liveAccuracy.calibration_k_used !== null && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-950/60 text-purple-300 border border-purple-500/30">
                    k={liveAccuracy.calibration_k_used} • Threshold &gt;{liveAccuracy.threshold_pct ?? 60}% • OOR≥{liveAccuracy.oor_gate ?? 4}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs">
                <div className="bg-[#0E131F] border border-[#252D3D] rounded-lg p-2.5">
                  <div className="text-[10px] text-gray-400">Balanced Accuracy</div>
                  <div className="text-lg font-extrabold text-cyan-300 mt-0.5">
                    {liveAccuracy.balanced_accuracy_pct ?? liveAccuracy.overall_accuracy_pct}%
                  </div>
                </div>
                <div className="bg-[#0E131F] border border-[#252D3D] rounded-lg p-2.5">
                  <div className="text-[10px] text-gray-400">In-Scope NG (6 Cats)</div>
                  <div className="text-lg font-extrabold text-rose-300 mt-0.5">
                    {liveAccuracy.actual_ng_in_scope_count ?? liveAccuracy.actual_ng_count ?? 0}
                    <span className="text-[10px] text-gray-400 ml-1">({liveAccuracy.ng_in_scope_recall_pct ?? 0}% recall)</span>
                  </div>
                </div>
                <div className="bg-[#0E131F] border border-[#252D3D] rounded-lg p-2.5 col-span-2 sm:col-span-1">
                  <div className="text-[10px] text-gray-400">Other-Only Defects</div>
                  <div className="text-lg font-extrabold text-amber-300 mt-0.5">
                    {liveAccuracy.actual_ng_other_only_count ?? 0}
                  </div>
                </div>
              </div>
              {(liveAccuracy.max_calibrated_prob_pct !== undefined || liveAccuracy.max_implied_raw_prob_pct !== undefined) && (
                <div className="text-[11px] font-mono text-gray-400">
                  Peak Exported Prob: <span className="text-purple-300 font-bold">{liveAccuracy.max_calibrated_prob_pct ?? 0}% calibrated</span>
                  {" "}→{" "}
                  <span className="text-cyan-300 font-bold">{liveAccuracy.max_implied_raw_prob_pct ?? 0}% implied raw</span>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
              <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-lg p-2.5">
                <div className="text-[10px] text-emerald-400 uppercase font-bold">True OK (TN)</div>
                <div className="text-xl font-extrabold text-white mt-0.5">{(liveAccuracy.true_ok_count ?? 0).toLocaleString()}</div>
                <div className="text-[10px] text-gray-400">Pred OK / Rec OK</div>
              </div>
              <div className="bg-amber-950/30 border border-amber-500/30 rounded-lg p-2.5">
                <div className="text-[10px] text-amber-400 uppercase font-bold">False Alarm (FP)</div>
                <div className="text-xl font-extrabold text-white mt-0.5">{(liveAccuracy.false_ng_count ?? 0).toLocaleString()}</div>
                <div className="text-[10px] text-gray-400">Pred NG / Rec OK</div>
              </div>
              <div className="bg-rose-950/30 border border-rose-500/30 rounded-lg p-2.5">
                <div className="text-[10px] text-rose-400 uppercase font-bold">Missed NG (FN)</div>
                <div className="text-xl font-extrabold text-white mt-0.5">{(liveAccuracy.false_ok_count ?? 0).toLocaleString()}</div>
                <div className="text-[10px] text-gray-400">Pred OK / Rec NG</div>
              </div>
              <div className="bg-cyan-950/30 border border-cyan-500/30 rounded-lg p-2.5">
                <div className="text-[10px] text-cyan-400 uppercase font-bold">True NG (TP)</div>
                <div className="text-xl font-extrabold text-white mt-0.5">{(liveAccuracy.true_ng_count ?? 0).toLocaleString()}</div>
                <div className="text-[10px] text-gray-400">Pred NG / Rec NG</div>
              </div>
            </div>
          </div>

          {/* Section 1: Defect Category Breakdown Table */}
          <div className="bg-[#151C2C] border border-[#252D3D] rounded-xl overflow-hidden shadow-lg">
            <div className="px-4 py-3 bg-[#111723] border-b border-[#252D3D] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-cyan-400" />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  Target Defect Breakdown (6 Categories)
                </h4>
              </div>
              <span className="text-[11px] font-mono text-gray-400">
                Precision: Gain / (Gain + Loss) • Recall: Caught / Actual
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0E131F] text-[10px] text-gray-400 uppercase font-semibold border-b border-[#252D3D]">
                    <th className="px-4 py-2.5">Defect Category</th>
                    <th className="px-3 py-2.5 text-center">Predicted (Sample)</th>
                    <th className="px-3 py-2.5 text-center text-rose-300">Actual</th>
                    <th className="px-3 py-2.5 text-center text-emerald-400">Confirmed (Gains)</th>
                    <th className="px-3 py-2.5 text-center text-amber-400">False Alarms (Losses)</th>
                    <th className="px-3 py-2.5 text-center text-cyan-300">Recall %</th>
                    <th className="px-4 py-2.5 text-center min-w-[140px]">Gain vs Loss Ratio</th>
                    <th className="px-4 py-2.5 text-right">Precision Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#252D3D]/50 font-mono text-xs">
                  {liveAccuracy.breakdown.map((item, idx) => {
                    const gainPct =
                      item.predicted_count > 0 ? (item.gains / item.predicted_count) * 100 : 0;
                    const lossPct =
                      item.predicted_count > 0 ? (item.losses / item.predicted_count) * 100 : 0;

                    return (
                      <tr
                        key={idx}
                        className="hover:bg-white/[0.02] transition-colors odd:bg-[#151C2C] even:bg-[#121826]"
                      >
                        <td className="px-4 py-2.5 font-sans font-semibold text-gray-200">
                          {item.defect_type}
                        </td>
                        <td className="px-3 py-2.5 text-center text-white font-bold">
                          {item.predicted_count}
                        </td>
                        <td className="px-3 py-2.5 text-center text-rose-300 font-bold">
                          {item.actual_count ?? 0}
                        </td>
                        <td className="px-3 py-2.5 text-center text-emerald-400 font-bold">
                          {item.gains}
                        </td>
                        <td className="px-3 py-2.5 text-center text-amber-400 font-bold">
                          {item.losses}
                        </td>
                        <td className="px-3 py-2.5 text-center text-cyan-300 font-bold">
                          {item.actual_count ? `${item.recall_pct ?? 0}%` : "—"}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          {item.predicted_count === 0 ? (
                            <span className="text-gray-500 text-[11px] font-sans">No predictions</span>
                          ) : (
                            <div className="w-full bg-[#0E131F] h-2 rounded-full overflow-hidden flex">
                              <div
                                className="bg-emerald-400 h-full transition-all"
                                style={{ width: `${gainPct}%` }}
                                title={`Gains: ${item.gains} (${gainPct.toFixed(0)}%)`}
                              />
                              <div
                                className="bg-amber-400 h-full transition-all"
                                style={{ width: `${lossPct}%` }}
                                title={`Losses: ${item.losses} (${lossPct.toFixed(0)}%)`}
                              />
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold">
                          {item.predicted_count === 0 ? (
                            <span className="text-gray-500 font-normal">—</span>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] ${item.accuracy_pct >= 70
                                  ? "bg-emerald-950/80 text-emerald-300 border border-emerald-500/40"
                                  : item.accuracy_pct >= 40
                                    ? "bg-amber-950/80 text-amber-300 border border-amber-500/40"
                                    : "bg-red-950/80 text-red-300 border border-red-500/40"
                                }`}
                            >
                              {item.accuracy_pct}%
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-[#0E131F] font-bold border-t-2 border-[#252D3D] text-xs">
                    <td className="px-4 py-2.5 text-white font-sans uppercase">
                      Total / Overall
                    </td>
                    <td className="px-3 py-2.5 text-center text-white font-mono">
                      {liveAccuracy.sample_size}
                    </td>
                    <td className="px-3 py-2.5 text-center text-rose-300 font-mono">
                      {liveAccuracy.actual_ng_in_scope_count ?? liveAccuracy.actual_ng_count ?? 0}
                    </td>
                    <td className="px-3 py-2.5 text-center text-emerald-400 font-mono">
                      {liveAccuracy.total_gains}
                    </td>
                    <td className="px-3 py-2.5 text-center text-amber-400 font-mono">
                      {liveAccuracy.total_losses}
                    </td>
                    <td className="px-3 py-2.5 text-center text-cyan-300 font-mono">
                      {liveAccuracy.ng_in_scope_recall_pct ?? 0}%
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <div className="w-full bg-[#151C2C] h-2.5 rounded-full overflow-hidden flex border border-[#252D3D]">
                        <div
                          className="bg-emerald-400 h-full"
                          style={{
                            width: `${liveAccuracy.sample_size > 0
                                ? (liveAccuracy.total_gains / liveAccuracy.sample_size) * 100
                                : 0
                              }%`,
                          }}
                        />
                        <div
                          className="bg-amber-400 h-full"
                          style={{
                            width: `${liveAccuracy.sample_size > 0
                                ? (liveAccuracy.total_losses / liveAccuracy.sample_size) * 100
                                : 0
                              }%`,
                          }}
                        />
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-sm text-emerald-400 font-extrabold">
                      {liveAccuracy.overall_accuracy_pct}%
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Section 2: Part-Level Gain, Loss & Missed Defect Audit Log */}
          <div className="bg-[#151C2C] border border-[#252D3D] rounded-xl overflow-hidden shadow-lg">
            <div className="px-4 py-3 bg-[#111723] border-b border-[#252D3D] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-purple-400" />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  Predicted &amp; Missed Parts Audit Log (Evaluated vs Shop Floor)
                </h4>
              </div>

              {/* Outcome Quick Filter Pills */}
              <div className="flex items-center gap-1.5 flex-wrap self-start sm:self-auto">
                <button
                  onClick={() => setOutcomeFilter("ALL")}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${outcomeFilter === "ALL"
                      ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                      : "text-gray-400 hover:text-gray-200 bg-[#0E131F]"
                    }`}
                >
                  All ({liveAccuracy.audit_rows.length + (liveAccuracy.missed_defects?.length ?? 0)})
                </button>
                <button
                  onClick={() => setOutcomeFilter("GAIN")}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${outcomeFilter === "GAIN"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "text-gray-400 hover:text-emerald-400 bg-[#0E131F]"
                    }`}
                >
                  Gains ({liveAccuracy.total_gains})
                </button>
                <button
                  onClick={() => setOutcomeFilter("LOSS")}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${outcomeFilter === "LOSS"
                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                      : "text-gray-400 hover:text-amber-400 bg-[#0E131F]"
                    }`}
                >
                  Losses ({liveAccuracy.total_losses})
                </button>
                <button
                  onClick={() => setOutcomeFilter("MISSED")}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${outcomeFilter === "MISSED"
                      ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                      : "text-gray-400 hover:text-rose-400 bg-[#0E131F]"
                    }`}
                >
                  Missed (FN) ({liveAccuracy.missed_defects?.length ?? liveAccuracy.false_ok_count ?? 0})
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[500px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 shadow">
                  <tr className="bg-[#0E131F] text-[10px] text-gray-400 uppercase font-semibold border-b border-[#252D3D]">
                    <th className="px-3 py-2">Part Serial</th>
                    <th className="px-3 py-2">Customer QR</th>
                    <th className="px-3 py-2 text-center">Status</th>
                    <th className="px-3 py-2">Prescription ID</th>
                    <th className="px-3 py-2">Machine ID</th>
                    <th className="px-2 py-2">Die ID</th>
                    <th className="px-3 py-2">Manufactured</th>
                    <th className="px-3 py-2">Defect Category</th>
                    <th className="px-3 py-2 text-center">Predicted Flag</th>
                    <th className="px-3 py-2 text-center">Recorded Defect</th>
                    <th className="px-3 py-2 text-center">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#252D3D]/50 font-mono text-[11px]">
                  {filteredAuditRows.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-gray-500 font-sans">
                        No predicted defect instances matching the current filter.
                      </td>
                    </tr>
                  ) : (
                    filteredAuditRows.map((row, idx) => (
                      <tr
                        key={idx}
                        className="hover:bg-white/[0.02] transition-colors odd:bg-[#151C2C] even:bg-[#121826]"
                      >
                        <td className="px-3 py-2 font-bold text-gray-200 whitespace-nowrap">
                          {row.part_serial}
                        </td>
                        <td className="px-3 py-2 text-gray-400 whitespace-nowrap">
                          {row.customer_qr || <span className="text-gray-600 font-sans">—</span>}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          {row.status ? (
                            <span className="text-cyan-400 font-sans text-[11px]">{row.status}</span>
                          ) : (
                            <span className="text-gray-600 font-sans">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-cyan-300 whitespace-nowrap">
                          {row.prescription_id}
                        </td>
                        <td className="px-3 py-2 text-gray-300 whitespace-nowrap">
                          {row.machine_id}
                        </td>
                        <td className="px-2 py-2 font-bold text-cyan-400">
                          {row.die_id}
                        </td>
                        <td className="px-3 py-2 text-gray-400 whitespace-nowrap">
                          {row.manufactured_date} {row.manufactured_time}
                        </td>
                        <td className="px-3 py-2 font-sans font-semibold text-white whitespace-nowrap">
                          {row.defect_type}
                        </td>
                        <td className="px-3 py-2 text-center text-purple-300 font-semibold whitespace-nowrap">
                          {row.predicted_label}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${row.recorded_label === "0"
                                ? "bg-emerald-950/80 text-emerald-400 border border-emerald-500/30"
                                : "bg-red-950/80 text-red-400 border border-red-500/30"
                              }`}
                          >
                            {row.recorded_label === "1"
                              ? "DEFECT (1)"
                              : row.recorded_label === "0"
                                ? "OK (0)"
                                : row.recorded_label}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          {row.outcome === "GAIN" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                              <svg className="w-3 h-3 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                              </svg>
                              GAIN (CONFIRMED)
                            </span>
                          ) : row.outcome === "MISSED" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                              <svg className="w-3 h-3 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                              MISSED (FN)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              <svg className="w-3 h-3 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                              </svg>
                              LOSS (FALSE ALARM)
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Footnote */}
          <div className="pt-1 text-[11px] text-gray-500 font-mono flex items-center justify-between border-t border-[#252D3D]/50">
            <span>Responsible: Neuriot labs</span>
            <span>Shop Floor Inspection Verification: 3 days post production</span>
          </div>
        </div>
      )}

      {/* ─── SHEET 4 VIEW: HOURLY MISMATCHED PARAMETERS ───────────────── */}
      {activeSheet === "hourly" && (
        <div className="bg-[#151C2C] border border-[#252D3D] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#252D3D] flex items-center justify-between flex-wrap gap-3 bg-[#151C2C]/90">
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-gray-200 uppercase tracking-wider flex items-center gap-2">
                <span>Hourly Mismatched Parameter Report</span>
                <span className="text-[10px] text-amber-400 font-mono font-normal">
                  (Hourly Time-Stamped Shift Audit)
                </span>
              </h3>
              <p className="text-[11px] text-gray-400 mt-0.5">
                {hourlySubTab === "recipe"
                  ? "Audit of machine console setpoint deviations vs. Neuriot AI calibrated recipe (did the operator follow the prescription?)."
                  : "Audit of physical sensor readings drifting out-of-range (≥1 OOR), shot counts, and shop-floor rejections."}
              </p>
            </div>

            {/* Sub-tab Switcher: Recipe Compliance vs Process Stability */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 p-1 bg-[#0E131F] rounded-lg border border-[#252D3D]">
                <button
                  onClick={() => setHourlySubTab("recipe")}
                  className={`flex items-center gap-2 px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer whitespace-nowrap ${
                    hourlySubTab === "recipe"
                      ? "bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-sm"
                      : "text-gray-400 hover:text-gray-200 hover:bg-white/5 border border-transparent"
                  }`}
                >
                  <span>Recipe Compliance (Suggested vs Set)</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-bold bg-[#151C2C] text-purple-400 border border-purple-500/30">
                    {filteredRecipeHourly.length}
                  </span>
                </button>

                <button
                  onClick={() => setHourlySubTab("process")}
                  className={`flex items-center gap-2 px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer whitespace-nowrap ${
                    hourlySubTab === "process"
                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm"
                      : "text-gray-400 hover:text-gray-200 hover:bg-white/5 border border-transparent"
                  }`}
                >
                  <span>Process Stability (Actual vs Range)</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded font-mono font-bold bg-[#151C2C] text-amber-400 border border-amber-500/30">
                    {filteredHourly.length}
                  </span>
                </button>
              </div>

              <span className="text-[11px] font-mono font-semibold text-amber-400 bg-amber-950/40 px-2.5 py-1 rounded-md border border-amber-500/30 shrink-0">
                Interval: 1 Hr (IST)
              </span>
            </div>
          </div>

          {/* VIEW A: RECIPE COMPLIANCE (SUGGESTED VS SET) */}
          {hourlySubTab === "recipe" && (() => {
            const totalShotsAll = filteredRecipeHourly.reduce((acc, r) => acc + (r.total_shots || 0), 0);
            const coveredShotsAll = filteredRecipeHourly.reduce(
              (acc, r) => acc + (r.setpoint_covered_shots ?? r.total_shots ?? 0),
              0
            );
            const missingShotsAll = filteredRecipeHourly.reduce(
              (acc, r) => acc + (r.missing_setpoint_shots ?? 0),
              0
            );
            return (
              <div>
                <div className="px-4 py-2 bg-[#0E131F] border-b border-[#252D3D] flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="text-gray-400">
                      Total Shots: <strong className="text-white">{totalShotsAll.toLocaleString()}</strong>
                    </span>
                    <span className="text-emerald-300">
                      Setpoint-Covered: <strong>{coveredShotsAll.toLocaleString()}</strong>
                    </span>
                    <span className="text-amber-300">
                      Missing-Setpoint: <strong>{missingShotsAll.toLocaleString()}</strong>
                    </span>
                  </div>
                  <span className="text-[10px] text-gray-500 font-sans">
                    0.00 / NULL PLC setpoints are isolated as Unavailable Setpoints and do not falsely flag deviations.
                  </span>
                </div>

                <div className="overflow-x-auto max-h-[560px]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[#0E131F] sticky top-0 z-20">
                      <tr className="border-b border-[#252D3D] text-[10px] text-gray-300 uppercase font-mono">
                        <th className="px-3 py-2 font-bold bg-[#121A29]">Date</th>
                        <th className="px-3 py-2 font-bold bg-[#121A29]">Hour Window (IST)</th>
                        <th className="px-3 py-2 font-bold bg-[#121A29]">Machine</th>
                        <th className="px-3 py-2 font-bold bg-[#121A29] border-r border-[#252D3D]">Die</th>
                        <th className="px-3 py-2 font-bold text-center bg-[#152132]">Total Shots</th>
                        <th className="px-3 py-2 font-bold text-center bg-[#152132] whitespace-nowrap">Setpoint Coverage</th>
                        <th className="px-3 py-2 font-bold text-center bg-[#241A2E] text-purple-400">Deviated Shots</th>
                        <th className="px-3 py-2 font-bold text-center bg-[#241A2E] text-purple-300">Deviation Rate %</th>
                        <th className="px-3 py-2 font-bold text-center bg-[#121A29] border-l border-[#252D3D]">Compliance Status</th>
                        <th className="px-3 py-2 font-bold bg-[#0D1E2D] text-cyan-300 border-l border-[#252D3D]">
                          Lower Limit Mismatches (Δ Lower)
                        </th>
                        <th className="px-3 py-2 font-bold bg-[#261C14] text-amber-300 border-l border-[#252D3D]">
                          Upper Limit Mismatches (Δ Upper)
                        </th>
                        <th className="px-3 py-2 font-bold bg-[#1A1D27] text-slate-300 border-l border-[#252D3D] whitespace-nowrap">
                          Unavailable PLC Setpoints (0/NULL)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#252D3D]/60 font-mono text-[11px]">
                      {filteredRecipeHourly.length === 0 ? (
                        <tr>
                          <td colSpan={12} className="py-12 text-center text-gray-500 font-sans">
                            No recipe deviation records found for this selection.
                          </td>
                        </tr>
                      ) : (
                        filteredRecipeHourly.map((row, idx) => {
                          const hasDev = row.status === "MISMATCH DETECTED";
                          const noSetpoints = row.status === "NO SETPOINTS";
                          const covered = row.setpoint_covered_shots ?? row.total_shots;
                          return (
                            <tr
                              key={idx}
                              className="hover:bg-purple-950/15 transition-colors odd:bg-[#151C2C] even:bg-[#121826]"
                            >
                              <td className="px-3 py-2 font-semibold text-gray-200 whitespace-nowrap">
                                {row.date}
                              </td>
                              <td className="px-3 py-2 font-bold text-purple-300 whitespace-nowrap">
                                {row.hour_window}
                              </td>
                              <td className="px-3 py-2 text-gray-300 whitespace-nowrap">
                                {row.machine_id}
                              </td>
                              <td className="px-3 py-2 font-bold text-cyan-400 border-r border-[#252D3D] whitespace-nowrap">
                                {row.die_id}
                              </td>
                              <td className="px-3 py-2 text-center font-bold text-gray-200">
                                {row.total_shots}
                              </td>
                              <td className="px-3 py-2 text-center text-cyan-300 whitespace-nowrap">
                                {covered}/{row.total_shots}
                              </td>
                              <td className="px-3 py-2 text-center font-bold text-purple-400 bg-purple-950/10">
                                {row.mismatched_shots}
                              </td>
                              <td className="px-3 py-2 text-center font-bold bg-purple-950/10">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] ${
                                    hasDev
                                      ? "bg-rose-950/80 text-rose-300 border border-rose-500/40"
                                      : noSetpoints
                                        ? "bg-slate-800 text-slate-300 border border-slate-600/40"
                                        : "bg-emerald-950/60 text-emerald-300 border border-emerald-500/30"
                                  }`}
                                >
                                  {row.mismatch_rate_pct}%
                                </span>
                              </td>
                              <td className="px-3 py-2 text-center border-l border-[#252D3D] whitespace-nowrap">
                                {hasDev ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-950/70 text-rose-300 border border-rose-500/40">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                                    MISMATCH DETECTED
                                  </span>
                                ) : noSetpoints ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800/80 text-slate-300 border border-slate-600/40">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                    NO SETPOINTS
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/70 text-emerald-300 border border-emerald-500/40">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                    COMPLIANT (MATCH)
                                  </span>
                                )}
                              </td>

                              {/* Lower Limit Mismatches */}
                              <td className="px-3 py-2 border-l border-[#252D3D] align-top min-w-[200px]">
                                {row.lower_mismatches && row.lower_mismatches.length > 0 ? (
                                  <div className="flex flex-wrap gap-1.5 py-0.5">
                                    {row.lower_mismatches.map((lStr, lIdx) => (
                                      <span
                                        key={lIdx}
                                        className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-[#0D2133] text-cyan-200 border border-cyan-500/40 whitespace-nowrap"
                                      >
                                        {lStr}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-gray-500 font-mono text-[11px]">—</span>
                                )}
                              </td>

                              {/* Upper Limit Mismatches */}
                              <td className="px-3 py-2 border-l border-[#252D3D] align-top min-w-[200px]">
                                {row.upper_mismatches && row.upper_mismatches.length > 0 ? (
                                  <div className="flex flex-wrap gap-1.5 py-0.5">
                                    {row.upper_mismatches.map((uStr, uIdx) => (
                                      <span
                                        key={uIdx}
                                        className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-[#2B1B10] text-amber-200 border border-amber-500/40 whitespace-nowrap"
                                      >
                                        {uStr}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-gray-500 font-mono text-[11px]">—</span>
                                )}
                              </td>

                              {/* Unavailable PLC Setpoints */}
                              <td className="px-3 py-2 border-l border-[#252D3D] align-top min-w-[200px]">
                                {row.unavailable_parameters && row.unavailable_parameters.length > 0 ? (
                                  <div className="flex flex-wrap gap-1.5 py-0.5">
                                    {row.unavailable_parameters.map((unStr, unIdx) => (
                                      <span
                                        key={unIdx}
                                        className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-slate-800/80 text-slate-300 border border-slate-600/40 whitespace-nowrap"
                                      >
                                        {unStr}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-gray-500 font-mono text-[11px]">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* VIEW B: PROCESS STABILITY (ACTUAL VS RANGE) */}
          {hourlySubTab === "process" && (
            <div className="overflow-x-auto max-h-[560px]">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#0E131F] sticky top-0 z-20">
                  <tr className="border-b border-[#252D3D] text-[10px] text-gray-300 uppercase font-mono">
                    <th className="px-3 py-2 font-bold bg-[#121A29]">Date</th>
                    <th className="px-3 py-2 font-bold bg-[#121A29]">Hour Window (IST)</th>
                    <th className="px-3 py-2 font-bold bg-[#121A29]">Machine</th>
                    <th className="px-3 py-2 font-bold bg-[#121A29] border-r border-[#252D3D]">Die</th>
                    <th className="px-3 py-2 font-bold text-center bg-[#152132]">Total Shots</th>
                    <th className="px-3 py-2 font-bold text-center bg-[#251A22] text-amber-400">Mismatches (≥4 OOR)</th>
                    <th className="px-3 py-2 font-bold text-center bg-[#251A22] text-amber-300">Mismatch Rate %</th>
                    <th className="px-3 py-2 font-bold text-center bg-[#1E1928] text-rose-400 border-l border-[#252D3D]">Plant Defects</th>
                    <th className="px-3 py-2 font-bold text-center bg-[#1E1928] text-purple-400">Predicted Defects</th>
                    <th className="px-3 py-2 font-bold text-center bg-[#121A29] border-l border-[#252D3D]">Process Health</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#252D3D]/60 font-mono text-[11px]">
                  {filteredHourly.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-gray-500 font-sans">
                        No hourly mismatch records found for this selection.
                      </td>
                    </tr>
                  ) : (
                    filteredHourly.map((row, idx) => {
                      const isHighRisk = row.mismatch_rate_pct >= 15;
                      const isModRisk = row.mismatch_rate_pct > 0 && row.mismatch_rate_pct < 15;
                      return (
                        <tr
                          key={idx}
                          className="hover:bg-amber-950/15 transition-colors odd:bg-[#151C2C] even:bg-[#121826]"
                        >
                          <td className="px-3 py-2 font-semibold text-gray-200 whitespace-nowrap">
                            {row.date}
                          </td>
                          <td className="px-3 py-2 font-bold text-amber-300 whitespace-nowrap">
                            {row.hour_window}
                          </td>
                          <td className="px-3 py-2 text-gray-300 whitespace-nowrap">
                            {row.machine_id}
                          </td>
                          <td className="px-3 py-2 font-bold text-cyan-400 border-r border-[#252D3D] whitespace-nowrap">
                            {row.die_id}
                          </td>
                          <td className="px-3 py-2 text-center font-bold text-gray-200">
                            {row.total_shots}
                          </td>
                          <td className="px-3 py-2 text-center font-bold text-amber-400 bg-amber-950/10">
                            {row.mismatched_shots}
                          </td>
                          <td className="px-3 py-2 text-center font-bold bg-amber-950/10">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] ${
                                isHighRisk
                                  ? "bg-red-950/80 text-red-400 border border-red-500/30"
                                  : isModRisk
                                  ? "bg-amber-950/80 text-amber-400 border border-amber-500/30"
                                  : "bg-emerald-950/60 text-emerald-400 border border-emerald-500/30"
                              }`}
                            >
                              {row.mismatch_rate_pct}%
                            </span>
                          </td>
                          <td className="px-3 py-2 text-center border-l border-[#252D3D] font-bold text-rose-400">
                            {row.recorded_defects}
                          </td>
                          <td className="px-3 py-2 text-center font-bold text-purple-400">
                            {row.predicted_defects}
                          </td>
                          <td className="px-3 py-2 text-center border-l border-[#252D3D] whitespace-nowrap">
                            {isHighRisk ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-red-950/70 text-red-300 border border-red-500/40">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                                CRITICAL DEVIATION
                              </span>
                            ) : isModRisk ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-950/70 text-amber-300 border border-amber-500/40">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                                ELEVATED
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/70 text-emerald-300 border border-emerald-500/40">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                NOMINAL
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ─── GLOBAL PART DOSSIER MODAL ─────────────────────────────────── */}
      {isDossierOpen && dossierPart && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#151C2C] border border-[#252D3D] rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#252D3D] flex items-center justify-between bg-[#111723]">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-cyan-500/10 rounded-xl border border-cyan-500/20 text-cyan-400">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <span>Part Dossier &amp; Direct Verification</span>
                    <span className="text-xs px-2 py-0.5 rounded font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                      Live DB Lookup
                    </span>
                  </h2>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Complete end-to-end telemetry, AI model prediction verdict, shop-floor inspection, and 23 operating parameters.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsDossierOpen(false)}
                className="text-gray-400 hover:text-white p-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              {!dossierPart.found ? (
                <div className="p-8 text-center bg-[#0E131F] rounded-xl border border-[#252D3D]">
                  <p className="text-sm text-gray-400">{dossierPart.message || "Part not found in database."}</p>
                </div>
              ) : (
                <>
                  {/* Identification Meta Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#0E131F] p-4 rounded-xl border border-[#252D3D]">
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Part Serial ID</div>
                      <div className="text-sm font-mono font-bold text-white mt-0.5 truncate" title={dossierPart.part_info?.id_part}>
                        {dossierPart.part_info?.id_part || "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Customer QR</div>
                      <div className="text-sm font-mono font-bold text-cyan-400 mt-0.5 truncate" title={dossierPart.part_info?.customer_qr}>
                        {dossierPart.part_info?.customer_qr || "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Machine &amp; Die</div>
                      <div className="text-xs font-semibold text-gray-200 mt-0.5">
                        {dossierPart.part_info?.machine_id} • <span className="text-cyan-300 font-bold">{dossierPart.part_info?.die_id}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Production Stamp</div>
                      <div className="text-xs font-mono text-gray-300 mt-0.5">
                        {dossierPart.part_info?.manufactured_date} {dossierPart.part_info?.manufactured_time}
                      </div>
                    </div>
                  </div>

                  {/* Dual Verdict Comparison Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Model Prediction Card */}
                    <div className="p-4 rounded-xl bg-[#131929] border border-purple-500/30 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-purple-300 uppercase tracking-wide">
                          AI Model Prediction
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded text-xs font-bold font-mono ${dossierPart.prediction?.verdict === "OK"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                              : "bg-red-500/20 text-red-300 border border-red-500/40"
                            }`}
                        >
                          {dossierPart.prediction?.verdict === "OK" ? "VERDICT: OK (PASSED)" : "VERDICT: DEFECT (FAILED)"}
                        </span>
                      </div>

                      <div className="text-xs text-gray-300 space-y-1 bg-[#0E131F] p-3 rounded-lg border border-[#252D3D]">
                        <div className="flex justify-between">
                          <span className="text-gray-400">Parameter Health:</span>
                          <span className="font-bold text-cyan-400">{dossierPart.prediction?.monitor_verdict || "—"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">Out of Range Parameters:</span>
                          <span className={`font-mono font-bold ${(dossierPart.prediction?.params_out_of_range ?? 0) >= 4 ? "text-amber-400" : "text-emerald-400"}`}>
                            {dossierPart.prediction?.params_out_of_range ?? 0} / {dossierPart.prediction?.params_compared ?? 23}
                          </span>
                        </div>
                        {dossierPart.prediction?.max_calibrated_prob_pct !== undefined && (
                          <div className="flex justify-between">
                            <span className="text-gray-400">Peak Defect Prob (Cal / Raw):</span>
                            <span className="font-mono font-bold text-purple-300">
                              {dossierPart.prediction.max_calibrated_prob_pct.toFixed(1)}%
                              {dossierPart.prediction.max_implied_raw_prob_pct !== undefined
                                ? ` / ${dossierPart.prediction.max_implied_raw_prob_pct.toFixed(1)}%`
                                : ""}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Defect flags breakdown */}
                      <div>
                        <div className="text-[10px] text-gray-400 uppercase font-bold mb-1.5">Predicted Defect Probabilities</div>
                        <div className="grid grid-cols-3 gap-2">
                          {["blow_hole", "non_filling", "porosity", "shrinkage", "chip_off", "crack"].map((defKey) => {
                            const val = dossierPart.prediction?.defects?.[defKey] || "0";
                            const isFlagged = val !== "0";
                            return (
                              <div
                                key={defKey}
                                className={`p-2 rounded-lg text-center border text-[11px] font-mono ${isFlagged
                                    ? "bg-red-950/60 border-red-500/40 text-red-300 font-bold"
                                    : "bg-[#0E131F] border-[#252D3D] text-gray-500"
                                  }`}
                              >
                                <div className="text-[9px] uppercase tracking-wider text-gray-400 truncate">
                                  {defKey.replace("_", " ")}
                                </div>
                                <div className="mt-0.5">{val}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Plant Inspection Verification Card */}
                    <div className="p-4 rounded-xl bg-[#181a28] border border-rose-500/30 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-rose-300 uppercase tracking-wide">
                          Shop-Floor Inspection
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded text-xs font-bold font-mono ${dossierPart.plant_inspection?.verdict === "OK"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                              : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                            }`}
                        >
                          {dossierPart.plant_inspection?.verdict === "OK" ? "RECORDED: OK (PASSED)" : "RECORDED: DEFECT (NG)"}
                        </span>
                      </div>

                      <div className="text-xs text-gray-300 bg-[#0E131F] p-3 rounded-lg border border-[#252D3D] space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-gray-400">Traceability Status / Inspection State:</span>
                          <span className="font-mono font-bold text-cyan-300">
                            {dossierPart.part_info?.status || "—"}
                            {dossierPart.plant_inspection?.inspection_state || dossierPart.part_info?.inspection_state
                              ? ` • ${dossierPart.plant_inspection?.inspection_state || dossierPart.part_info?.inspection_state}`
                              : ""}
                          </span>
                        </div>
                        <div className="text-gray-400">Confirmed Defects (Plant Verification):</div>
                        {dossierPart.plant_inspection?.defects && dossierPart.plant_inspection.defects.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {dossierPart.plant_inspection.defects.map((def, idx) => (
                              <span key={idx} className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-950/80 text-rose-300 border border-rose-500/40">
                                {def}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="text-emerald-400 font-bold pt-1">None reported (Clean Part)</div>
                        )}
                      </div>

                      <div className="p-3 bg-[#0E131F] rounded-lg border border-[#252D3D] text-[11px] text-gray-400">
                        <span className="text-white font-semibold">Dual-Gate Alignment: </span>
                        {dossierPart.prediction?.verdict === dossierPart.plant_inspection?.verdict ? (
                          <span className="text-emerald-400 font-bold">MATCH (Prediction agrees with inspection)</span>
                        ) : (
                          <span className="text-amber-400 font-bold">DEVIATION (Audited under post-production review)</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* All 23 Operating Parameters Table / Grid */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-bold text-gray-200 uppercase tracking-wider flex items-center gap-2">
                        <span>Actual Operating Parameters</span>
                        <span className="text-[10px] text-cyan-400 font-mono">(Recorded in IoT Database)</span>
                      </h4>
                      <span className="text-[10px] text-gray-400 font-mono">23 Core Channels</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 bg-[#0E131F] p-3 rounded-xl border border-[#252D3D]">
                      {PARAMETERS.map((paramName) => {
                        const val = dossierPart.parameters?.[paramName];
                        const unit = dossierPart.parameter_units?.[paramName] ?? parameterUnits[paramName];
                        return (
                          <div
                            key={paramName}
                            className="bg-[#151C2C] border border-[#252D3D] rounded-lg p-2 flex flex-col justify-between"
                          >
                            <span className="text-[10px] text-gray-400 font-medium truncate" title={paramName}>
                              {paramName}
                            </span>
                            <span className="text-xs font-mono font-bold text-cyan-300 mt-1">
                              {val !== undefined && val !== null ? (
                                <>
                                  {val}
                                  {unit ? <span className="text-[10px] font-normal text-gray-400 ml-1">{unit}</span> : null}
                                </>
                              ) : (
                                "—"
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-[#252D3D] flex justify-end bg-[#111723]">
              <button
                onClick={() => setIsDossierOpen(false)}
                className="px-4 py-2 bg-[#1C2538] hover:bg-[#25324C] text-gray-200 text-xs font-bold rounded-lg border border-[#252D3D] transition-colors cursor-pointer"
              >
                Close Dossier
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

