export type StaffRole = "ADMIN" | "ACADEMIC";

export interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  role: StaffRole;
  /** Removed from the new Akademik role; retained for old local sessions until ROLE-003. */
  targetLevel?: "SD" | "SMP" | "SMA" | "UMUM";
}
