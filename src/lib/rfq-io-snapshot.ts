import { sectionPath } from "@/lib/section-path";

type SectionLite = { id: string; name: string; parentId: string | null };

export type IoPointForRfqSnapshot = {
  tag: string;
  type: string;
  direction: string;
  dataType: string | null;
  description: string | null;
  notes: string | null;
  channelRef: string | null;
  sectionId: string;
  bomLine: {
    tag: string | null;
    isCustom: boolean;
    customMpn: string | null;
    component: { mpn: string } | null;
  } | null;
};

export function rfqIoSnapshot(point: IoPointForRfqSnapshot, sections: SectionLite[]) {
  const assigned = Boolean(point.bomLine);
  const deviceMpn = point.bomLine
    ? point.bomLine.isCustom
      ? (point.bomLine.customMpn ?? "")
      : (point.bomLine.component?.mpn ?? "")
    : "";
  return {
    sectionPath: sectionPath(point.sectionId, sections),
    tag: point.tag,
    type: point.type,
    direction: point.direction,
    dataType: point.dataType,
    description: point.description,
    deviceAssigned: assigned,
    deviceTag: point.bomLine?.tag ?? null,
    deviceMpn: deviceMpn || null,
    channelRef: point.channelRef,
    notes: point.notes,
  };
}
