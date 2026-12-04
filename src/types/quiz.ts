export type AnswerOption = "A" | "B" | "C" | "D";
export type CorrectAnswerValue = AnswerOption | "SURVEI";

export interface OperatorRecord {
  id: string;
  nik: string;
  nama: string;
  departemen: string;
  jabatan?: string;
  is_active: boolean;
  created_at?: string;
}

/** Pertanyaan yang dikirim ke browser operator (TANPA correct_answer!) */
export interface PublicQuestion {
  id: string;
  order_no: number;
  focus_section: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
}

/** Pertanyaan lengkap untuk server & halaman Admin */
export interface AdminQuestion extends PublicQuestion {
  correct_answer: CorrectAnswerValue;
  created_at?: string;
}

export interface SubmissionAnswerResult {
  question_id: string | null;
  order_no: number;
  focus_section: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  selected_answer: AnswerOption | null;
  correct_answer: CorrectAnswerValue;
  is_correct: boolean;
}

export interface SectionScoreSummary {
  focus_section: string;
  total_questions: number;
  correct_count: number;
  wrong_count: number;
  score_percent: number;
}

export interface SubmissionResult {
  submission_id: string;
  nik: string;
  operator_name: string;
  departemen: string;
  total_questions: number;
  correct_count: number;
  wrong_count: number;
  unanswered_count?: number;
  score_percent: number;
  is_timeout?: boolean;
  submitted_at: string;
  section_scores: SectionScoreSummary[];
  details: SubmissionAnswerResult[];
}

export interface SubmissionSummary {
  id: string;
  nik: string;
  operator_name: string;
  departemen: string;
  jabatan?: string;
  total_questions: number;
  correct_count: number;
  wrong_count: number;
  score_percent: number;
  is_timeout?: boolean;
  submitted_at: string;
}

export interface DepartmentReportSummary {
  departemen: string;
  total_operator: number;
  sudah_isi: number;
  belum_isi: number;
  persentase_isi: number;
  avg_score: number | null;
}

export interface UnsubmittedOperator {
  id: string;
  nik: string;
  nama: string;
  departemen: string;
  jabatan: string;
}

export interface ReportPayload {
  departments: string[];
  department_summary: DepartmentReportSummary[];
  unsubmitted_operators: UnsubmittedOperator[];
  submissions: SubmissionSummary[];
  totals: {
    total_operator: number;
    sudah_isi: number;
    belum_isi: number;
    persentase_isi: number;
    total_submissions: number;
  };
}
