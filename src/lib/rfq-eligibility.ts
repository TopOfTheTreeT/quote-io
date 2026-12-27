import { canOverrideApprovedCatalog } from "@/lib/rbac";
import type { UserRole } from "@/generated/prisma/client";

export function rfqLineEligible(
  line: {
    included: boolean;
    isCustom: boolean;
    approvalStatus: string | null;
  },
  role: UserRole,
) {
  if (!line.included) return false;
  if (line.isCustom) return true;
  if (line.approvalStatus === "APPROVED") return true;
  return canOverrideApprovedCatalog(role);
}
