import { describe, expect, it } from "vitest";
import { BOM_EXPORT_COLUMNS, IO_EXPORT_COLUMNS, RFQ_EXPORT_COLUMNS } from "@/lib/export-columns";
import { buildBomExportRows, buildIoExportRows, buildRfqExportRows, bomCsv, ioCsv } from "@/lib/exports";

const sections = [
  { id: "sec-root-child", name: "Conveyance", parentId: null },
  { id: "sec-nested", name: "Infeed", parentId: "sec-root-child" },
];

describe("export column contracts (§8)", () => {
  it("BOM columns match the MVP contract", () => {
    expect([...BOM_EXPORT_COLUMNS]).toEqual([
      "SectionPath",
      "Tag",
      "Manufacturer",
      "MPN",
      "Description",
      "Quantity",
      "UOM",
      "CatalogId",
      "CustomLineFlag",
      "UnitPrice",
      "ExtendedPrice",
      "LeadTimeDays",
      "Notes",
    ]);
  });

  it("IO columns match the MVP contract", () => {
    expect([...IO_EXPORT_COLUMNS]).toEqual([
      "SectionPath",
      "IOTag",
      "Type",
      "Direction",
      "DataType",
      "Description",
      "DeviceAssigned",
      "DeviceTag",
      "DeviceMPN",
      "ChannelRef",
      "Notes",
    ]);
  });

  it("RFQ columns include QuoteIO header fields", () => {
    expect(RFQ_EXPORT_COLUMNS).toContain("ProductName");
    expect(RFQ_EXPORT_COLUMNS).toContain("IncludedOnRFQ");
    expect(RFQ_EXPORT_COLUMNS.slice(0, BOM_EXPORT_COLUMNS.length)).toEqual([...BOM_EXPORT_COLUMNS]);
  });
});

describe("export row mapping", () => {
  it("flags custom BOM lines and computes extended price", () => {
    const rows = buildBomExportRows(
      [
        {
          tag: "CONV1_VFD",
          quantity: 2,
          uom: "ea",
          notes: "infeed",
          isCustom: false,
          customManufacturer: null,
          customMpn: null,
          customDescription: null,
          sectionId: "sec-nested",
          component: {
            id: "cat-1",
            manufacturer: "Beckhoff",
            mpn: "AX5000",
            description: "Servo drive",
            listPrice: 100,
            leadTimeDays: 14,
          },
        },
        {
          tag: null,
          quantity: 1,
          uom: "ea",
          notes: null,
          isCustom: true,
          customManufacturer: "Shop",
          customMpn: "CUSTOM-1",
          customDescription: "Fabricated bracket",
          sectionId: "sec-root-child",
          component: null,
        },
      ],
      sections,
    );

    expect(rows[0].SectionPath).toBe("Conveyance / Infeed");
    expect(rows[0].CustomLineFlag).toBe("No");
    expect(rows[0].ExtendedPrice).toBe(200);
    expect(rows[1].CustomLineFlag).toBe("Yes");
    expect(rows[1].CatalogId).toBe("");
    expect(bomCsv(rows).split("\r\n")[0]).toBe(BOM_EXPORT_COLUMNS.join(","));
  });

  it("marks unassigned IO as DeviceAssigned=No and keeps the row", () => {
    const rows = buildIoExportRows(
      [
        {
          tag: "Gripper_Closed",
          type: "DI",
          direction: "INPUT",
          dataType: "BOOL",
          description: "Gripper closed prox",
          notes: null,
          channelRef: null,
          sectionId: "sec-root-child",
          bomLine: null,
        },
      ],
      sections,
    );
    expect(rows[0].DeviceAssigned).toBe("No");
    expect(rows[0].IOTag).toBe("Gripper_Closed");
    expect(ioCsv(rows)).toContain("No");
  });

  it("stamps RFQ rows with ProductName QuoteIO", () => {
    const bomRows = buildBomExportRows(
      [
        {
          tag: "RB01",
          quantity: 1,
          uom: "ea",
          notes: null,
          isCustom: false,
          customManufacturer: null,
          customMpn: null,
          customDescription: null,
          sectionId: "sec-root-child",
          component: {
            id: "cat-2",
            manufacturer: "FANUC",
            mpn: "M-10iD",
            description: "6-axis robot",
            listPrice: null,
            leadTimeDays: null,
          },
        },
      ],
      sections,
    );
    const rfqRows = buildRfqExportRows(bomRows, {
      vendorName: "Approved Integrator",
      projectName: "Cell 12",
      configurationName: "Config A — Beckhoff",
      rfqDate: "2026-12-26",
      requestedBy: "Taylor",
      quoteByDate: "2027-01-15",
      scopeNotes: "Controls hardware only",
      included: [true],
    });
    expect(rfqRows[0].ProductName).toBe("QuoteIO");
    expect(rfqRows[0].IncludedOnRFQ).toBe("Yes");
  });
});
