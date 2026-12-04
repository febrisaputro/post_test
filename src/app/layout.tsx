import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kuisioner Operator",
  description:
    "Sistem kuisioner pilihan ganda untuk operator dengan verifikasi NIK, penyimpanan database Supabase, dan evaluasi jawaban otomatis.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
