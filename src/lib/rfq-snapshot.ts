import { sectionPath } from "@/lib/section-path";

type SectionLite = { id: string; name: string; parentId: string | null };

export type BomLineForRfqSnapshot = {
  id: string;
  sectionId: string;
  tag: string | null;
  quantity: number;
  uom: string;
  notes: string | null;
  isCustom: boolean;
  customManufacturer: string | null;
  customMpn: string | null;
  customDescription: string | null;
  componentId: string | null;
  component: {
    id: string;
    manufacturer: string;
    mpn: string;
    description: string;
    listPrice: number | null;
    leadTimeDays: number | null;
    approvalStatus: string;
  } | null;
};

export function rfqLineSnapshot(
  line: BomLineForRfqSnapshot,
  sections: SectionLite[],
  included: boolean,
) {
  return {
    bomLineId: line.id,
    included,
    sectionPath: sectionPath(line.sectionId, sections),
    tag: line.tag,
    manufacturer: line.isCustom ? (line.customManufacturer ?? "") : (line.component?.manufacturer ?? ""),
    mpn: line.isCustom ? (line.customMpn ?? "") : (line.component?.mpn ?? ""),
    description: line.isCustom ? (line.customDescription ?? "") : (line.component?.description ?? ""),
    quantity: line.quantity,
    uom: line.uom,
    catalogId: line.component?.id ?? line.componentId,
    isCustom: line.isCustom,
    unitPrice: line.component?.listPrice ?? null,
    leadTimeDays: line.component?.leadTimeDays ?? null,
    notes: line.notes,
    approvalStatus: line.isCustom ? null : (line.component?.approvalStatus ?? null),
  };
}
