/**
 * Shared UserRole union type.
 */

export type UserRole =
  | "guest"
  | "student"
  | "tutor"
  | "admin"
  | "staff"
  | "recruitment"
  | "staff_recruitment";

const VALID_ROLES = new Set<string>([
  "guest",
  "student",
  "tutor",
  "admin",
  "staff",
  "recruitment",
  "staff_recruitment",
]);

export function isValidRole(r: unknown): r is UserRole {
  return typeof r === "string" && VALID_ROLES.has(r);
}