"use client";

import React, { useState, useEffect, useMemo } from "react";
import useSWR from "swr";
import {
  GraduationCap,
  UserPlus,
  Search,
  Pencil,
  Trash2,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import { TutorRegisterModal } from "@/components/staff/TutorRegisterModal";
import { TutorAccount } from "@/lib/mock-tutors";
import { fetcher } from "@/lib/fetcher";

interface ApiTutor {
  id: string;
  fullName: string;
  email: string;
  role: "ACADEMIC";
  evaluationCount?: number;
  createdAt: string;
}

export default function AdminTutorsPage() {
  const [searchQuery, setSearchQuery] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [editTargetTutor, setEditTargetTutor] = useState<TutorAccount | null>(null);
  const [deleteTargetTutor, setDeleteTargetTutor] = useState<TutorAccount | null>(null);

  // SWR: Otomatis cache-first dengan revalidasi fokus
  const { data, isLoading, isValidating, mutate } = useSWR<{ tutors: ApiTutor[] }>(
    "/api/admin/academics",
    fetcher,
    { revalidateOnFocus: true }
  );

  const tutors = useMemo<TutorAccount[]>(() => {
    return ((data?.tutors || []) as ApiTutor[]).map((t: ApiTutor) => ({
      id: t.id,
      fullName: t.fullName,
      email: t.email,
      role: t.role,
      evaluationCount: t.evaluationCount || 0,
      createdAt: t.createdAt,
      isActive: true,
      isDeleted: false,
    }));
  }, [data]);

  // Reset pagination ke halaman 1 saat filter atau pencarian berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const filteredTutors = useMemo(() => {
    return tutors.filter((tut) => {
      const matchSearch =
        tut.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tut.email.toLowerCase().includes(searchQuery.toLowerCase());

      return matchSearch;
    });
  }, [tutors, searchQuery]);

  // Hitung total halaman dan data tutor terpaginasi
  const totalPages = Math.max(1, Math.ceil(filteredTutors.length / itemsPerPage));
  const paginatedTutors = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredTutors.slice(start, start + itemsPerPage);
  }, [filteredTutors, currentPage, itemsPerPage]);

  const handleDeleteConfirm = async () => {
    if (!deleteTargetTutor) return;
    try {
      const res = await fetch(`/api/admin/academics?id=${deleteTargetTutor.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDeleteTargetTutor(null);
        mutate();
      } else {
        const data = await res.json();
        alert(data.error || "Gagal menghapus akun pengajar.");
      }
    } catch {
      alert("Terjadi kendala jaringan saat menghapus akun pengajar.");
    }
  };

  const formatDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-2 border-b border-surface-border">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-text-primary">
            Kelola Akun Akademik
          </h1>
          <p className="text-xs sm:text-sm text-text-muted mt-1">
            Daftarkan dan kelola akun Akademik yang bertugas lintas jenjang.
          </p>
        </div>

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
            variant="primary"
            size="md"
            onClick={() => {
              setEditTargetTutor(null);
              setIsRegisterOpen(true);
            }}
            className="shrink-0 gap-2 text-xs sm:text-sm"
          >
            <UserPlus className="h-4 w-4" />
            Tambah Akun Akademik
          </Button>
        </div>
      </div>

      {/* Filter and Search */}
      <div>
        <div className="relative">
          <Input
            type="text"
            placeholder="Cari berdasarkan nama atau email Akademik..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 text-xs sm:text-sm"
          />
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-text-muted pointer-events-none" />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-surface-white shadow-card border border-surface-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle/80 border-b border-surface-border text-xs font-bold text-text-muted uppercase tracking-wider">
                <th className="py-3.5 px-4 w-12 text-center whitespace-nowrap">No</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Nama Akademik</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Email</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Peran</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Terdaftar</th>
                <th className="py-3.5 px-4 text-center w-28 whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border text-xs sm:text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-text-muted">
                    <p className="font-medium">Memuat data akun Akademik...</p>
                  </td>
                </tr>
              ) : tutors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-text-muted">
                    <GraduationCap className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    <p className="font-semibold text-text-primary text-sm mb-1">Belum ada akun Akademik terdaftar.</p>
                    <p className="text-xs text-text-muted mb-4">Daftarkan akun Akademik untuk mengelola tes lintas jenjang.</p>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setEditTargetTutor(null);
                        setIsRegisterOpen(true);
                      }}
                      className="gap-2"
                    >
                      <UserPlus className="h-4 w-4" />
                      Tambah Akun Akademik
                    </Button>
                  </td>
                </tr>
              ) : filteredTutors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-text-muted">
                    <GraduationCap className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    <p className="font-medium">Tidak ada akun Akademik yang cocok dengan pencarian.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                      }}
                      className="mt-2 text-xs text-primary-600 hover:underline font-semibold"
                    >
                      Reset Filter Pencarian
                    </button>
                  </td>
                </tr>
              ) : (
                paginatedTutors.map((tut, idx) => {
                  const rowNum = (currentPage - 1) * itemsPerPage + idx + 1;

                  return (
                    <tr key={tut.id} className="hover:bg-surface-subtle/40 transition-colors">
                      <td className="py-3.5 px-4 text-center font-mono text-text-muted text-xs whitespace-nowrap">
                        {rowNum}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-text-primary whitespace-nowrap">
                        {tut.fullName}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-text-secondary whitespace-nowrap">
                        {tut.email}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        Akademik
                      </td>
                      <td className="py-3.5 px-4 text-xs text-text-muted whitespace-nowrap">
                        {formatDate(tut.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Edit Tutor */}
                          <button
                            type="button"
                            onClick={() => setEditTargetTutor(tut)}
                            className="p-1.5 rounded-lg text-text-muted hover:text-indigo-600 hover:bg-indigo-50 border border-transparent hover:border-indigo-200 transition-colors"
                            title="Edit akun Akademik"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          {/* Hapus Tutor (Soft Delete) */}
                          <button
                            type="button"
                            onClick={() => setDeleteTargetTutor(tut)}
                            className="p-1.5 rounded-lg text-text-muted hover:text-accent-600 hover:bg-accent-50 border border-transparent hover:border-accent-200 transition-colors"
                            title="Hapus akun Akademik"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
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
            totalItems={filteredTutors.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(limit) => {
              setItemsPerPage(limit);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      {/* Modal Tambah / Edit Akademik */}
      <TutorRegisterModal
        isOpen={isRegisterOpen || Boolean(editTargetTutor)}
        initialTutor={editTargetTutor}
        onClose={() => {
          setIsRegisterOpen(false);
          setEditTargetTutor(null);
        }}
        onSuccess={() => mutate()}
      />

      {/* Modal Hapus Akun Akademik */}
      <Modal
        isOpen={Boolean(deleteTargetTutor)}
        onClose={() => setDeleteTargetTutor(null)}
        title="Hapus Akun Akademik"
        maxWidth="sm"
      >
        <div className="space-y-4 pt-1">
          <div className="p-3.5 rounded-xl bg-accent-50/70 border border-accent-200/80 text-xs text-accent-700 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-accent-700">
              <AlertTriangle className="h-4 w-4 shrink-0 text-accent-500" />
              <span>Perhatian</span>
            </div>
            <p className="leading-relaxed">
              Apakah Anda yakin ingin menghapus akun <strong>{deleteTargetTutor?.fullName}</strong>? Akun ini tidak akan dapat digunakan lagi untuk login ke sistem.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-surface-border">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setDeleteTargetTutor(null)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="accent"
              size="md"
              onClick={handleDeleteConfirm}
            >
              Hapus Akun
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
