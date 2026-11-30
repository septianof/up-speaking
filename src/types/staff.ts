export type TutorRole = "TUTOR_SD" | "TUTOR_SMP" | "TUTOR_SMA" | "TUTOR_UMUM";
export type StaffRole = "ADMIN" | TutorRole;

export interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
  targetLevel?: "SD" | "SMP" | "SMA" | "UMUM";
}
