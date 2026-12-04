"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FileSpreadsheet,
  KeyRound,
  Layers,
  Loader2,
  LogOut,
  Search,
  ShieldCheck,
  Upload,
  Users,
  X,
  XCircle,
} from "lucide-react";
import type {
  AdminQuestion,
  AnswerOption,
  OperatorRecord,
  SubmissionAnswerResult,
  SubmissionSummary,
} from "@/types/quiz";

type AdminTab = "questions" | "operators" | "results";

interface DetailModalData {
  submission: SubmissionSummary;
  details: SubmissionAnswerResult[];
}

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

export default function AdminDashboard() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("questions");
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [operators, setOperators] = useState<OperatorRecord[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionSummary[]>([]);

  // Upload states
  const [questionFile, setQuestionFile] = useState<File | null>(null);
  const [isUploadingQuestions, setIsUploadingQuestions] = useState(false);
  const [questionFeedback, setQuestionFeedback] = useState<{
    type: "success" | "error";
    message: string;
    details?: string[];
  } | null>(null);

  const [operatorFile, setOperatorFile] = useState<File | null>(null);
  const [operatorUploadMode, setOperatorUploadMode] = useState<
    "upsert" | "replace"
  >("upsert");
  const [isUploadingOperators, setIsUploadingOperators] = useState(false);
  const [operatorFeedback, setOperatorFeedback] = useState<{
    type: "success" | "error";
    message: string;
    details?: string[];
  } | null>(null);

  // Search & Detail modal
  const [operatorSearch, setOperatorSearch] = useState("");
  const [resultSearch, setResultSearch] = useState("");
  const [detailModal, setDetailModal] = useState<DetailModalData | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const fetchAllAdminData = useCallback(async () => {
    setIsLoadingData(true);
    try {
      const [qRes, opRes, subRes] = await Promise.all([
        fetch("/api/admin/questions"),
        fetch("/api/admin/operators"),
        fetch("/api/admin/results"),
      ]);

      if (qRes.status === 401 || opRes.status === 401 || subRes.status === 401) {
        setAuthenticated(false);
        return;
      }

      const [qData, opData, subData] = await Promise.all([
        qRes.json(),
        opRes.json(),
        subRes.json(),
      ]);

      setQuestions(qData.questions ?? []);
      setOperators(opData.operators ?? []);
      setSubmissions(subData.submissions ?? []);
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
      fetchAllAdminData();
    }
  }, [authenticated, fetchAllAdminData]);

  async function handleAdminLogin(e: React.FormEvent) {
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

  async function handleAdminLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
  }

  async function handleUploadQuestions(e: React.FormEvent) {
    e.preventDefault();
    setQuestionFeedback(null);

    if (!questionFile) {
      setQuestionFeedback({
        type: "error",
        message: "Pilih file Excel (.xlsx) pertanyaan terlebih dahulu.",
      });
      return;
    }

    const confirmed = window.confirm(
      `Yakin ingin mengupload "${questionFile.name}"?\n\nSELURUH pertanyaan aktif sebelumnya (${questions.length} soal) akan DITIMPA dengan data dari file ini.`
    );
    if (!confirmed) return;

    setIsUploadingQuestions(true);
    try {
      const formData = new FormData();
      formData.append("file", questionFile);

      const res = await fetch("/api/admin/questions/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setQuestionFeedback({
          type: "error",
          message: data.error || "Upload pertanyaan gagal.",
          details: data.details,
        });
        return;
      }

      setQuestions(data.questions ?? []);
      setQuestionFile(null);
      setQuestionFeedback({
        type: "success",
        message: data.message,
      });
    } catch {
      setQuestionFeedback({
        type: "error",
        message: "Terjadi kesalahan jaringan saat upload.",
      });
    } finally {
      setIsUploadingQuestions(false);
    }
  }

  async function handleUploadOperators(e: React.FormEvent) {
    e.preventDefault();
    setOperatorFeedback(null);

    if (!operatorFile) {
      setOperatorFeedback({
        type: "error",
        message: "Pilih file Excel (.xlsx) daftar NIK terlebih dahulu.",
      });
      return;
    }

    if (operatorUploadMode === "replace") {
      const confirmed = window.confirm(
        `Anda memilih mode TIMPA SEMUA NIK.\nSeluruh ${operators.length} NIK yang terdaftar saat ini akan diganti dengan isi file "${operatorFile.name}". Lanjutkan?`
      );
      if (!confirmed) return;
    }

    setIsUploadingOperators(true);
    try {
      const formData = new FormData();
      formData.append("file", operatorFile);
      formData.append("mode", operatorUploadMode);

      const res = await fetch("/api/admin/operators/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setOperatorFeedback({
          type: "error",
          message: data.error || "Upload NIK gagal.",
          details: data.details,
        });
        return;
      }

      setOperators(data.operators ?? []);
      setOperatorFile(null);
      setOperatorFeedback({
        type: "success",
        message: data.message,
        details: data.warnings,
      });
    } catch {
      setOperatorFeedback({
        type: "error",
        message: "Terjadi kesalahan jaringan saat upload NIK.",
      });
    } finally {
      setIsUploadingOperators(false);
    }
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

  const filteredOperators = useMemo(() => {
    const q = operatorSearch.trim().toLowerCase();
    if (!q) return operators;
    return operators.filter(
      (op) =>
        op.nik.toLowerCase().includes(q) ||
        op.nama.toLowerCase().includes(q) ||
        op.departemen.toLowerCase().includes(q) ||
        (op.jabatan ?? "").toLowerCase().includes(q)
    );
  }, [operators, operatorSearch]);

  const filteredSubmissions = useMemo(() => {
    const q = resultSearch.trim().toLowerCase();
    if (!q) return submissions;
    return submissions.filter(
      (s) =>
        s.nik.toLowerCase().includes(q) ||
        s.operator_name.toLowerCase().includes(q) ||
        s.departemen.toLowerCase().includes(q)
    );
  }, [submissions, resultSearch]);

  const groupedQuestions = useMemo(
    () => groupByFocusSection(questions),
    [questions]
  );

  const groupedDetailModal = useMemo(() => {
    if (!detailModal) return [];
    return groupByFocusSection(detailModal.details);
  }, [detailModal]);

  const averageScore = useMemo(() => {
    if (submissions.length === 0) return 0;
    const sum = submissions.reduce((acc, s) => acc + Number(s.score_percent), 0);
    return Math.round(sum / submissions.length);
  }, [submissions]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
      </div>
    );
  }

  // LOGIN SCREEN ADMIN
  if (!authenticated) {
    return (
      <div className="min-h-screen flex flex-col justify-center px-4 py-12">
        <div className="max-w-md w-full mx-auto">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Halaman Operator</span>
          </Link>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
            <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center mb-5">
              <KeyRound className="w-6 h-6" />
            </div>

            <h1 className="text-2xl font-bold text-slate-900">Panel Admin</h1>
            <p className="text-sm text-slate-600 mt-1">
              Masuk untuk mengupload Excel pertanyaan, mengelola database NIK,
              dan melihat rekap hasil kuisioner.
            </p>

            <form onSubmit={handleAdminLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-sm font-semibold text-slate-700 mb-1.5"
                >
                  Password Admin
                </label>
                <input
                  id="admin-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password admin"
                  autoFocus
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none text-sm"
                />
              </div>

              {loginError && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {isLoggingIn ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memeriksa...</span>
                  </>
                ) : (
                  <span>Masuk Panel Admin</span>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // AUTHENTICATED ADMIN DASHBOARD
  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                Admin Kuisioner Operator
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                Kelola Pertanyaan, Database NIK & Rekap Hasil
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/report"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-lg transition-colors"
            >
              <BarChart3 className="w-4 h-4" />
              <span>Report</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-50 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Halaman Operator</span>
            </Link>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-lg border border-rose-200 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Ringkasan Statistik */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">
              Pertanyaan Aktif
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {questions.length}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">NIK Terdaftar</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {operators.length}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Total Submit</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {submissions.length}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Rata-rata Skor</p>
            <p className="text-2xl font-bold text-blue-600 mt-1">
              {averageScore}%
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white rounded-xl border border-slate-200 p-1.5 inline-flex flex-wrap gap-1 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab("questions")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "questions"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Upload Pertanyaan</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("operators")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "operators"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Database NIK</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("results")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "results"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Rekap Hasil ({submissions.length})</span>
          </button>
        </div>

        {isLoadingData && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Memuat data dari Supabase...</span>
          </div>
        )}

        {/* TAB 1: PERTANYAAN */}
        {activeTab === "questions" && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Upload Pertanyaan dari Excel
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Gunakan template khusus dengan kolom:{" "}
                    <strong>Fokus Section</strong>, <strong>Pertanyaan</strong>,{" "}
                    <strong>Pilihan A–D</strong>, dan{" "}
                    <strong>Jawaban Benar</strong>.
                  </p>
                </div>
                <a
                  href="/api/admin/templates/questions"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Template Excel</span>
                </a>
              </div>

              <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-semibold">Mode Timpa Otomatis (Overwrite)</p>
                  <p className="text-amber-800 mt-0.5">
                    Setiap kali Anda mengupload file Excel pertanyaan baru,{" "}
                    <strong>seluruh pertanyaan aktif sebelumnya akan ditimpa</strong>{" "}
                    dengan isi file baru. Riwayat jawaban operator sebelumnya
                    tetap aman tersimpan.
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleUploadQuestions}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
              >
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => {
                    setQuestionFile(e.target.files?.[0] ?? null);
                    setQuestionFeedback(null);
                  }}
                  className="flex-1 text-sm text-slate-700 file:mr-4 file:py-2.5 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 border border-slate-300 rounded-xl p-1.5 bg-slate-50"
                />
                <button
                  type="submit"
                  disabled={isUploadingQuestions || !questionFile}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-semibold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
                >
                  {isUploadingQuestions ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Mengupload...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>Upload & Timpa Pertanyaan</span>
                    </>
                  )}
                </button>
              </form>

              {questionFeedback && (
                <div
                  className={`p-4 rounded-xl border text-sm ${
                    questionFeedback.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}
                >
                  <div className="flex items-start gap-2 font-semibold">
                    {questionFeedback.type === "success" ? (
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                    ) : (
                      <AlertCircle className="w-5 h-5 shrink-0" />
                    )}
                    <span>{questionFeedback.message}</span>
                  </div>
                  {questionFeedback.details &&
                    questionFeedback.details.length > 0 && (
                      <ul className="mt-2 list-disc list-inside space-y-1 text-xs">
                        {questionFeedback.details.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    )}
                </div>
              )}
            </div>

            {/* Daftar Pertanyaan Aktif */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <h3 className="text-base font-bold text-slate-900">
                  Daftar Pertanyaan Aktif Saat Ini ({questions.length} Soal)
                </h3>
                {groupedQuestions.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    <Layers className="w-3.5 h-3.5" />
                    <span>{groupedQuestions.length} Fokus Section</span>
                  </span>
                )}
              </div>

              {questions.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  Belum ada pertanyaan di database. Upload Excel menggunakan
                  template di atas.
                </p>
              ) : (
                <div className="space-y-6">
                  {groupedQuestions.map((group, groupIdx) => (
                    <div key={group.section} className="space-y-3">
                      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-slate-900 text-white">
                        <div className="flex items-center gap-2">
                          <Layers className="w-4 h-4 text-blue-400 shrink-0" />
                          <span className="text-xs font-bold uppercase tracking-wider text-blue-300">
                            Section {groupIdx + 1}
                          </span>
                          <span className="text-slate-500">•</span>
                          <span className="text-sm font-bold">
                            {group.section}
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-slate-300 shrink-0">
                          {group.items.length} Soal
                        </span>
                      </div>

                      <div className="space-y-3">
                        {group.items.map((q) => (
                          <div
                            key={q.id}
                            className="p-4 rounded-xl border border-slate-200 bg-slate-50/60"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-sm font-semibold text-slate-900">
                                <span className="inline-block mr-2 px-2 py-0.5 rounded bg-slate-900 text-white text-xs">
                                  #{q.order_no}
                                </span>
                                {q.question_text}
                              </p>
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                                  q.correct_answer === "SURVEI"
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {q.correct_answer === "SURVEI"
                                  ? "SURVEI (Semua Benar)"
                                  : `Kunci: ${q.correct_answer}`}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 text-xs">
                              {(["A", "B", "C", "D"] as AnswerOption[]).map(
                                (opt) => {
                                  const isKey = q.correct_answer === opt;
                                  return (
                                    <div
                                      key={opt}
                                      className={`px-3 py-2 rounded-lg border ${
                                        isKey
                                          ? "bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold"
                                          : "bg-white border-slate-200 text-slate-700"
                                      }`}
                                    >
                                      <span className="font-bold mr-1">
                                        {opt}.
                                      </span>
                                      {getOptionText(q, opt)}
                                    </div>
                                  );
                                }
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: DATABASE NIK */}
        {activeTab === "operators" && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Upload Database NIK Operator
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Kolom wajib: <strong>NIK</strong>. Kolom opsional:{" "}
                    <strong>Nama</strong>, <strong>Departemen</strong>.
                  </p>
                </div>
                <a
                  href="/api/admin/templates/operators"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Template NIK</span>
                </a>
              </div>

              <div className="flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm cursor-pointer">
                  <input
                    type="radio"
                    name="op-mode"
                    value="upsert"
                    checked={operatorUploadMode === "upsert"}
                    onChange={() => setOperatorUploadMode("upsert")}
                  />
                  <span>
                    <strong>Tambah / Perbarui (Upsert)</strong> — NIK lama tetap
                    tersimpan
                  </span>
                </label>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 text-sm cursor-pointer">
                  <input
                    type="radio"
                    name="op-mode"
                    value="replace"
                    checked={operatorUploadMode === "replace"}
                    onChange={() => setOperatorUploadMode("replace")}
                  />
                  <span>
                    <strong>Timpa Semua (Replace)</strong> — Ganti seluruh NIK
                    lama
                  </span>
                </label>
              </div>

              <form
                onSubmit={handleUploadOperators}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
              >
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => {
                    setOperatorFile(e.target.files?.[0] ?? null);
                    setOperatorFeedback(null);
                  }}
                  className="flex-1 text-sm text-slate-700 file:mr-4 file:py-2.5 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 border border-slate-300 rounded-xl p-1.5 bg-slate-50"
                />
                <button
                  type="submit"
                  disabled={isUploadingOperators || !operatorFile}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-semibold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
                >
                  {isUploadingOperators ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Mengupload...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span>Upload Database NIK</span>
                    </>
                  )}
                </button>
              </form>

              {operatorFeedback && (
                <div
                  className={`p-4 rounded-xl border text-sm ${
                    operatorFeedback.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}
                >
                  <div className="flex items-start gap-2 font-semibold">
                    {operatorFeedback.type === "success" ? (
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                    ) : (
                      <AlertCircle className="w-5 h-5 shrink-0" />
                    )}
                    <span>{operatorFeedback.message}</span>
                  </div>
                  {operatorFeedback.details &&
                    operatorFeedback.details.length > 0 && (
                      <ul className="mt-2 list-disc list-inside space-y-1 text-xs">
                        {operatorFeedback.details.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    )}
                </div>
              )}
            </div>

            {/* Tabel NIK Terdaftar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <h3 className="text-base font-bold text-slate-900">
                  Daftar NIK Terdaftar ({filteredOperators.length})
                </h3>
                <div className="relative sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={operatorSearch}
                    onChange={(e) => setOperatorSearch(e.target.value)}
                    placeholder="Cari NIK, nama, dept..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase">
                      <th className="py-2.5 px-3">NIK</th>
                      <th className="py-2.5 px-3">Nama Operator</th>
                      <th className="py-2.5 px-3">Departemen</th>
                      <th className="py-2.5 px-3">Jabatan</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOperators.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-8 text-center text-slate-500"
                        >
                          Tidak ada data NIK ditemukan.
                        </td>
                      </tr>
                    ) : (
                      filteredOperators.map((op) => (
                        <tr key={op.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                            {op.nik}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {op.nama || "-"}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {op.departemen || "-"}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {op.jabatan || "-"}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                              Aktif
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: REKAP HASIL */}
        {activeTab === "results" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Rekap Hasil Kuisioner Operator
                </h2>
                <p className="text-sm text-slate-500">
                  Menampilkan hingga 500 pengiriman terakhir.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={resultSearch}
                    onChange={(e) => setResultSearch(e.target.value)}
                    placeholder="Cari NIK / Nama..."
                    className="pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:border-blue-500 outline-none"
                  />
                </div>
                <Link
                  href="/report"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>Buka Report Lengkap</span>
                </Link>
                <a
                  href="/api/admin/results?export=xlsx"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Export Excel</span>
                </a>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase">
                    <th className="py-2.5 px-3">Waktu Submit</th>
                    <th className="py-2.5 px-3">NIK</th>
                    <th className="py-2.5 px-3">Nama</th>
                    <th className="py-2.5 px-3">Benar / Total</th>
                    <th className="py-2.5 px-3">Skor</th>
                    <th className="py-2.5 px-3 text-right">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSubmissions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-slate-500"
                      >
                        Belum ada operator yang mengisi kuisioner.
                      </td>
                    </tr>
                  ) : (
                    filteredSubmissions.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          <div>
                            {new Date(s.submitted_at).toLocaleString("id-ID")}
                          </div>
                          {s.is_timeout && (
                            <span className="inline-flex mt-0.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              Waktu Habis (Auto-Submit)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                          {s.nik}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          <div>{s.operator_name || "-"}</div>
                          {s.departemen && (
                            <div className="text-xs text-slate-400">
                              {s.departemen}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          <span className="text-emerald-700 font-semibold">
                            {s.correct_count}
                          </span>{" "}
                          / {s.total_questions}
                        </td>
                        <td className="py-2.5 px-3">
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
                        <td className="py-2.5 px-3 text-right">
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
                  {detailModal.submission.operator_name || "Operator"} • Skor:{" "}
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
              {/* Ringkasan Skor per Fokus Section */}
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
