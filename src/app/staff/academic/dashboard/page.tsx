"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  Award,
  CheckCircle2,
  HelpCircle,
  FileSpreadsheet,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { getActiveStaff } from "@/lib/staff-session";
import { EvaluationModal } from "@/components/staff/EvaluationModal";
import { StudentRecord } from "@/lib/mock-data";
import { fetcher } from "@/lib/fetcher";

interface TutorDashboardResponse {
  metrics: {
    total: number;
    needEvaluation: number;
    finalized: number;
    inProgress: number;
  };
  pendingStudents: StudentRecord[];
}

export default function TutorDashboardPage() {
  const staff = getActiveStaff();

  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);

  const { data, isLoading, isValidating, mutate } = useSWR<TutorDashboardResponse>(
    "/api/academic/dashboard",
    fetcher,
    { revalidateOnFocus: true }
  );

  const metrics = useMemo(() => {
    return (
      data?.metrics || {
        total: 0,
        needEvaluation: 0,
        finalized: 0,
        inProgress: 0,
      }
    );
  }, [data]);

  const pendingStudents = data?.pendingStudents || [];

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-surface-border">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-text-primary">
            Dashboard Akademik
          </h1>
          <p className="text-xs sm:text-sm text-text-muted mt-1">
            Selamat datang, <strong>{staff?.fullName || "Akademik"}</strong>. Berikut ringkasan pengerjaan siswa seluruh jenjang.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => mutate()}
            disabled={isValidating}
            title="Segarkan data terbaru dari database"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-text-primary bg-surface-white border border-surface-border rounded-xl hover:bg-slate-50 transition shadow-sm disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 text-text-muted ${isValidating ? "animate-spin text-primary-500" : ""}`} />
            <span>{isValidating ? "Menyinkronkan..." : "Segarkan"}</span>
          </button>
        </div>
      </div>

      {/* Ringkasan seluruh jenjang */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Siswa Perlu Dinilai */}
        <div className="p-5 rounded-2xl bg-surface-white border border-surface-border shadow-card">
          <p className="text-xs text-text-muted mb-1">Perlu Dinilai</p>
          <p className="text-2xl sm:text-3xl font-black text-amber-600">{metrics.needEvaluation}</p>
          <p className="text-[11px] text-text-muted mt-1.5">Menunggu penetapan level</p>
        </div>

        {/* Siswa Selesai Dinilai */}
        <div className="p-5 rounded-2xl bg-surface-white border border-surface-border shadow-card">
          <p className="text-xs text-text-muted mb-1">Selesai Dinilai</p>
          <p className="text-2xl sm:text-3xl font-black text-emerald-600">{metrics.finalized}</p>
          <p className="text-[11px] text-text-muted mt-1.5">Level resmi telah diterbitkan</p>
        </div>

        {/* Total peserta */}
        <div className="p-5 rounded-2xl bg-surface-white border border-surface-border shadow-card">
          <p className="text-xs text-text-muted mb-1">Total Peserta</p>
          <p className="text-2xl sm:text-3xl font-black text-text-primary">{metrics.total}</p>
          <p className="text-[11px] text-text-muted mt-1.5">Peserta terdaftar seluruh jenjang</p>
        </div>
      </div>

      {/* Baris Tombol Aksi Cepat Tutor (Quick Actions) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* Penilaian Siswa */}
        <Link
          href="/staff/academic/evaluations"
          className="flex items-center gap-3.5 p-4 rounded-2xl bg-surface-white border border-surface-border hover:border-primary-200 hover:shadow-card transition-all text-left group"
        >
          <div className="h-10 w-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0 group-hover:bg-primary-500 group-hover:text-white transition-colors">
            <Award className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-sm font-bold text-text-primary">
              Penilaian Siswa
            </p>
            <p className="text-xs text-text-muted">Buka lembar pengerjaan siswa</p>
          </div>
        </Link>

        {/* Kelola Bank Soal */}
        <Link
          href="/staff/academic/questions"
          className="flex items-center gap-3.5 p-4 rounded-2xl bg-surface-white border border-surface-border hover:border-slate-300 hover:shadow-card transition-all text-left group"
        >
          <div className="h-10 w-10 rounded-xl bg-surface-subtle text-text-muted flex items-center justify-center shrink-0 group-hover:bg-slate-200 transition-colors">
            <HelpCircle className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-sm font-bold text-text-primary">
              Bank Soal
            </p>
            <p className="text-xs text-text-muted">Kurasi paket butir soal</p>
          </div>
        </Link>

        {/* Rekap & Laporan */}
        <Link
          href="/staff/academic/reports"
          className="flex items-center gap-3.5 p-4 rounded-2xl bg-surface-white border border-surface-border hover:border-slate-300 hover:shadow-card transition-all text-left group"
        >
          <div className="h-10 w-10 rounded-xl bg-surface-subtle text-text-muted flex items-center justify-center shrink-0 group-hover:bg-slate-200 transition-colors">
            <FileSpreadsheet className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-sm font-bold text-text-primary">
              Laporan &amp; Rekap
            </p>
            <p className="text-xs text-text-muted">Ekspor hasil placement test</p>
          </div>
        </Link>
      </div>

      {/* Tabel Menunggu Evaluasi */}
      <div className="rounded-2xl bg-surface-white shadow-card border border-surface-border overflow-hidden">
        <div className="p-5 flex items-center justify-between border-b border-surface-border">
          <div>
            <h2 className="text-base font-bold text-text-primary">Lembar Tes Perlu Dinilai Segera</h2>
            <p className="text-xs text-text-muted mt-0.5">Siswa yang telah mengumpulkan tes objektif dan menunggu keputusan level.</p>
          </div>
          <Link
            href="/staff/academic/evaluations"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-600 hover:text-primary-700 hover:underline"
          >
            Lihat Semua Antrean
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[500px] text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle/80 border-b border-surface-border text-xs font-bold text-text-muted uppercase tracking-wider">
                <th className="py-3 px-4 whitespace-nowrap">Nama Siswa</th>
                <th className="py-3 px-4 whitespace-nowrap">Nomor HP</th>
                <th className="py-3 px-4 text-center whitespace-nowrap">Jenjang</th>
                <th className="py-3 px-4 text-center whitespace-nowrap">Skor</th>
                <th className="py-3 px-4 text-center w-32 whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border text-xs sm:text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-text-muted">
                    <p className="font-medium text-xs">Memuat antrean evaluasi...</p>
                  </td>
                </tr>
              ) : pendingStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-text-muted">
                    <CheckCircle2 className="h-6 w-6 mx-auto mb-1 text-emerald-500 opacity-60" />
                    <p className="font-medium text-xs">
                      {metrics.total === 0
                        ? "Belum ada data pengerjaan siswa."
                        : "Semua lembar tes yang terkumpul telah selesai dievaluasi!"}
                    </p>
                  </td>
                </tr>
              ) : (
                pendingStudents.map((std) => {
                  const scorePercent = Math.round(
                    ((std.score || 0) / (std.totalQuestions || 10)) * 100
                  );

                  return (
                    <tr key={std.id} className="hover:bg-surface-subtle/30 transition-colors">
                      <td className="py-3 px-4 font-semibold text-text-primary whitespace-nowrap">
                        {std.fullName}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-text-secondary whitespace-nowrap">
                        {std.phone}
                      </td>
                      <td className="py-3 px-4 text-center text-text-secondary whitespace-nowrap">
                        {std.targetLevel}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-primary-600 whitespace-nowrap">
                        {std.score || 0}/{std.totalQuestions || 10} ({scorePercent}%)
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(std)}
                          className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-primary-500 text-white hover:bg-primary-600 transition-colors shadow-sm whitespace-nowrap"
                        >
                          Evaluasi
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Evaluasi */}
      <EvaluationModal
        isOpen={Boolean(selectedStudent)}
        student={selectedStudent}
        onClose={() => setSelectedStudent(null)}
        onSuccess={() => mutate()}
      />
    </div>
  );
}
