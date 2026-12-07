export interface EmployeeIdentity {
  app_metadata?: Record<string, unknown>;
}

export function isAdministrator(user: EmployeeIdentity | null | undefined): boolean {
  return user?.app_metadata?.crm_role === "administrator";
}
