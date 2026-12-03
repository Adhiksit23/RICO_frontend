import axiosInstance from "@/lib/axios";
import type {
  ReportPreviewResponse,
  PartDossierResult,
  HourlyMismatchRecord,
  HourlyRecipeMismatchRecord,
  ReportMonthOption,
} from "@/types";

export interface ReportQueryParams {
  client?: string;
  machine?: string;
  die?: string;
  period?: string;
  start_date?: string;
  end_date?: string;
  limit?: number;
  search?: string;
  recorded_status?: string;
  predicted_status?: string;
  defect_category?: string;
  page?: number;
  page_size?: number;
  include_full_history?: boolean;
  format?: "xlsx" | "csv";
}

export const ReportService = {
  /**
   * Fetch distinct YYYY-MM production months available for month-by-month reports
   */
  getAvailableMonths: (): Promise<{ months: ReportMonthOption[] }> =>
    axiosInstance
      .get<{ months: ReportMonthOption[] }>("/api/reports/months")
      .then((r) => r.data),

  /**
   * Fetch tabular report preview data for the 4 sheets:
   * 1. Prescription history
   * 2. Predicted vs Actual (Defects)
   * 3. Prediction Accuracy
   * 4. Hourly Parameter Mismatches
   */
  getPreview: (params?: ReportQueryParams): Promise<ReportPreviewResponse> =>
    axiosInstance
      .get<ReportPreviewResponse>("/api/reports/preview", { params, timeout: 60000 })
      .then((r) => r.data),

  /**
   * Global lookup of a specific part across the entire database
   */
  lookupPart: (query: string): Promise<PartDossierResult> =>
    axiosInstance
      .get<PartDossierResult>("/api/reports/part-lookup", { params: { query } })
      .then((r) => r.data),

  /**
   * Fetch time-stamped hourly aggregated report of parameter mismatches
   */
  getHourlyMismatches: (params?: ReportQueryParams): Promise<HourlyMismatchRecord[]> =>
    axiosInstance
      .get<HourlyMismatchRecord[]>("/api/reports/mismatched-parameters/hourly", { params })
      .then((r) => r.data),

  /**
   * Fetch time-stamped hourly report of operator machine setpoint deviations vs AI suggested prescriptions
   */
  getHourlyRecipeMismatches: (params?: ReportQueryParams): Promise<HourlyRecipeMismatchRecord[]> =>
    axiosInstance
      .get<HourlyRecipeMismatchRecord[]>("/api/reports/mismatched-parameters/recipe-hourly", { params })
      .then((r) => r.data),

  /**
   * Download the multi-sheet Excel report (.xlsx) or complete part-wise CSV (.csv)
   */
  downloadExcel: async (params?: ReportQueryParams, filename?: string): Promise<void> => {
    const isCsv = params?.format === "csv";
    try {
      const response = await axiosInstance.get("/api/reports/export", {
        params,
        responseType: "blob",
        timeout: 300000,
      });

      const mimeType = isCsv
        ? "text/csv;charset=utf-8;"
        : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
      const ext = isCsv ? "csv" : "xlsx";
      const blob = new Blob([response.data], { type: mimeType });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download =
        filename || `RICO_Quality_Report_${params?.die || "All"}_${params?.period || new Date().toISOString().slice(0, 10)}.${ext}`;
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(downloadUrl);
      document.body.removeChild(link);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: Blob } };
      if (axiosErr?.response?.data instanceof Blob) {
        try {
          const text = await axiosErr.response.data.text();
          const parsed = JSON.parse(text) as { detail?: string };
          if (parsed?.detail) {
            throw new Error(parsed.detail);
          }
        } catch (parseErr) {
          if (parseErr instanceof Error && parseErr.message !== "Unexpected end of JSON input") {
            throw parseErr;
          }
        }
      }
      throw err;
    }
  },
};

