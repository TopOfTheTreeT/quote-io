import type { UserRole } from "@/generated/prisma/client";

export function canEditProjects(role: UserRole) {
  return role === "ADMIN" || role === "ENGINEER";
}

export function canAdminLibrary(role: UserRole) {
  return role === "ADMIN";
}

export function canAddCustomBomLine(role: UserRole) {
  return role === "ADMIN" || role === "ENGINEER";
}

export function canOverrideApprovedCatalog(role: UserRole) {
  return role === "ADMIN";
}
