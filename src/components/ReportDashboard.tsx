"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Download,
  Eye,
  FileSpreadsheet,
  Filter,
  KeyRound,
  LayoutGrid,
  List,
  Loader2,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  X,
  XCircle,
} from "lucide-react";
import type {
  AnswerOption,
  DepartmentReportSummary,
  ReportPayload,
  SubmissionAnswerResult,
  SubmissionSummary,
  UnsubmittedOperator,
} from "@/types/quiz";

type ReportTab = "submissions" | "departments" | "unsubmitted";
type SortField = "submitted_at" | "nik" | "operator_name" | "departemen" | "score_percent";
type SortDir = "asc" | "desc";
type ScorePreset = "all" | "high" | "medium" | "low" | "custom";

interface DetailModalData {
  submission: SubmissionSummary;
  details: SubmissionAnswerResult[];
}

const PAGE_SIZE = 50;

function getOptionText(
  item: {
    option_a: string;
    option_b: string;
    option_c: string;
    option_d: string;
  },
  opt: AnswerOption
) {
  if (opt === "A") return item.option_a;
  if (opt === "B") return item.option_b;
  if (opt === "C") return item.option_c;
  return item.option_d;
}

function groupByFocusSection<T extends { focus_section?: string }>(
  items: T[]
): Array<{ section: string; items: T[] }> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const section = (item.focus_section ?? "Umum").trim() || "Umum";
    const list = map.get(section);
    if (list) {
      list.push(item);
    } else {
      map.set(section, [item]);
    }
  }
  return Array.from(map.entries()).map(([section, groupItems]) => ({
    section,
    items: groupItems,
  }));
}

function compareNatural(a: string, b: string): number {
  return a.localeCompare(b, "id", { numeric: true, sensitivity: "base" });
}

export default function ReportDashboard() {
  // Auth states
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Data states
  const [reportData, setReportData] = useState<ReportPayload | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // View & Filter states
  const [activeTab, setActiveTab] = useState<ReportTab>("submissions");
  const [selectedDept, setSelectedDept] = useState<string>("");
  const [nikFilter, setNikFilter] = useState<string>("");
  const [namaFilter, setNamaFilter] = useState<string>("");
  const [minScore, setMinScore] = useState<string>("");
  const [maxScore, setMaxScore] = useState<string>("");
  const [scorePreset, setScorePreset] = useState<ScorePreset>("all");
  const [latestOnly, setLatestOnly] = useState<boolean>(false);

  // Sorting & Pagination for submissions
  const [sortField, setSortField] = useState<SortField>("submitted_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [subPage, setSubPage] = useState<number>(1);

  // Unsubmitted view controls
  const [unsubViewMode, setUnsubViewMode] = useState<"grouped" | "table">(
    "grouped"
  );
  const [expandedDepts, setExpandedDepts] = useState<Record<string, boolean>>(
    {}
  );
  const [unsubPage, setUnsubPage] = useState<number>(1);

  // Detail modal
  const [detailModal, setDetailModal] = useState<DetailModalData | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const fetchReportData = useCallback(async () => {
    setIsLoadingData(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/admin/report");
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data.error || "Gagal memuat data laporan.");
        return;
      }
      setReportData(data as ReportPayload);
    } catch {
      setLoadError("Gagal terhubung ke server untuk memuat data laporan.");
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    async function checkSession() {
      try {
        const res = await fetch("/api/admin/auth");
        const data = await res.json();
        setAuthenticated(Boolean(data.authenticated));
      } finally {
        setAuthChecked(true);
      }
    }
    checkSession();
  }, []);

  useEffect(() => {
    if (authenticated) {
      fetchReportData();
    }
  }, [authenticated, fetchReportData]);

  // Reset pagination when filters change
  useEffect(() => {
    setSubPage(1);
    setUnsubPage(1);
  }, [selectedDept, nikFilter, namaFilter, minScore, maxScore, latestOnly]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Password admin salah.");
        return;
      }
      setPassword("");
      setAuthenticated(true);
    } catch {
      setLoginError("Gagal terhubung ke server.");
    } finally {
      setIsLoggingIn(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
  }

  async function openSubmissionDetail(submissionId: string) {
    setIsLoadingDetail(true);
    try {
      const res = await fetch(
        `/api/admin/results?id=${encodeURIComponent(submissionId)}`
      );
      const data = await res.json();
      if (res.ok) {
        setDetailModal({
          submission: data.submission,
          details: data.details ?? [],
        });
      }
    } finally {
      setIsLoadingDetail(false);
    }
  }

  function applyScorePreset(preset: ScorePreset) {
    setScorePreset(preset);
    if (preset === "all") {
      setMinScore("");
      setMaxScore("");
    } else if (preset === "high") {
      setMinScore("80");
      setMaxScore("100");
    } else if (preset === "medium") {
      setMinScore("60");
      setMaxScore("79.99");
    } else if (preset === "low") {
      setMinScore("0");
      setMaxScore("59.99");
    }
  }

  function handleResetFilters() {
    setSelectedDept("");
    setNikFilter("");
    setNamaFilter("");
    setMinScore("");
    setMaxScore("");
    setScorePreset("all");
    setLatestOnly(false);
  }

  const hasActiveFilters = Boolean(
    selectedDept ||
      nikFilter.trim() ||
      namaFilter.trim() ||
      minScore.trim() ||
      maxScore.trim() ||
      latestOnly
  );

  // Map count per department for dropdown label
  const deptCountMap = useMemo(() => {
    const map = new Map<string, DepartmentReportSummary>();
    for (const d of reportData?.department_summary ?? []) {
      map.set(d.departemen, d);
    }
    return map;
  }, [reportData]);

  // Filtered & sorted submissions
  const filteredSubmissions = useMemo(() => {
    if (!reportData) return [];

    let list = reportData.submissions;
    if (latestOnly) {
      const seen = new Set<string>();
      list = list.filter((s) => {
        if (seen.has(s.nik)) return false;
        seen.add(s.nik);
        return true;
      });
    }

    const qNik = nikFilter.trim().toLowerCase();
    const qNama = namaFilter.trim().toLowerCase();
    const parsedMin = minScore.trim() !== "" ? Number(minScore) : null;
    const parsedMax = maxScore.trim() !== "" ? Number(maxScore) : null;

    const filtered = list.filter((s) => {
      if (selectedDept && s.departemen !== selectedDept) return false;
      if (qNik && !s.nik.toLowerCase().includes(qNik)) return false;
      if (qNama && !s.operator_name.toLowerCase().includes(qNama)) return false;
      if (
        parsedMin !== null &&
        !Number.isNaN(parsedMin) &&
        Number(s.score_percent) < parsedMin
      ) {
        return false;
      }
      if (
        parsedMax !== null &&
        !Number.isNaN(parsedMax) &&
        Number(s.score_percent) > parsedMax
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "submitted_at":
          cmp =
            new Date(a.submitted_at).getTime() -
            new Date(b.submitted_at).getTime();
          break;
        case "nik":
          cmp = compareNatural(a.nik, b.nik);
          break;
        case "operator_name":
          cmp = compareNatural(a.operator_name, b.operator_name);
          break;
        case "departemen":
          cmp = compareNatural(a.departemen, b.departemen);
          break;
        case "score_percent":
          cmp = Number(a.score_percent) - Number(b.score_percent);
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return sorted;
  }, [
    reportData,
    latestOnly,
    selectedDept,
    nikFilter,
    namaFilter,
    minScore,
    maxScore,
    sortField,
    sortDir,
  ]);

  // Filtered department summary
  const filteredDeptSummary = useMemo(() => {
    if (!reportData) return [];
    if (!selectedDept) return reportData.department_summary;
    return reportData.department_summary.filter(
      (d) => d.departemen === selectedDept
    );
  }, [reportData, selectedDept]);

  // Filtered unsubmitted operators (respects departemen, nik, nama filters)
  const filteredUnsubmitted = useMemo(() => {
    if (!reportData) return [];
    const qNik = nikFilter.trim().toLowerCase();
    const qNama = namaFilter.trim().toLowerCase();

    return reportData.unsubmitted_operators.filter((op) => {
      if (selectedDept && op.departemen !== selectedDept) return false;
      if (qNik && !op.nik.toLowerCase().includes(qNik)) return false;
      if (qNama && !op.nama.toLowerCase().includes(qNama)) return false;
      return true;
    });
  }, [reportData, selectedDept, nikFilter, namaFilter]);

  // Group unsubmitted operators by department
  const groupedUnsubmitted = useMemo(() => {
    const map = new Map<string, UnsubmittedOperator[]>();
    for (const op of filteredUnsubmitted) {
      const list = map.get(op.departemen);
      if (list) {
        list.push(op);
      } else {
        map.set(op.departemen, [op]);
      }
    }
    return Array.from(map.entries()).map(([departemen, operators]) => {
      const deptStat = deptCountMap.get(departemen);
      return {
        departemen,
        operators,
        totalOperator: deptStat?.total_operator ?? operators.length,
        sudahIsi: deptStat?.sudah_isi ?? 0,
      };
    });
  }, [filteredUnsubmitted, deptCountMap]);

  // KPI totals reflecting selected department (or all)
  const kpiStats = useMemo(() => {
    const totalOp = filteredDeptSummary.reduce(
      (sum, d) => sum + d.total_operator,
      0
    );
    const sudahIsi = filteredDeptSummary.reduce(
      (sum, d) => sum + d.sudah_isi,
      0
    );
    const belumIsi = totalOp - sudahIsi;
    const pctIsi =
      totalOp > 0 ? Number(((sudahIsi / totalOp) * 100).toFixed(1)) : 0;

    const avgFilteredScore =
      filteredSubmissions.length > 0
        ? Number(
            (
              filteredSubmissions.reduce(
                (sum, s) => sum + Number(s.score_percent),
                0
              ) / filteredSubmissions.length
            ).toFixed(1)
          )
        : 0;

    return {
      totalOp,
      sudahIsi,
      belumIsi,
      pctIsi,
      avgFilteredScore,
    };
  }, [filteredDeptSummary, filteredSubmissions]);

  // Pagination slices
  const subTotalPages = Math.max(
    1,
    Math.ceil(filteredSubmissions.length / PAGE_SIZE)
  );
  const pagedSubmissions = useMemo(() => {
    const start = (subPage - 1) * PAGE_SIZE;
    return filteredSubmissions.slice(start, start + PAGE_SIZE);
  }, [filteredSubmissions, subPage]);

  const unsubTotalPages = Math.max(
    1,
    Math.ceil(filteredUnsubmitted.length / PAGE_SIZE)
  );
  const pagedUnsubmitted = useMemo(() => {
    const start = (unsubPage - 1) * PAGE_SIZE;
    return filteredUnsubmitted.slice(start, start + PAGE_SIZE);
  }, [filteredUnsubmitted, unsubPage]);

  const groupedDetailModal = useMemo(() => {
    if (!detailModal) return [];
    return groupByFocusSection(detailModal.details);
  }, [detailModal]);

  // Build export URL preserving all active dynamic filters
  function buildExportUrl(scope: "all" | "submissions" | "unsubmitted") {
    const params = new URLSearchParams();
    params.set("export", "xlsx");
    params.set("scope", scope);
    if (selectedDept) params.set("departemen", selectedDept);
    if (nikFilter.trim()) params.set("nik", nikFilter.trim());
    if (namaFilter.trim()) params.set("nama", namaFilter.trim());
    if (minScore.trim()) params.set("minScore", minScore.trim());
    if (maxScore.trim()) params.set("maxScore", maxScore.trim());
    if (latestOnly) params.set("latestOnly", "true");
    return `/api/admin/report?${params.toString()}`;
  }

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "submitted_at" || field === "score_percent" ? "desc" : "asc");
    }
  }

  function renderSortIcon(field: SortField) {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-blue-600" />
    );
  }

  function isDeptExpanded(dept: string): boolean {
    if (dept in expandedDepts) return expandedDepts[dept];
    // Auto-expand jika hanya 1-3 departemen yang tampil
    return groupedUnsubmitted.length <= 3;
  }

  function toggleDeptExpand(dept: string) {
    setExpandedDepts((prev) => ({
      ...prev,
      [dept]: !isDeptExpanded(dept),
    }));
  }

  function setAllDeptExpanded(expanded: boolean) {
    const next: Record<string, boolean> = {};
    for (const g of groupedUnsubmitted) {
      next[g.departemen] = expanded;
    }
    setExpandedDepts(next);
  }

  // Loading auth state
  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  // Login gate (sama dengan Admin session cookie)
  if (!authenticated) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center mb-5">
            <BarChart3 className="w-6 h-6" />
          </div>

          <h1 className="text-xl font-bold text-slate-900">
            Login Halaman Report
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Masukkan password Admin untuk melihat laporan, filter data, export
            Excel, dan daftar operator yang belum mengisi kuisioner.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="report-password"
                className="block text-sm font-semibold text-slate-700 mb-1.5"
              >
                Password Admin
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="report-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password admin"
                  autoFocus
                  className="w-full pl-10 pr-4 py-3 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none"
                />
              </div>
            </div>

            {loginError && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isLoggingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memeriksa...</span>
                </>
              ) : (
                <span>Masuk ke Halaman Report</span>
              )}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-blue-600 font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Halaman Operator</span>
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-slate-600 hover:text-blue-600 font-medium"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Panel Admin</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight truncate">
                Report Kuisioner Operator
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block truncate">
                Filter Dinamis, Export Excel & Monitoring Belum Isi per Departemen
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchReportData}
              disabled={isLoadingData}
              title="Muat ulang data terbaru"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoadingData ? "animate-spin" : ""}`}
              />
              <span className="hidden md:inline">Refresh</span>
            </button>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-blue-600 px-2.5 sm:px-3 py-1.5 rounded-lg hover:bg-blue-50 transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span className="hidden sm:inline">Admin</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-blue-600 px-2.5 sm:px-3 py-1.5 rounded-lg hover:bg-blue-50 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Operator</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-rose-600 hover:bg-rose-50 px-2.5 sm:px-3 py-1.5 rounded-lg border border-rose-200 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {loadError && (
          <div className="flex items-start gap-2.5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{loadError}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Total Operator
              </p>
              <Users className="w-4 h-4 text-slate-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1.5">
              {kpiStats.totalOp.toLocaleString("id-ID")}
            </p>
            <p className="text-xs text-slate-500 mt-1 truncate">
              {selectedDept || `Semua (${reportData?.departments.length ?? 0} departemen)`}
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">
                Sudah Mengisi
              </p>
              <UserCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="flex items-baseline gap-2 mt-1.5">
              <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600">
                {kpiStats.sudahIsi.toLocaleString("id-ID")}
              </p>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                {kpiStats.pctIsi}%
              </span>
            </div>
            <div className="mt-2 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, kpiStats.pctIsi)}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab("unsubmitted")}
            className="text-left bg-white rounded-2xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50/30 p-4 sm:p-5 shadow-sm transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-rose-700 uppercase tracking-wide">
                Belum Mengisi
              </p>
              <UserX className="w-4 h-4 text-rose-600" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-rose-600 mt-1.5">
              {kpiStats.belumIsi.toLocaleString("id-ID")}
            </p>
            <p className="text-xs text-rose-600 font-medium mt-1">
              Klik untuk lihat daftar belum isi →
            </p>
          </button>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide">
                Rata-rata Skor
              </p>
              <ClipboardCheck className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-blue-600 mt-1.5">
              {kpiStats.avgFilteredScore}%
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Dari {filteredSubmissions.length.toLocaleString("id-ID")} data hasil terfilter
            </p>
          </div>
        </div>

        {/* Dynamic Filter Card */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Filter Dinamis & Export Excel
              </h2>
              {hasActiveFilters && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800">
                  Filter Aktif
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Filter</span>
                </button>
              )}
              <a
                href={buildExportUrl("all")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export Excel Lengkap (3 Sheet)</span>
              </a>
            </div>
          </div>

          {/* 4 Filter Inputs: Departemen, NIK, Nama, Skor */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Departemen */}
            <div>
              <label
                htmlFor="filter-dept"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Departemen
              </label>
              <select
                id="filter-dept"
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
              >
                <option value="">
                  Semua Departemen ({reportData?.departments.length ?? 0})
                </option>
                {(reportData?.departments ?? []).map((dept) => {
                  const stat = deptCountMap.get(dept);
                  const suffix = stat
                    ? ` (${stat.sudah_isi}/${stat.total_operator} isi)`
                    : "";
                  return (
                    <option key={dept} value={dept}>
                      {dept}
                      {suffix}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* NIK */}
            <div>
              <label
                htmlFor="filter-nik"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                NIK
              </label>
              <input
                id="filter-nik"
                type="text"
                value={nikFilter}
                onChange={(e) => setNikFilter(e.target.value)}
                placeholder="Cari NIK, mis. 004492..."
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
              />
            </div>

            {/* Nama */}
            <div>
              <label
                htmlFor="filter-nama"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Nama Operator
              </label>
              <input
                id="filter-nama"
                type="text"
                value={namaFilter}
                onChange={(e) => setNamaFilter(e.target.value)}
                placeholder="Cari nama operator..."
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
              />
            </div>

            {/* Skor Range */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Rentang Skor (%)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={minScore}
                  onChange={(e) => {
                    setMinScore(e.target.value);
                    setScorePreset("custom");
                  }}
                  placeholder="Min 0"
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                />
                <span className="text-slate-400 text-xs font-bold">–</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={maxScore}
                  onChange={(e) => {
                    setMaxScore(e.target.value);
                    setScorePreset("custom");
                  }}
                  placeholder="Max 100"
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Preset Skor & Toggle Latest Only */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500 mr-1">
                Preset Skor:
              </span>
              {(
                [
                  { id: "all", label: "Semua" },
                  { id: "high", label: "≥ 80% (Tinggi)" },
                  { id: "medium", label: "60 – 79% (Sedang)" },
                  { id: "low", label: "< 60% (Perlu Perhatian)" },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyScorePreset(preset.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    scorePreset === preset.id
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={latestOnly}
                onChange={(e) => setLatestOnly(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Hanya tampilkan submit terakhir per NIK</span>
            </label>
          </div>
        </section>

        {/* View Tabs */}
        <div className="bg-white rounded-xl border border-slate-200 p-1.5 inline-flex flex-wrap gap-1 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab("submissions")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "submissions"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>
              Hasil Kuisioner ({filteredSubmissions.length.toLocaleString("id-ID")})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("departments")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "departments"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>
              Rekap per Departemen ({filteredDeptSummary.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("unsubmitted")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "unsubmitted"
                ? "bg-rose-600 text-white"
                : "text-rose-700 hover:bg-rose-50"
            }`}
          >
            <UserX className="w-4 h-4" />
            <span>
              Belum Isi per Departemen (
              {filteredUnsubmitted.length.toLocaleString("id-ID")})
            </span>
          </button>
        </div>

        {/* Loading skeleton */}
        {isLoadingData && !reportData && (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 flex flex-col items-center justify-center text-slate-500 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            <p className="text-sm font-medium">Memuat data laporan...</p>
          </div>
        )}

        {/* TAB 1: HASIL KUISIONER (TERFILTER) */}
        {reportData && activeTab === "submissions" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  Data Hasil Kuisioner
                </h3>
                <p className="text-xs sm:text-sm text-slate-500">
                  Menampilkan{" "}
                  <strong>
                    {filteredSubmissions.length.toLocaleString("id-ID")}
                  </strong>{" "}
                  hasil sesuai filter aktif. Klik header kolom untuk mengurutkan.
                </p>
              </div>
              <a
                href={buildExportUrl("submissions")}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-colors shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Export Hasil Terfilter (.xlsx)</span>
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase">
                    <th className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => handleSort("submitted_at")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                      >
                        <span>Waktu Submit</span>
                        {renderSortIcon("submitted_at")}
                      </button>
                    </th>
                    <th className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => handleSort("nik")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                      >
                        <span>NIK</span>
                        {renderSortIcon("nik")}
                      </button>
                    </th>
                    <th className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => handleSort("operator_name")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                      >
                        <span>Nama Operator</span>
                        {renderSortIcon("operator_name")}
                      </button>
                    </th>
                    <th className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => handleSort("departemen")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                      >
                        <span>Departemen</span>
                        {renderSortIcon("departemen")}
                      </button>
                    </th>
                    <th className="py-3 px-3">Benar / Total</th>
                    <th className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() => handleSort("score_percent")}
                        className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                      >
                        <span>Skor</span>
                        {renderSortIcon("score_percent")}
                      </button>
                    </th>
                    <th className="py-3 px-3 text-right">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedSubmissions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-10 text-center text-slate-500"
                      >
                        Tidak ada data hasil kuisioner yang sesuai dengan filter.
                      </td>
                    </tr>
                  ) : (
                    pagedSubmissions.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="py-3 px-3 text-slate-600 whitespace-nowrap text-xs sm:text-sm">
                          <div>
                            {new Date(s.submitted_at).toLocaleString("id-ID")}
                          </div>
                          {s.is_timeout && (
                            <span className="inline-flex mt-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Auto-Submit (Waktu Habis)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono font-semibold text-slate-900">
                          {s.nik}
                        </td>
                        <td className="py-3 px-3 text-slate-800">
                          <div className="font-medium">
                            {s.operator_name || "-"}
                          </div>
                          {s.jabatan && (
                            <div className="text-xs text-slate-400">
                              {s.jabatan}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-700">
                          <span className="inline-flex px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium">
                            {s.departemen}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                          <span className="text-emerald-700 font-semibold">
                            {s.correct_count}
                          </span>{" "}
                          / {s.total_questions}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              Number(s.score_percent) >= 80
                                ? "bg-emerald-100 text-emerald-800"
                                : Number(s.score_percent) >= 60
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {Math.round(Number(s.score_percent))}%
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => openSubmissionDetail(s.id)}
                            disabled={isLoadingDetail}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Lihat</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {filteredSubmissions.length > PAGE_SIZE && (
              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
                <span>
                  Menampilkan {(subPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(subPage * PAGE_SIZE, filteredSubmissions.length)}{" "}
                  dari {filteredSubmissions.length.toLocaleString("id-ID")} data
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSubPage((p) => Math.max(1, p - 1))}
                    disabled={subPage <= 1}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Sebelumnya</span>
                  </button>
                  <span className="font-semibold text-slate-900">
                    Hal. {subPage} / {subTotalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSubPage((p) => Math.min(subTotalPages, p + 1))
                    }
                    disabled={subPage >= subTotalPages}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: REKAP PER DEPARTEMEN */}
        {reportData && activeTab === "departments" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  Rekap Pengisian per Departemen
                </h3>
                <p className="text-xs sm:text-sm text-slate-500">
                  Ringkasan jumlah operator aktif, sudah mengisi, belum mengisi,
                  dan rata-rata skor per departemen.
                </p>
              </div>
              <a
                href={buildExportUrl("all")}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Export Rekap (.xlsx)</span>
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase">
                    <th className="py-3 px-3">Departemen</th>
                    <th className="py-3 px-3 text-right">Total Operator</th>
                    <th className="py-3 px-3 text-right">Sudah Isi</th>
                    <th className="py-3 px-3 text-right">Belum Isi</th>
                    <th className="py-3 px-3 min-w-[160px]">Progress</th>
                    <th className="py-3 px-3 text-right">Rata-rata Skor</th>
                    <th className="py-3 px-3 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDeptSummary.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-10 text-center text-slate-500"
                      >
                        Tidak ada data departemen.
                      </td>
                    </tr>
                  ) : (
                    filteredDeptSummary.map((d) => (
                      <tr key={d.departemen} className="hover:bg-slate-50">
                        <td className="py-3 px-3 font-semibold text-slate-900">
                          {d.departemen}
                        </td>
                        <td className="py-3 px-3 text-right font-medium text-slate-700">
                          {d.total_operator}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-emerald-700">
                          {d.sudah_isi}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-rose-600">
                          {d.belum_isi}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  d.persentase_isi >= 100
                                    ? "bg-emerald-500"
                                    : d.persentase_isi >= 50
                                      ? "bg-blue-500"
                                      : "bg-amber-500"
                                }`}
                                style={{
                                  width: `${Math.min(100, d.persentase_isi)}%`,
                                }}
                              />
                            </div>
                            <span className="text-xs font-bold text-slate-700 w-12 text-right tabular-nums">
                              {d.persentase_isi}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right">
                          {d.avg_score !== null ? (
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold ${
                                d.avg_score >= 80
                                  ? "bg-emerald-100 text-emerald-800"
                                  : d.avg_score >= 60
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-rose-100 text-rose-800"
                              }`}
                            >
                              {Math.round(d.avg_score)}%
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDept(d.departemen);
                                setActiveTab("unsubmitted");
                              }}
                              className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              Belum Isi ({d.belum_isi})
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDept(d.departemen);
                                setActiveTab("submissions");
                              }}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              Hasil
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {filteredDeptSummary.length > 1 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-300 bg-slate-100/80 font-bold text-slate-900">
                      <td className="py-3 px-3">TOTAL</td>
                      <td className="py-3 px-3 text-right">
                        {kpiStats.totalOp.toLocaleString("id-ID")}
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-700">
                        {kpiStats.sudahIsi.toLocaleString("id-ID")}
                      </td>
                      <td className="py-3 px-3 text-right text-rose-700">
                        {kpiStats.belumIsi.toLocaleString("id-ID")}
                      </td>
                      <td className="py-3 px-3 text-right text-xs">
                        {kpiStats.pctIsi}%
                      </td>
                      <td className="py-3 px-3 text-right">-</td>
                      <td className="py-3 px-3" />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: BELUM ISI PER DEPARTEMEN */}
        {reportData && activeTab === "unsubmitted" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  Daftar Operator Belum Mengisi Kuisioner
                </h3>
                <p className="text-xs sm:text-sm text-slate-500">
                  Menampilkan{" "}
                  <strong className="text-rose-700">
                    {filteredUnsubmitted.length.toLocaleString("id-ID")}
                  </strong>{" "}
                  operator aktif yang belum mengisi di{" "}
                  <strong>{groupedUnsubmitted.length}</strong> departemen
                  {selectedDept ? ` (Departemen: ${selectedDept})` : ""}.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Toggle Grouped vs Flat Table */}
                <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-50">
                  <button
                    type="button"
                    onClick={() => setUnsubViewMode("grouped")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      unsubViewMode === "grouped"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Per Departemen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnsubViewMode("table")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      unsubViewMode === "table"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>Tabel Datar</span>
                  </button>
                </div>

                {unsubViewMode === "grouped" && groupedUnsubmitted.length > 1 && (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setAllDeptExpanded(true)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      Buka Semua
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllDeptExpanded(false)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      Tutup Semua
                    </button>
                  </div>
                )}

                <a
                  href={buildExportUrl("unsubmitted")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Export Belum Isi (.xlsx)</span>
                </a>
              </div>
            </div>

            {filteredUnsubmitted.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="text-sm font-semibold text-slate-900">
                  Tidak ada operator yang belum mengisi untuk filter saat ini!
                </p>
                <p className="text-xs text-slate-500">
                  Semua operator pada filter yang dipilih sudah mengirimkan
                  kuisioner.
                </p>
              </div>
            ) : unsubViewMode === "grouped" ? (
              /* GROUPED BY DEPARTMENT CARDS */
              <div className="space-y-3">
                {groupedUnsubmitted.map((group) => {
                  const expanded = isDeptExpanded(group.departemen);
                  return (
                    <div
                      key={group.departemen}
                      className="rounded-2xl border border-slate-200 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleDeptExpand(group.departemen)}
                        className="w-full px-4 sm:px-5 py-3.5 bg-slate-50 hover:bg-slate-100/80 flex items-center justify-between gap-3 transition-colors cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm sm:text-base font-bold text-slate-900 truncate">
                              {group.departemen}
                            </p>
                            <p className="text-xs text-slate-500">
                              Sudah isi: {group.sudahIsi} dari{" "}
                              {group.totalOperator} operator
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                            {group.operators.length} Belum Isi
                          </span>
                          {expanded ? (
                            <ChevronUp className="w-4 h-4 text-slate-500" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-500" />
                          )}
                        </div>
                      </button>

                      {expanded && (
                        <div className="overflow-x-auto border-t border-slate-200 bg-white">
                          <table className="w-full text-left border-collapse text-sm">
                            <thead>
                              <tr className="border-b border-slate-100 text-slate-400 text-xs uppercase bg-white">
                                <th className="py-2 px-4 w-12">No</th>
                                <th className="py-2 px-4">NIK</th>
                                <th className="py-2 px-4">Nama Operator</th>
                                <th className="py-2 px-4">Jabatan</th>
                                <th className="py-2 px-4 text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {group.operators.map((op, idx) => (
                                <tr key={op.id} className="hover:bg-slate-50">
                                  <td className="py-2.5 px-4 text-xs text-slate-400">
                                    {idx + 1}
                                  </td>
                                  <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                                    {op.nik}
                                  </td>
                                  <td className="py-2.5 px-4 text-slate-800 font-medium">
                                    {op.nama || "-"}
                                  </td>
                                  <td className="py-2.5 px-4 text-slate-600 text-xs sm:text-sm">
                                    {op.jabatan || "-"}
                                  </td>
                                  <td className="py-2.5 px-4 text-right">
                                    <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                      Belum Isi
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              /* FLAT TABLE VIEW */
              <div className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase">
                        <th className="py-2.5 px-3 w-12">No</th>
                        <th className="py-2.5 px-3">Departemen</th>
                        <th className="py-2.5 px-3">NIK</th>
                        <th className="py-2.5 px-3">Nama Operator</th>
                        <th className="py-2.5 px-3">Jabatan</th>
                        <th className="py-2.5 px-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pagedUnsubmitted.map((op, idx) => (
                        <tr key={op.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 text-xs text-slate-400">
                            {(unsubPage - 1) * PAGE_SIZE + idx + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="inline-flex px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium">
                              {op.departemen}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                            {op.nik}
                          </td>
                          <td className="py-2.5 px-3 text-slate-800 font-medium">
                            {op.nama || "-"}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {op.jabatan || "-"}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                              Belum Isi
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {filteredUnsubmitted.length > PAGE_SIZE && (
                  <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
                    <span>
                      Menampilkan {(unsubPage - 1) * PAGE_SIZE + 1}–
                      {Math.min(
                        unsubPage * PAGE_SIZE,
                        filteredUnsubmitted.length
                      )}{" "}
                      dari {filteredUnsubmitted.length.toLocaleString("id-ID")}{" "}
                      operator
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setUnsubPage((p) => Math.max(1, p - 1))}
                        disabled={unsubPage <= 1}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Sebelumnya</span>
                      </button>
                      <span className="font-semibold text-slate-900">
                        Hal. {unsubPage} / {unsubTotalPages}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setUnsubPage((p) => Math.min(unsubTotalPages, p + 1))
                        }
                        disabled={unsubPage >= unsubTotalPages}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal Detail Jawaban Submission */}
      {detailModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Detail Jawaban — {detailModal.submission.nik}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {detailModal.submission.operator_name || "Operator"}
                  {detailModal.submission.departemen
                    ? ` (${detailModal.submission.departemen})`
                    : ""}{" "}
                  • Skor:{" "}
                  {Math.round(Number(detailModal.submission.score_percent))}% (
                  {detailModal.submission.correct_count}/
                  {detailModal.submission.total_questions} benar)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {groupedDetailModal.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {groupedDetailModal.map((group) => {
                    const correct = group.items.filter(
                      (i) => i.is_correct
                    ).length;
                    const pct = Math.round(
                      (correct / group.items.length) * 100
                    );
                    const pillClass =
                      pct >= 80
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : pct >= 60
                          ? "bg-amber-50 border-amber-200 text-amber-800"
                          : "bg-rose-50 border-rose-200 text-rose-800";
                    return (
                      <div
                        key={group.section}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${pillClass}`}
                      >
                        {group.section}: {correct}/{group.items.length} ({pct}%)
                      </div>
                    );
                  })}
                </div>
              )}

              {groupedDetailModal.map((group, groupIdx) => (
                <div key={group.section} className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wide">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white">
                      Section {groupIdx + 1}
                    </span>
                    <span>{group.section}</span>
                  </div>

                  {group.items.map((item) => (
                    <div
                      key={item.order_no}
                      className={`p-4 rounded-xl border ${
                        item.is_correct
                          ? "border-emerald-200 bg-emerald-50/40"
                          : "border-rose-200 bg-rose-50/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {item.order_no}. {item.question_text}
                        </p>
                        {item.is_correct ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        )}
                      </div>
                      <div className="mt-2 text-xs space-y-1">
                        <p className="text-slate-700">
                          <strong>Jawaban Operator:</strong>{" "}
                          {item.selected_answer ? (
                            <>
                              {item.selected_answer}.{" "}
                              {getOptionText(item, item.selected_answer)}
                            </>
                          ) : (
                            <span className="italic text-rose-700">
                              Tidak dijawab (waktu habis)
                            </span>
                          )}
                        </p>
                        <p className="text-emerald-800">
                          <strong>Jawaban Benar:</strong>{" "}
                          {item.correct_answer === "SURVEI" ? (
                            "SURVEI (Semua jawaban dianggap benar)"
                          ) : (
                            <>
                              {item.correct_answer}.{" "}
                              {getOptionText(
                                item,
                                item.correct_answer as AnswerOption
                              )}
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
