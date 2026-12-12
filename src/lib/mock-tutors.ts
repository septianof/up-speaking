/**
 * Tipe data akun Akademik untuk UI manajemen staf.
 */
export interface TutorAccount {
  id: string;
  fullName: string;
  email: string;
  role: "ACADEMIC";
  evaluationCount?: number;
  isActive: boolean;
  isDeleted?: boolean;
  deletedAt?: string;
  createdAt: string;
}
