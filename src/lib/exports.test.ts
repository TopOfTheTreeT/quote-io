import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BOM_EXPORT_COLUMNS,
  IO_EXPORT_COLUMNS,
  RFQ_EXPORT_COLUMNS,
  MARKER_EXPORT_COLUMNS,
} from "@/lib/export-columns";
import {
  buildBomExportRows,
  buildIoExportRows,
  buildRfqExportRows,
  bomCsv,
  ioCsv,
  rfqSnapshotToBomExport,
} from "@/lib/exports";
import { rfqLineEligible } from "@/lib/rfq-eligibility";
import { zipStore } from "@/lib/zip";
import { parseCatalogCsv } from "@/lib/catalog-import";
import { rfqLineSnapshot } from "@/lib/rfq-snapshot";
import { convertStepToGlb } from "@/lib/step-to-glb";
import { buildDemoCellGlb } from "@/lib/demo-cell";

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
    expect(RFQ_EXPORT_COLUMNS).toContain("Incoterms");
    expect(RFQ_EXPORT_COLUMNS).toContain("IncludedOnRFQ");
    expect(RFQ_EXPORT_COLUMNS.slice(0, BOM_EXPORT_COLUMNS.length)).toEqual([...BOM_EXPORT_COLUMNS]);
  });

  it("marker columns match the layout contract", () => {
    expect([...MARKER_EXPORT_COLUMNS]).toEqual([
      "ProjectName",
      "LayoutRevision",
      "SectionPath",
      "SectionId",
      "MarkerId",
      "Label",
      "X",
      "Y",
      "Z",
      "NormalX",
      "NormalY",
      "NormalZ",
      "PlacedBy",
      "PlacedAt",
    ]);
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
      incoterms: "FCA",
      scopeNotes: "Controls hardware only",
      included: [true],
    });
    expect(rfqRows[0].ProductName).toBe("QuoteIO");
    expect(rfqRows[0].Incoterms).toBe("FCA");
    expect(rfqRows[0].IncludedOnRFQ).toBe("Yes");
  });

  it("writes IncludedOnRFQ No for excluded RFQ rows", () => {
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
      quoteByDate: "",
      incoterms: "",
      scopeNotes: "",
      included: [false],
    });
    expect(rfqRows[0].IncludedOnRFQ).toBe("No");
  });

  it("keeps RFQ export values from the issue-time snapshot", () => {
    const snapshot = rfqLineSnapshot(
      {
        id: "bom-1",
        sectionId: "sec-nested",
        tag: "CONV1_VFD",
        quantity: 2,
        uom: "ea",
        notes: "issued qty",
        isCustom: false,
        customManufacturer: null,
        customMpn: null,
        customDescription: null,
        componentId: "cat-1",
        component: {
          id: "cat-1",
          manufacturer: "SEW-Eurodrive",
          mpn: "MDX91A",
          description: "VFD",
          listPrice: 640,
          leadTimeDays: 21,
          approvalStatus: "APPROVED",
        },
      },
      sections,
      true,
    );
    const rows = buildBomExportRows([rfqSnapshotToBomExport(snapshot)], sections);
    expect(snapshot.sectionPath).toBe("Conveyance / Infeed");
    expect(rows[0].Quantity).toBe(2);
    expect(rows[0].MPN).toBe("MDX91A");
    expect(rows[0].Notes).toBe("issued qty");
  });
});

describe("RFQ eligibility and packaging", () => {
  it("keeps included custom lines for engineers and viewers", () => {
    const line = {
      included: true,
      isCustom: true,
      approvalStatus: null,
    };
    expect(rfqLineEligible(line, "ENGINEER")).toBe(true);
    expect(rfqLineEligible(line, "VIEWER")).toBe(true);
  });

  it("keeps deprecated catalog lines off engineer RFQ exports", () => {
    const line = {
      included: true,
      isCustom: false,
      approvalStatus: "DEPRECATED",
    };
    expect(rfqLineEligible(line, "ENGINEER")).toBe(false);
    expect(rfqLineEligible(line, "ADMIN")).toBe(true);
  });

  it("writes a ZIP with the PK signature", () => {
    const zip = zipStore([{ name: "rfq.csv", data: "ProductName\r\nQuoteIO\r\n" }]);
    expect(zip.subarray(0, 2).toString()).toBe("PK");
  });
});

describe("catalog CSV import", () => {
  it("parses required catalog columns", () => {
    const parsed = parseCatalogCsv(
      "manufacturer,mpn,description,category,approvalStatus\nSICK,TEST-1,Photoeye,Digital input,APPROVED\n",
    );
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]?.mpn).toBe("TEST-1");
  });
});

describe("layout conversion", () => {
  it("converts a STEP cube to GLB", async () => {
    const step = readFileSync(path.join(process.cwd(), "testdata", "cube.stp"));
    const result = await convertStepToGlb(new Uint8Array(step));
    expect(result.units).toBe("mm");
    expect(result.glb.subarray(0, 4).toString()).toBe("glTF");
    expect(result.meshCount).toBeGreaterThan(0);
  });

  it("writes a demo cell GLB", () => {
    const glb = buildDemoCellGlb();
    expect(glb.subarray(0, 4).toString()).toBe("glTF");
  });
});
