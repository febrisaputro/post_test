"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Database,
  IdCard,
  Layers,
  Loader2,
  LogOut,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type {
  AnswerOption,
  PublicQuestion,
  SectionScoreSummary,
  SubmissionAnswerResult,
  SubmissionResult,
} from "@/types/quiz";

interface VerifiedOperator {
  id: string;
  nik: string;
  nama: string;
  departemen: string;
}

type FlowStep = "login" | "quiz" | "result";

const OPTIONS: AnswerOption[] = ["A", "B", "C", "D"];
const QUIZ_DURATION_SECONDS = 20 * 60; // 20 menit

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function getOptionText(
  item: {
    option_a: string;
    option_b: string;
    option_c: string;
    option_d: string;
  },
  option: AnswerOption
): string {
  switch (option) {
    case "A":
      return item.option_a;
    case "B":
      return item.option_b;
    case "C":
      return item.option_c;
    case "D":
      return item.option_d;
  }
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

export default function OperatorQuizFlow() {
  const [step, setStep] = useState<FlowStep>("login");
  const [nikInput, setNikInput] = useState("");
  const [operator, setOperator] = useState<VerifiedOperator | null>(null);
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, AnswerOption>>({});
  const [result, setResult] = useState<SubmissionResult | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [highlightedUnansweredId, setHighlightedUnansweredId] = useState<
    string | null
  >(null);

  // Timer 20 menit dihitung mulai dari login operator berhasil
  const [deadlineMs, setDeadlineMs] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    QUIZ_DURATION_SECONDS
  );
  const [isAutoSubmitting, setIsAutoSubmitting] = useState(false);

  const answersRef = useRef<Record<string, AnswerOption>>({});
  const operatorRef = useRef<VerifiedOperator | null>(null);
  const isSubmittingRef = useRef(false);
  const hasAutoSubmittedRef = useRef(false);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    operatorRef.current = operator;
  }, [operator]);

  const isTimeUp = step === "quiz" && deadlineMs !== null && remainingSeconds <= 0;

  const answeredCount = useMemo(() => {
    return questions.filter((q) => Boolean(answers[q.id])).length;
  }, [questions, answers]);

  const progressPercent = useMemo(() => {
    if (questions.length === 0) return 0;
    return Math.round((answeredCount / questions.length) * 100);
  }, [answeredCount, questions.length]);

  const groupedQuestions = useMemo(
    () => groupByFocusSection(questions),
    [questions]
  );

  const groupedResultDetails = useMemo(() => {
    if (!result) return [];
    return groupByFocusSection(result.details);
  }, [result]);

  const resultSectionScores = useMemo<SectionScoreSummary[]>(() => {
    if (!result) return [];
    if (result.section_scores && result.section_scores.length > 0) {
      return result.section_scores;
    }
    return groupByFocusSection(result.details).map((group) => {
      const correct = group.items.filter((i) => i.is_correct).length;
      const total = group.items.length;
      return {
        focus_section: group.section,
        total_questions: total,
        correct_count: correct,
        wrong_count: total - correct,
        score_percent:
          total > 0 ? Number(((correct / total) * 100).toFixed(2)) : 0,
      };
    });
  }, [result]);

  async function handleVerifyNik(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    const cleanedNik = nikInput.trim().toUpperCase();
    if (!cleanedNik) {
      setErrorMessage("Silakan masukkan NIK Anda terlebih dahulu.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/quiz/verify-nik", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nik: cleanedNik }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Gagal memverifikasi NIK.");
        return;
      }

      setOperator(data.operator);
      setQuestions(data.questions);
      setAnswers({});
      answersRef.current = {};
      operatorRef.current = data.operator;
      setResult(null);
      setHighlightedUnansweredId(null);
      isSubmittingRef.current = false;
      hasAutoSubmittedRef.current = false;
      setIsAutoSubmitting(false);
      setDeadlineMs(Date.now() + QUIZ_DURATION_SECONDS * 1000);
      setRemainingSeconds(QUIZ_DURATION_SECONDS);
      setStep("quiz");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErrorMessage(
        "Tidak dapat terhubung ke server. Periksa koneksi internet Anda."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleSelectOption(questionId: string, option: AnswerOption) {
    if (isTimeUp || isAutoSubmitting) return;
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
    if (highlightedUnansweredId === questionId) {
      setHighlightedUnansweredId(null);
    }
    if (errorMessage) {
      setErrorMessage(null);
    }
  }

  const submitAnswers = useCallback(async (isTimeout: boolean) => {
    const currentOperator = operatorRef.current;
    if (!currentOperator || isSubmittingRef.current) return;

    isSubmittingRef.current = true;
    setErrorMessage(null);
    setIsLoading(true);
    if (isTimeout) {
      setIsAutoSubmitting(true);
    }

    try {
      const res = await fetch("/api/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nik: currentOperator.nik,
          answers: answersRef.current,
          isTimeout,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Gagal mengirim jawaban.");
        return;
      }

      setDeadlineMs(null);
      setResult(data as SubmissionResult);
      setStep("result");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setErrorMessage(
        isTimeout
          ? "Waktu habis, namun gagal mengirim jawaban ke server. Periksa koneksi lalu tekan tombol Kirim Ulang."
          : "Gagal mengirim jawaban ke server. Silakan coba beberapa saat lagi."
      );
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
      setIsAutoSubmitting(false);
    }
  }, []);

  useEffect(() => {
    if (step !== "quiz" || deadlineMs === null) return;

    const syncTimer = () => {
      const left = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
      setRemainingSeconds(left);

      if (left <= 0 && !hasAutoSubmittedRef.current) {
        hasAutoSubmittedRef.current = true;
        void submitAnswers(true);
      }
    };

    syncTimer();
    const intervalId = window.setInterval(syncTimer, 500);
    document.addEventListener("visibilitychange", syncTimer);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", syncTimer);
    };
  }, [step, deadlineMs, submitAnswers]);

  async function handleSubmitQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!operator || isSubmittingRef.current) return;
    setErrorMessage(null);

    if (isTimeUp) {
      await submitAnswers(true);
      return;
    }

    const firstUnanswered = questions.find((q) => !answers[q.id]);
    if (firstUnanswered) {
      setHighlightedUnansweredId(firstUnanswered.id);
      setErrorMessage(
        `Pertanyaan nomor ${firstUnanswered.order_no} belum dijawab. Mohon lengkapi seluruh pertanyaan sebelum submit.`
      );
      const el = document.getElementById(`question-${firstUnanswered.id}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    await submitAnswers(false);
  }

  function handleResetToLogin() {
    setStep("login");
    setNikInput("");
    setOperator(null);
    operatorRef.current = null;
    setQuestions([]);
    setAnswers({});
    answersRef.current = {};
    setResult(null);
    setErrorMessage(null);
    setHighlightedUnansweredId(null);
    setDeadlineMs(null);
    setRemainingSeconds(QUIZ_DURATION_SECONDS);
    setIsAutoSubmitting(false);
    isSubmittingRef.current = false;
    hasAutoSubmittedRef.current = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const timerStatus = useMemo(() => {
    if (remainingSeconds <= 60) return "critical" as const;
    if (remainingSeconds <= 5 * 60) return "warning" as const;
    return "normal" as const;
  }, [remainingSeconds]);

  const unansweredResultCount = useMemo(() => {
    if (!result) return 0;
    if (typeof result.unanswered_count === "number") {
      return result.unanswered_count;
    }
    return result.details.filter((d) => !d.selected_answer).length;
  }, [result]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Topmost Sticky Countdown Bar saat pengisian kuisioner */}
      {step === "quiz" && operator && (
        <div
          className={`sticky top-0 z-30 shadow-md transition-colors ${
            timerStatus === "critical"
              ? "bg-rose-600 text-white"
              : timerStatus === "warning"
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-900 text-white"
          }`}
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  timerStatus === "critical"
                    ? "bg-white/20 text-white"
                    : timerStatus === "warning"
                      ? "bg-slate-950/15 text-slate-950"
                      : "bg-blue-600 text-white"
                }`}
              >
                <Clock
                  className={`w-4 h-4 ${
                    timerStatus === "critical" ? "animate-pulse" : ""
                  }`}
                />
              </div>
              <div className="min-w-0">
                <p
                  className={`text-[11px] font-bold uppercase tracking-wider leading-tight truncate ${
                    timerStatus === "warning"
                      ? "text-slate-900/80"
                      : "text-white/80"
                  }`}
                >
                  {isTimeUp
                    ? "Waktu Habis — Otomatis Submit"
                    : timerStatus === "critical"
                      ? "Waktu Hampir Habis!"
                      : timerStatus === "warning"
                        ? "Perhatikan Sisa Waktu"
                        : "Sisa Waktu Pengerjaan"}
                </p>
                <p
                  className={`text-xs truncate ${
                    timerStatus === "warning"
                      ? "text-slate-900/90"
                      : "text-white/80"
                  }`}
                >
                  Terjawab: <strong>{answeredCount}</strong> / {questions.length}{" "}
                  soal ({progressPercent}%)
                </p>
              </div>
            </div>

            <div
              className={`px-3.5 py-1.5 rounded-xl font-mono text-lg sm:text-xl font-extrabold tracking-wider tabular-nums shrink-0 ${
                timerStatus === "critical"
                  ? "bg-white text-rose-700 animate-pulse"
                  : timerStatus === "warning"
                    ? "bg-slate-950 text-amber-300"
                    : "bg-white/10 text-white border border-white/15"
              }`}
              aria-live="polite"
            >
              {formatCountdown(remainingSeconds)}
            </div>
          </div>

          {/* Slim progress bar di tepi bawah sticky timer */}
          <div
            className={`w-full h-1 ${
              timerStatus === "warning" ? "bg-slate-950/15" : "bg-white/15"
            }`}
          >
            <div
              className={`h-full transition-all duration-300 ${
                timerStatus === "critical"
                  ? "bg-white"
                  : timerStatus === "warning"
                    ? "bg-slate-950"
                    : "bg-blue-500"
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Top Navbar */}
      <header
        className={`bg-white border-b border-slate-200 ${
          step === "quiz" ? "" : "sticky top-0 z-20"
        }`}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-sm">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                Kuisioner Operator
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                Evaluasi Pemahaman & Standar Kerja
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {step !== "login" && operator && (
              <button
                type="button"
                onClick={handleResetToLogin}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar</span>
              </button>
            )}
            {step === "login" && (
              <Link
                href="/report"
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-50 transition-colors"
              >
                <BarChart3 className="w-4 h-4" />
                <span>Report</span>
              </Link>
            )}
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-50 transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* STEP 1: LOGIN NIK */}
        {step === "login" && (
          <div className="max-w-md mx-auto mt-6 sm:mt-12">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-5">
                <IdCard className="w-6 h-6" />
              </div>

              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                Masuk dengan NIK
              </h2>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Hanya Nomor Induk Karyawan (NIK) yang terdaftar di database yang
                dapat mengakses dan mengisi kuisioner ini.
              </p>

              <div className="mt-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm">
                <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>
                  Batas waktu pengerjaan <strong>20 menit</strong> dihitung
                  sejak Anda masuk. Jika waktu habis, jawaban akan{" "}
                  <strong>otomatis disubmit</strong> dan soal yang belum
                  terjawab dihitung salah.
                </span>
              </div>

              <form onSubmit={handleVerifyNik} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="nik-input"
                    className="block text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    NIK Operator
                  </label>
                  <input
                    id="nik-input"
                    type="text"
                    value={nikInput}
                    onChange={(e) => {
                      setNikInput(e.target.value.toUpperCase());
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder="Contoh: 004492"
                    autoComplete="off"
                    inputMode="numeric"
                    autoFocus
                    className="w-full px-4 py-3 text-base font-medium uppercase tracking-wider rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 outline-none transition-all placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-slate-400"
                  />
                </div>

                {errorMessage && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      <span>Memverifikasi NIK...</span>
                    </>
                  ) : (
                    <>
                      <span>Mulai Kuisioner</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>

            <div className="mt-5 text-center text-xs text-slate-500 space-y-1">
              <p>
                Pastikan NIK yang Anda masukkan sesuai dengan kartu identitas
                karyawan.
              </p>
              <p>
                Jika NIK belum terdaftar, silakan hubungi Admin atau Supervisor
                Anda.
              </p>
            </div>
          </div>
        )}

        {/* STEP 2: PENGISIAN PERTANYAAN */}
        {step === "quiz" && operator && (
          <form onSubmit={handleSubmitQuiz} className="space-y-6">
            {/* Operator Info & Progress Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold bg-blue-100 text-blue-800">
                      NIK: {operator.nik}
                    </span>
                    {operator.departemen && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                        {operator.departemen}
                      </span>
                    )}
                  </div>
                  <p className="text-base font-bold text-slate-900 mt-1">
                    {operator.nama || "Operator Terdaftar"}
                  </p>
                </div>

                <div className="sm:text-right">
                  <p className="text-xs font-medium text-slate-500">
                    Progres Pengisian • {groupedQuestions.length} Fokus Section
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {answeredCount} / {questions.length} Pertanyaan ({progressPercent}%)
                  </p>
                </div>
              </div>

              <div className="mt-3 w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Daftar Pertanyaan Dikelompokkan per Fokus Section */}
            <div className="space-y-8">
              {groupedQuestions.map((sectionGroup, sectionIdx) => {
                const sectionAnswered = sectionGroup.items.filter((q) =>
                  Boolean(answers[q.id])
                ).length;
                const isSectionComplete =
                  sectionAnswered === sectionGroup.items.length;

                return (
                  <section key={sectionGroup.section} className="space-y-4">
                    {/* Header Fokus Section */}
                    <div className="bg-slate-900 text-white rounded-2xl px-5 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                          <Layers className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                            Fokus Section {sectionIdx + 1} dari{" "}
                            {groupedQuestions.length}
                          </p>
                          <h2 className="text-base sm:text-lg font-bold leading-snug">
                            {sectionGroup.section}
                          </h2>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 self-start sm:self-center px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
                          isSectionComplete
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-white/10 text-slate-200"
                        }`}
                      >
                        {isSectionComplete && (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {sectionAnswered} / {sectionGroup.items.length} Terjawab
                        </span>
                      </span>
                    </div>

                    {/* Kartu Pertanyaan di dalam Section */}
                    <div className="space-y-4">
                      {sectionGroup.items.map((question) => {
                        const selected = answers[question.id];
                        const isUnansweredHighlighted =
                          highlightedUnansweredId === question.id;

                        return (
                          <div
                            key={question.id}
                            id={`question-${question.id}`}
                            className={`bg-white rounded-2xl border p-5 sm:p-6 shadow-sm transition-all ${
                              isUnansweredHighlighted
                                ? "border-rose-400 ring-4 ring-rose-100"
                                : "border-slate-200"
                            }`}
                          >
                            <div className="flex items-start gap-3.5">
                              <span className="w-8 h-8 rounded-lg bg-slate-900 text-white text-sm font-bold flex items-center justify-center shrink-0 mt-0.5">
                                {question.order_no}
                              </span>
                              <div className="flex-1">
                                <h3 className="text-base sm:text-lg font-semibold text-slate-900 leading-snug">
                                  {question.question_text}
                                </h3>

                                <div className="mt-4 space-y-2.5">
                                  {OPTIONS.map((opt) => {
                                    const optionText = getOptionText(
                                      question,
                                      opt
                                    );
                                    const isSelected = selected === opt;

                                    return (
                                      <label
                                        key={opt}
                                        className={`flex items-start gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-all ${
                                          isSelected
                                            ? "border-blue-600 bg-blue-50/70"
                                            : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                                        }`}
                                      >
                                        <input
                                          type="radio"
                                          name={`question-${question.id}`}
                                          value={opt}
                                          checked={isSelected}
                                          disabled={isTimeUp || isAutoSubmitting}
                                          onChange={() =>
                                            handleSelectOption(question.id, opt)
                                          }
                                          className="sr-only"
                                        />
                                        <span
                                          className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                            isSelected
                                              ? "bg-blue-600 text-white"
                                              : "bg-slate-100 text-slate-700"
                                          }`}
                                        >
                                          {opt}
                                        </span>
                                        <span
                                          className={`text-sm sm:text-base leading-relaxed ${
                                            isSelected
                                              ? "text-slate-900 font-medium"
                                              : "text-slate-700"
                                          }`}
                                        >
                                          {optionText}
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>

            {errorMessage && (
              <div className="flex items-start gap-2.5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Submit Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
              <div className="text-sm text-slate-600">
                {isTimeUp ? (
                  <span className="text-rose-700 font-medium">
                    Waktu pengerjaan 20 menit telah berakhir. Jawaban Anda
                    dikirim otomatis.
                  </span>
                ) : (
                  <>
                    Pastikan seluruh jawaban sudah sesuai sebelum menekan tombol{" "}
                    <strong className="text-slate-900">Submit Jawaban</strong>.
                  </>
                )}
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="sm:w-auto w-full py-3 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>
                      {isAutoSubmitting
                        ? "Waktu Habis, Menyimpan..."
                        : "Menyimpan Jawaban..."}
                    </span>
                  </>
                ) : isTimeUp ? (
                  <>
                    <ClipboardCheck className="w-5 h-5" />
                    <span>Kirim Ulang Jawaban</span>
                  </>
                ) : (
                  <>
                    <ClipboardCheck className="w-5 h-5" />
                    <span>Submit Jawaban</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: HASIL & KUNCI JAWABAN */}
        {step === "result" && result && (
          <div className="space-y-6">
            {/* Score Summary Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="bg-slate-900 text-white p-6 sm:p-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
                        <Database className="w-3.5 h-3.5" />
                        <span>Hasil Tersimpan ke Database</span>
                      </div>
                      {result.is_timeout && (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-semibold">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Waktu 20 Menit Habis (Auto-Submit)</span>
                        </div>
                      )}
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold">
                      Hasil Kuisioner Anda
                    </h2>
                    <p className="text-slate-300 text-sm mt-1">
                      NIK: <strong className="text-white">{result.nik}</strong>
                      {result.operator_name ? ` — ${result.operator_name}` : ""}
                      {result.departemen ? ` (${result.departemen})` : ""}
                    </p>
                  </div>

                  <div className="bg-white/10 rounded-2xl px-6 py-4 text-center sm:min-w-[150px]">
                    <div className="flex items-center justify-center gap-1.5 text-slate-300 text-xs uppercase tracking-wider font-semibold">
                      <Award className="w-4 h-4 text-amber-400" />
                      <span>Skor Akhir</span>
                    </div>
                    <div className="text-4xl font-extrabold text-white mt-1">
                      {Math.round(result.score_percent)}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 divide-x divide-slate-200 bg-slate-50/70">
                <div className="p-4 text-center">
                  <p className="text-xs font-medium text-slate-500">
                    Total Soal
                  </p>
                  <p className="text-xl font-bold text-slate-900 mt-0.5">
                    {result.total_questions}
                  </p>
                </div>
                <div className="p-4 text-center">
                  <p className="text-xs font-medium text-emerald-700">
                    Jawaban Benar
                  </p>
                  <p className="text-xl font-bold text-emerald-600 mt-0.5">
                    {result.correct_count}
                  </p>
                </div>
                <div className="p-4 text-center">
                  <p className="text-xs font-medium text-rose-700">
                    Jawaban Salah
                  </p>
                  <p className="text-xl font-bold text-rose-600 mt-0.5">
                    {result.wrong_count}
                  </p>
                  {unansweredResultCount > 0 && (
                    <p className="text-[11px] text-rose-600/90 mt-0.5">
                      ({unansweredResultCount} tidak dijawab)
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Ringkasan Skor per Fokus Section */}
            {resultSectionScores.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Layers className="w-5 h-5 text-blue-600" />
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    Ringkasan Skor per Fokus Section
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {resultSectionScores.map((sec, idx) => {
                    const pct = Math.round(sec.score_percent);
                    const badgeClass =
                      pct >= 80
                        ? "bg-emerald-100 text-emerald-800"
                        : pct >= 60
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800";
                    const barClass =
                      pct >= 80
                        ? "bg-emerald-500"
                        : pct >= 60
                          ? "bg-amber-500"
                          : "bg-rose-500";

                    return (
                      <div
                        key={sec.focus_section}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/70"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                              Section {idx + 1}
                            </p>
                            <p className="text-sm font-bold text-slate-900 mt-0.5">
                              {sec.focus_section}
                            </p>
                          </div>
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0 ${badgeClass}`}
                          >
                            {pct}%
                          </span>
                        </div>

                        <div className="mt-2.5 w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${barClass}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <p className="text-xs text-slate-600 mt-2">
                          <span className="font-semibold text-emerald-700">
                            {sec.correct_count} benar
                          </span>{" "}
                          •{" "}
                          <span className="font-semibold text-rose-700">
                            {sec.wrong_count} salah
                          </span>{" "}
                          dari {sec.total_questions} soal
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Detail Pembahasan Setiap Pertanyaan per Fokus Section */}
            <div>
              <h3 className="text-lg font-bold text-slate-900 mb-4">
                Rincian Jawaban & Kunci Jawaban Benar
              </h3>

              <div className="space-y-7">
                {groupedResultDetails.map((group, groupIdx) => {
                  const secCorrect = group.items.filter(
                    (i) => i.is_correct
                  ).length;

                  return (
                    <div key={group.section} className="space-y-4">
                      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-slate-100 border border-slate-200">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-bold uppercase">
                            Section {groupIdx + 1}
                          </span>
                          <span className="text-sm font-bold text-slate-900">
                            {group.section}
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-slate-600 shrink-0">
                          {secCorrect} / {group.items.length} Benar
                        </span>
                      </div>

                      {group.items.map((item: SubmissionAnswerResult) => {
                        const isUnanswered = item.selected_answer === null;
                        const selectedText = item.selected_answer
                          ? getOptionText(item, item.selected_answer)
                          : "";
                        const isSurvey = item.correct_answer === "SURVEI";
                        const correctText = isSurvey
                          ? ""
                          : getOptionText(item, item.correct_answer as AnswerOption);

                        return (
                          <div
                            key={item.order_no}
                            className={`bg-white rounded-2xl border-2 p-5 sm:p-6 shadow-sm ${
                              item.is_correct
                                ? "border-emerald-200"
                                : "border-rose-200"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3">
                                <span
                                  className={`w-8 h-8 rounded-lg text-sm font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                                    item.is_correct
                                      ? "bg-emerald-600 text-white"
                                      : "bg-rose-600 text-white"
                                  }`}
                                >
                                  {item.order_no}
                                </span>
                                <p className="text-base font-semibold text-slate-900 leading-snug">
                                  {item.question_text}
                                </p>
                              </div>

                              <span
                                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
                                  item.is_correct
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-rose-100 text-rose-800"
                                }`}
                              >
                                {item.is_correct ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>BENAR</span>
                                  </>
                                ) : isUnanswered ? (
                                  <>
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>TIDAK DIJAWAB</span>
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>SALAH</span>
                                  </>
                                )}
                              </span>
                            </div>

                            <div className="mt-4 sm:pl-11 space-y-2.5">
                              {/* Jawaban Operator */}
                              <div
                                className={`p-3.5 rounded-xl border text-sm ${
                                  item.is_correct
                                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                                    : "bg-rose-50 border-rose-200 text-rose-900"
                                }`}
                              >
                                <p className="text-xs font-bold uppercase tracking-wide opacity-80 mb-0.5">
                                  Jawaban Anda
                                </p>
                                {isUnanswered ? (
                                  <p className="font-medium italic">
                                    Tidak dijawab (waktu habis — dihitung salah)
                                  </p>
                                ) : (
                                  <p className="font-medium">
                                    <span className="font-bold">
                                      {item.selected_answer}.
                                    </span>{" "}
                                    {selectedText}
                                  </p>
                                )}
                              </div>

                              {/* Jawaban Benar (selalu ditampilkan dengan jelas) */}
                              <div className="p-3.5 rounded-xl border bg-emerald-50/80 border-emerald-300 text-emerald-950 text-sm">
                                <p className="text-xs font-bold uppercase tracking-wide text-emerald-700 mb-0.5">
                                  {isSurvey
                                    ? "Pertanyaan Survei"
                                    : "Jawaban yang Benar"}
                                </p>
                                {isSurvey ? (
                                  <p className="font-semibold">
                                    SURVEI — Semua pilihan jawaban dianggap benar.
                                  </p>
                                ) : (
                                  <p className="font-semibold">
                                    <span className="font-bold">
                                      {item.correct_answer}.
                                    </span>{" "}
                                    {correctText}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer Action */}
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={handleResetToLogin}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm sm:text-base shadow-sm transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Selesai & Kembali ke Halaman Masuk NIK</span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
