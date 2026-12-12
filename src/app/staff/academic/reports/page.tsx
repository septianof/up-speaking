"use client";

import React, { useState, useEffect, useMemo } from "react";
import useSWR from "swr";
import { Download, Printer, Search, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { exportReportsToExcel, ReportItem } from "@/lib/export/excel-generator";
import { exportReportsToPdf } from "@/lib/export/pdf-generator";
import { PlacementLevelName, TargetLevel } from "@/types/student";
import { fetcher } from "@/lib/fetcher";

export default function TutorReportsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFinalLevel, setSelectedFinalLevel] = useState<string>("ALL");
  const [selectedTargetLevel, setSelectedTargetLevel] = useState<"ALL" | TargetLevel>("ALL");

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // SWR: Otomatis cache-first dengan revalidasi fokus
  const { data, isLoading, isValidating, mutate } = useSWR<{ reports: ReportItem[] }>(
    "/api/academic/reports?level=ALL",
    fetcher,
    { revalidateOnFocus: true }
  );

  const reports = useMemo(() => data?.reports || [], [data]);

  // Reset pagination ke halaman 1 saat filter atau pencarian berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedFinalLevel, selectedTargetLevel]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const matchSearch =
        r.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.phoneNumber.includes(searchQuery);

      const matchFinalLevel =
        selectedFinalLevel === "ALL" ||
        (selectedFinalLevel === "NONE" && !r.assignedLevel) ||
        r.assignedLevel === selectedFinalLevel;

      const matchTargetLevel = selectedTargetLevel === "ALL" || r.targetLevel === selectedTargetLevel;

      return matchSearch && matchFinalLevel && matchTargetLevel;
    });
  }, [reports, searchQuery, selectedFinalLevel, selectedTargetLevel]);

  // Hitung total halaman dan data laporan terpaginasi
  const totalPages = Math.max(1, Math.ceil(filteredReports.length / itemsPerPage));
  const paginatedReports = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredReports.slice(start, start + itemsPerPage);
  }, [filteredReports, currentPage, itemsPerPage]);

  const stats = useMemo(() => {
    const evaluated = filteredReports.filter((s) => s.assignedLevel);
    const avgScore = evaluated.length
      ? Math.round(
          evaluated.reduce((acc, curr) => acc + (curr.scorePercentage || 0), 0) /
            evaluated.length
        )
      : 0;

    return {
      total: filteredReports.length,
      evaluatedCount: evaluated.length,
      avgPercent: avgScore,
    };
  }, [filteredReports]);

  const handleExportExcel = () => {
    const levelLabel = selectedTargetLevel === "ALL" ? "Semua_Jenjang" : selectedTargetLevel;
    exportReportsToExcel(filteredReports, {
      title: `Laporan Hasil Placement Test Siswa - ${selectedTargetLevel === "ALL" ? "Semua Jenjang" : selectedTargetLevel}`,
      filename: `Rekap_Placement_Test_${levelLabel}_${new Date().toISOString().slice(0, 10)}`,
    });
  };

  const handleExportPdf = () => {
    const levelLabel = selectedTargetLevel === "ALL" ? "Semua_Jenjang" : selectedTargetLevel;
    exportReportsToPdf(filteredReports, {
      title: `Laporan Hasil Placement Test Siswa - ${selectedTargetLevel === "ALL" ? "Semua Jenjang" : selectedTargetLevel}`,
      filename: `Rekap_Placement_Test_${levelLabel}_${new Date().toISOString().slice(0, 10)}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header and Export Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-2 border-b border-surface-border">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-text-primary">
            Laporan &amp; Rekapitulasi
          </h1>
          <p className="text-xs sm:text-sm text-text-muted mt-1">
            Rekapitulasi hasil placement test seluruh jenjang.
          </p>
        </div>

        {/* Action Bar Ekspor & Refresh */}
        <div className="flex items-center gap-2.5 flex-wrap">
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

          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={handleExportPdf}
            disabled={filteredReports.length === 0 || isLoading}
            className="gap-2 text-xs sm:text-sm"
          >
            <Printer className="h-4 w-4" />
            Export PDF
          </Button>

          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={handleExportExcel}
            disabled={filteredReports.length === 0 || isLoading}
            className="gap-2 text-xs sm:text-sm"
          >
            <Download className="h-4 w-4" />
            Export Excel
          </Button>
        </div>
      </div>

      {/* Mini Stats Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-surface-white border border-surface-border shadow-card">
          <p className="text-xs text-text-muted mb-0.5">Total Siswa Selesai Tes</p>
          <p className="text-2xl font-black text-text-primary">{stats.total}</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface-white border border-surface-border shadow-card">
          <p className="text-xs text-text-muted mb-0.5">Telah Difinalisasi</p>
          <p className="text-2xl font-black text-emerald-600">{stats.evaluatedCount}</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface-white border border-surface-border shadow-card">
          <p className="text-xs text-text-muted mb-0.5">Rata-rata Skor Terfinalisasi</p>
          <p className="text-2xl font-black text-primary-600">{stats.avgPercent}%</p>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Input
              type="text"
              placeholder="Cari nama siswa atau nomor telepon..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 text-xs sm:text-sm"
            />
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-text-muted pointer-events-none" />
          </div>

          <div>
            <select
              value={selectedTargetLevel}
              onChange={(e) => setSelectedTargetLevel(e.target.value as "ALL" | TargetLevel)}
              className="w-full rounded-xl border border-surface-border bg-surface-white px-3 py-2 text-xs sm:text-sm font-medium text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
            >
              <option value="ALL">Semua Jenjang</option>
              <option value="SD">SD</option>
              <option value="SMP">SMP</option>
              <option value="SMA">SMA</option>
              <option value="UMUM">Umum</option>
            </select>
          </div>

          <div>
            <select
              value={selectedFinalLevel}
              onChange={(e) => setSelectedFinalLevel(e.target.value)}
              className="w-full rounded-xl border border-surface-border bg-surface-white px-3 py-2 text-xs sm:text-sm font-medium text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
            >
              <option value="ALL">Semua Level Final</option>
              {(['New Star','novice','elementary','talented','super','intersection','Beginners','interchange','competent','Rookie','Movers','Flyers','Grammar','Speaking','Academic Speaking (Advance)','Basic Speaking','Academic Speaking (ESP)'] as PlacementLevelName[]).map((name) => <option key={name} value={name}>{name}</option>)}
              <option value="NONE">Menunggu Penilaian</option>
            </select>
          </div>
        </div>
      </div>

      {/* Report Table */}
      <div className="rounded-2xl bg-surface-white shadow-card border border-surface-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle/80 border-b border-surface-border text-xs font-bold text-text-muted uppercase tracking-wider">
                <th className="py-3.5 px-4 w-12 text-center whitespace-nowrap">No</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Nama Siswa</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Nomor HP</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">Jenjang</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">Skor</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">Level</th>
                <th className="py-3.5 px-4 text-center whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border text-xs sm:text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-text-muted">
                    <p className="font-medium">Memuat data rekap jenjang...</p>
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-text-muted">
                    <p className="font-semibold text-text-primary text-sm mb-1">Belum ada data pengerjaan siswa.</p>
                    <p className="text-xs text-text-muted">Rekapitulasi nilai dan status placement test akan terisi setelah siswa mengikuti tes.</p>
                  </td>
                </tr>
              ) : filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-text-muted">
                    <p className="font-medium text-sm">Tidak ada data siswa yang cocok dengan filter pencarian.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSelectedFinalLevel("ALL");
                        setSelectedTargetLevel("ALL");
                      }}
                      className="mt-2 text-xs text-primary-600 hover:underline font-semibold"
                    >
                      Reset Filter Pencarian
                    </button>
                  </td>
                </tr>
              ) : (
                paginatedReports.map((r, idx) => {
                  const rowNum = (currentPage - 1) * itemsPerPage + idx + 1;

                  return (
                    <tr key={r.studentId} className="hover:bg-surface-subtle/40 transition-colors">
                      <td className="py-3.5 px-4 text-center font-mono text-text-muted text-xs whitespace-nowrap">
                        {rowNum}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-text-primary whitespace-nowrap">
                        {r.fullName}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-text-secondary whitespace-nowrap">
                        {r.phoneNumber}
                      </td>
                      <td className="py-3.5 px-4 text-center text-text-secondary whitespace-nowrap">
                        {r.targetLevel}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className="font-bold text-primary-600">
                          {r.scorePercentage !== null && r.scorePercentage !== undefined
                            ? `${Math.round(r.scorePercentage)}%`
                            : "-"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {r.assignedLevel ? (
                          <Badge
                            variant="primary"
                            size="sm"
                          >
                            {r.assignedLevel}
                          </Badge>
                        ) : (
                          <span className="inline-flex items-center text-xs font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200 whitespace-nowrap">
                            Menunggu Penilaian
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className="text-xs font-medium text-text-muted whitespace-nowrap">
                          {r.sessionStatus === "FINALIZED"
                            ? "Selesai"
                            : "Perlu Dinilai"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="border-t border-surface-border bg-surface-white px-4">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredReports.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(limit) => {
              setItemsPerPage(limit);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>
    </div>
  );
}
