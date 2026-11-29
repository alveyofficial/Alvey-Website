/**
 * Shared UserRole union type.
 */

export type UserRole = "guest" | "student" | "tutor" | "admin" | "staff" | "recruitment";

const VALID_ROLES = new Set<string>(["guest", "student", "tutor", "admin", "staff", "recruitment"]);

export function isValidRole(r: unknown): r is UserRole {
  return typeof r === "string" && VALID_ROLES.has(r);
}