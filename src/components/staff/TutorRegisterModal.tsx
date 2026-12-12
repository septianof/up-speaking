"use client";

import React, { useState, useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { TutorAccount } from "@/lib/mock-tutors";

interface TutorRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTutor?: TutorAccount | null;
  onSuccess?: (tutor: TutorAccount) => void;
}

const EMAIL_REGEX =
  /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.(com|net|org|edu|gov|mil|id|io|dev|app|ai|me|info|biz|co|co\.id|ac\.id|sch\.id|go\.id|or\.id|my\.id|web\.id|xyz)$/i;

function generateRandomTempPassword(): string {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$";
  let pass = "UpAcademic";
  for (let i = 0; i < 5; i++) {
    pass += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return pass;
}

export const TutorRegisterModal: React.FC<TutorRegisterModalProps> = ({
  isOpen,
  onClose,
  initialTutor = null,
  onSuccess,
}) => {
  const isEditing = Boolean(initialTutor);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [tempPassword, setTempPassword] = useState("");
  const [errors, setErrors] = useState<{ fullName?: string; email?: string; tempPassword?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialTutor) {
      setFullName(initialTutor.fullName);
      setEmail(initialTutor.email);
      setTempPassword(""); // Kosongkan saat edit karena opsional
    } else {
      setFullName("");
      setEmail("");
      setTempPassword(generateRandomTempPassword());
    }
    setErrors({});
    setFormError(null);
    setSuccessMessage(null);
  }, [initialTutor, isOpen]);

  const validate = (): boolean => {
    const newErrors: { fullName?: string; email?: string; tempPassword?: string } = {};

    if (!fullName.trim()) {
      newErrors.fullName = "Nama lengkap Akademik wajib diisi";
    } else if (fullName.trim().length < 3) {
      newErrors.fullName = "Nama lengkap minimal 3 karakter";
    }

    if (!email.trim()) {
      newErrors.email = "Email Akademik wajib diisi";
    } else if (!EMAIL_REGEX.test(email.trim())) {
      newErrors.email = "Format domain email tidak valid (gunakan .com, .id, dsb.)";
    }

    // Password hanya wajib saat tambah baru, atau jika diisi saat edit
    if (!isEditing && !tempPassword.trim()) {
      newErrors.tempPassword = "Password sementara wajib diisi";
    } else if (tempPassword && tempPassword.length < 6) {
      newErrors.tempPassword = "Password minimal 6 karakter";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setFormError(null);
    try {
      const url = "/api/admin/academics";
      const method = isEditing ? "PUT" : "POST";
      const bodyPayload = isEditing
        ? {
            id: initialTutor?.id,
            fullName: fullName.trim(),
            email: email.trim(),
            password: tempPassword ? tempPassword.trim() : undefined,
          }
        : {
            fullName: fullName.trim(),
            email: email.trim(),
            password: tempPassword,
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });

      const data = await res.json();

      if (!res.ok) {
        const errorMsg =
          data.error ||
          (isEditing ? "Gagal memperbarui akun Akademik." : "Gagal membuat akun Akademik.");
        if (errorMsg.toLowerCase().includes("email")) {
          setErrors({ email: errorMsg });
        } else {
          setFormError(errorMsg);
        }
        return;
      }

      setSuccessMessage(
        isEditing
          ? `Akun Akademik ${data.tutor.fullName} berhasil diperbarui!`
          : `Akun Akademik untuk ${data.tutor.fullName} berhasil dibuat!`
      );
      setTimeout(() => {
        setSuccessMessage(null);
        if (data.tutor) onSuccess?.(data.tutor);
        onClose();
      }, 1000);
    } catch {
      setFormError(
        isEditing
          ? "Terjadi kendala jaringan saat memperbarui data Akademik."
          : "Terjadi kendala jaringan saat mendaftarkan Akademik."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!isSubmitting) {
          setSuccessMessage(null);
          onClose();
        }
      }}
      title={isEditing ? "Edit Akun Akademik" : "Tambah Akun Akademik"}
      description={
        isEditing
          ? "Perbarui informasi akun Akademik."
          : "Daftarkan akun staf Akademik untuk placement test."
      }
      maxWidth="md"
    >
      {successMessage ? (
        <div className="py-6 flex flex-col items-center text-center">
          <div className="h-12 w-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-text-primary">{successMessage}</p>
          <p className="text-xs text-text-muted mt-1">
            Perubahan telah aktif dan staf Akademik dapat login melalui portal staf.
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-accent-50 border border-accent-200 text-accent-600 text-xs font-medium"
            >
              {formError}
            </div>
          )}
          {/* Nama Akademik */}
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              Nama lengkap <span className="text-accent-500">*</span>
            </label>
            <Input
              type="text"
              placeholder="Contoh: Sarah Angelina, M.Pd."
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
              }}
              error={errors.fullName}
              className="text-sm"
              autoFocus
            />
          </div>

          {/* Email Akademik */}
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              Email <span className="text-accent-500">*</span>
            </label>
            <Input
              type="email"
              placeholder="sarah.akademik@upspeaking.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              error={errors.email}
              className="text-sm"
            />
          </div>

          {/* Password Sementara */}
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              {isEditing ? "Ganti Password Baru (Opsional)" : (
                <>
                  Password sementara <span className="text-accent-500">*</span>{" "}
                  <span className="text-[11px] text-text-muted font-normal">— sampaikan ke staf Akademik</span>
                </>
              )}
            </label>
            <Input
              type="text"
              placeholder={isEditing ? "Kosongkan jika tidak ingin mengubah password" : "AcademicUp2026!"}
              value={tempPassword}
              onChange={(e) => {
                setTempPassword(e.target.value);
                if (errors.tempPassword) setErrors((prev) => ({ ...prev, tempPassword: undefined }));
              }}
              error={errors.tempPassword}
              className="text-sm font-mono"
            />
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-surface-border mt-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
            >
              {isEditing ? "Simpan Perubahan" : "Simpan Akun Akademik"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
