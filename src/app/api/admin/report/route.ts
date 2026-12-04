import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  buildReportExportWorkbook,
  type ReportExportScope,
} from "@/lib/excel";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type {
  DepartmentReportSummary,
  ReportPayload,
  SubmissionSummary,
  UnsubmittedOperator,
} from "@/types/quiz";

const PAGE_SIZE = 1000;

interface RawOperatorRow {
  id: string;
  nik: string;
  nama: string;
  departemen: string;
  jabatan: string | null;
}

interface RawSubmissionRow {
  id: string;
  nik: string;
  operator_name: string;
  departemen: string;
  total_questions: number;
  correct_count: number;
  wrong_count: number;
  score_percent: number;
  is_timeout: boolean | null;
  submitted_at: string;
}

function normalizeDept(value: string | null | undefined): string {
  const cleaned = (value ?? "").trim();
  return cleaned || "(Tanpa Departemen)";
}

function compareNatural(a: string, b: string): number {
  return a.localeCompare(b, "id", { numeric: true, sensitivity: "base" });
}

async function fetchAllActiveOperators(): Promise<RawOperatorRow[]> {
  const supabase = getSupabaseAdmin();
  const rows: RawOperatorRow[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("operators")
      .select("id, nik, nama, departemen, jabatan")
      .eq("is_active", true)
      .order("nik", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      throw new Error(`Gagal mengambil data operator: ${error.message}`);
    }

    const chunk = (data ?? []) as RawOperatorRow[];
    rows.push(...chunk);

    if (chunk.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return rows;
}

async function fetchAllSubmissions(): Promise<RawSubmissionRow[]> {
  const supabase = getSupabaseAdmin();
  const rows: RawSubmissionRow[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("submissions")
      .select(
        "id, nik, operator_name, departemen, total_questions, correct_count, wrong_count, score_percent, is_timeout, submitted_at"
      )
      .order("submitted_at", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      throw new Error(`Gagal mengambil data hasil kuisioner: ${error.message}`);
    }

    const chunk = (data ?? []) as RawSubmissionRow[];
    rows.push(...chunk);

    if (chunk.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return rows;
}

function slugifyFilenamePart(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export async function GET(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const exportType = searchParams.get("export");

    const [activeOperators, rawSubmissions] = await Promise.all([
      fetchAllActiveOperators(),
      fetchAllSubmissions(),
    ]);

    // Peta operator aktif berdasarkan NIK untuk memperkaya informasi departemen/jabatan
    const operatorByNik = new Map<string, RawOperatorRow>();
    for (const op of activeOperators) {
      const nikKey = op.nik.trim().toUpperCase();
      operatorByNik.set(nikKey, op);
    }

    // Normalisasi seluruh submission & catat submit terakhir per NIK (sudah terurut submitted_at DESC)
    const latestScoreByNik = new Map<string, number>();
    const submittedNikSet = new Set<string>();

    const submissions: SubmissionSummary[] = rawSubmissions.map((s) => {
      const nikKey = s.nik.trim().toUpperCase();
      submittedNikSet.add(nikKey);
      if (!latestScoreByNik.has(nikKey)) {
        latestScoreByNik.set(nikKey, Number(s.score_percent));
      }

      const op = operatorByNik.get(nikKey);
      const dept = normalizeDept(op?.departemen || s.departemen);

      return {
        id: s.id,
        nik: nikKey,
        operator_name: (s.operator_name || op?.nama || "").trim(),
        departemen: dept,
        jabatan: (op?.jabatan ?? "").trim(),
        total_questions: s.total_questions,
        correct_count: s.correct_count,
        wrong_count: s.wrong_count,
        score_percent: Number(s.score_percent),
        is_timeout: Boolean(s.is_timeout),
        submitted_at: s.submitted_at,
      };
    });

    // Hitung rekap per departemen dan daftar operator aktif yang belum mengisi
    const deptStatsMap = new Map<
      string,
      { total: number; submitted: number; scoreSum: number; scoreCount: number }
    >();
    const unsubmittedOperators: UnsubmittedOperator[] = [];

    for (const op of activeOperators) {
      const nikKey = op.nik.trim().toUpperCase();
      const dept = normalizeDept(op.departemen);
      const stat = deptStatsMap.get(dept) ?? {
        total: 0,
        submitted: 0,
        scoreSum: 0,
        scoreCount: 0,
      };

      stat.total += 1;

      if (submittedNikSet.has(nikKey)) {
        stat.submitted += 1;
        const latestScore = latestScoreByNik.get(nikKey);
        if (latestScore !== undefined) {
          stat.scoreSum += latestScore;
          stat.scoreCount += 1;
        }
      } else {
        unsubmittedOperators.push({
          id: op.id,
          nik: nikKey,
          nama: (op.nama ?? "").trim(),
          departemen: dept,
          jabatan: (op.jabatan ?? "").trim(),
        });
      }

      deptStatsMap.set(dept, stat);
    }

    // Pastikan departemen yang hanya muncul di submission tetap ikut di daftar pilihan filter
    const allDeptSet = new Set<string>(deptStatsMap.keys());
    for (const s of submissions) {
      allDeptSet.add(s.departemen);
    }
    const departments = Array.from(allDeptSet).sort(compareNatural);

    const departmentSummary: DepartmentReportSummary[] = Array.from(
      deptStatsMap.entries()
    )
      .map(([departemen, stat]) => ({
        departemen,
        total_operator: stat.total,
        sudah_isi: stat.submitted,
        belum_isi: stat.total - stat.submitted,
        persentase_isi:
          stat.total > 0
            ? Number(((stat.submitted / stat.total) * 100).toFixed(2))
            : 0,
        avg_score:
          stat.scoreCount > 0
            ? Number((stat.scoreSum / stat.scoreCount).toFixed(2))
            : null,
      }))
      .sort((a, b) => compareNatural(a.departemen, b.departemen));

    unsubmittedOperators.sort((a, b) => {
      const deptCmp = compareNatural(a.departemen, b.departemen);
      if (deptCmp !== 0) return deptCmp;
      return compareNatural(a.nik, b.nik);
    });

    const totalOp = activeOperators.length;
    const totalSudah = departmentSummary.reduce(
      (sum, d) => sum + d.sudah_isi,
      0
    );
    const totalBelum = totalOp - totalSudah;
    const totalPct =
      totalOp > 0 ? Number(((totalSudah / totalOp) * 100).toFixed(2)) : 0;

    // Jika mode export Excel: terapkan seluruh filter dinamis dari query params
    if (exportType === "xlsx") {
      const rawScope = searchParams.get("scope");
      const scope: ReportExportScope =
        rawScope === "submissions" || rawScope === "unsubmitted"
          ? rawScope
          : "all";

      const filterDept = (searchParams.get("departemen") ?? "").trim();
      const filterNik = (searchParams.get("nik") ?? "").trim().toLowerCase();
      const filterNama = (searchParams.get("nama") ?? "").trim().toLowerCase();
      const minScoreParam = searchParams.get("minScore");
      const maxScoreParam = searchParams.get("maxScore");
      const latestOnly = searchParams.get("latestOnly") === "true";

      const minScore =
        minScoreParam !== null && minScoreParam.trim() !== ""
          ? Number(minScoreParam)
          : null;
      const maxScore =
        maxScoreParam !== null && maxScoreParam.trim() !== ""
          ? Number(maxScoreParam)
          : null;

      let exportSubmissions = submissions;
      if (latestOnly) {
        const seen = new Set<string>();
        exportSubmissions = exportSubmissions.filter((s) => {
          if (seen.has(s.nik)) return false;
          seen.add(s.nik);
          return true;
        });
      }

      exportSubmissions = exportSubmissions.filter((s) => {
        if (filterDept && s.departemen !== filterDept) return false;
        if (filterNik && !s.nik.toLowerCase().includes(filterNik)) return false;
        if (filterNama && !s.operator_name.toLowerCase().includes(filterNama))
          return false;
        if (
          minScore !== null &&
          !Number.isNaN(minScore) &&
          s.score_percent < minScore
        ) {
          return false;
        }
        if (
          maxScore !== null &&
          !Number.isNaN(maxScore) &&
          s.score_percent > maxScore
        ) {
          return false;
        }
        return true;
      });

      const exportUnsubmitted = unsubmittedOperators.filter((op) => {
        if (filterDept && op.departemen !== filterDept) return false;
        if (filterNik && !op.nik.toLowerCase().includes(filterNik))
          return false;
        if (filterNama && !op.nama.toLowerCase().includes(filterNama))
          return false;
        return true;
      });

      const exportDeptSummary = filterDept
        ? departmentSummary.filter((d) => d.departemen === filterDept)
        : departmentSummary;

      const buffer = buildReportExportWorkbook({
        scope,
        submissions: exportSubmissions,
        departmentSummary: exportDeptSummary,
        unsubmittedOperators: exportUnsubmitted,
      });

      const today = new Date().toISOString().slice(0, 10);
      const deptSlug = filterDept ? `-${slugifyFilenamePart(filterDept)}` : "";
      const prefix =
        scope === "unsubmitted"
          ? "belum-isi-kuisioner"
          : scope === "submissions"
            ? "hasil-kuisioner"
            : "laporan-kuisioner";
      const filename = `${prefix}${deptSlug}-${today}.xlsx`;

      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    const payload: ReportPayload = {
      departments,
      department_summary: departmentSummary,
      unsubmitted_operators: unsubmittedOperators,
      submissions,
      totals: {
        total_operator: totalOp,
        sudah_isi: totalSudah,
        belum_isi: totalBelum,
        persentase_isi: totalPct,
        total_submissions: submissions.length,
      },
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("[admin/report] error:", err);
    const message = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
