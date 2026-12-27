import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "../src/generated/prisma/client";
import { buildDemoCellGlb, DEMO_CELL_MARKERS } from "../src/lib/demo-cell";

const adapter = new PrismaBetterSqlite3({ url: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.sectionMarker.deleteMany();
  await prisma.layoutRevision.deleteMany();
  await prisma.rfqLine.deleteMany();
  await prisma.rfq.deleteMany();
  await prisma.ioPoint.deleteMany();
  await prisma.bomLine.deleteMany();
  await prisma.configuration.deleteMany();
  await prisma.section.updateMany({ data: { parentId: null } });
  await prisma.section.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.project.deleteMany();
  await prisma.componentVendorSku.deleteMany();
  await prisma.component.deleteMany();
  await prisma.componentCategory.updateMany({ data: { parentId: null } });
  await prisma.componentCategory.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.user.deleteMany();

  const password = await bcrypt.hash("QuoteIO-Demo-2026", 12);
  const admin = await prisma.user.create({
    data: {
      email: "admin@quoteio.local",
      name: "Alex Admin",
      passwordHash: password,
      role: "ADMIN",
    },
  });
  const engineer = await prisma.user.create({
    data: {
      email: "engineer@quoteio.local",
      name: "Casey Controls",
      passwordHash: password,
      role: "ENGINEER",
    },
  });
  await prisma.user.create({
    data: {
      email: "viewer@quoteio.local",
      name: "Riley Viewer",
      passwordHash: password,
      role: "VIEWER",
    },
  });

  const beckhoff = await prisma.vendor.create({
    data: { name: "Beckhoff Automation", contact: "Controls desk", email: "sales@beckhoff.example" },
  });
  const siemens = await prisma.vendor.create({
    data: { name: "Siemens Industry", contact: "Factory automation", email: "sales@siemens.example" },
  });
  const distributor = await prisma.vendor.create({
    data: { name: "Motion Industries", contact: "Branch 214", email: "quotes@motion.example" },
  });
  await prisma.vendor.create({
    data: { name: "Cell Integrator LLC", contact: "Estimating", email: "rfq@integrator.example" },
  });

  const plc = await prisma.componentCategory.create({ data: { name: "PLC", sortOrder: 1 } });
  const cpu = await prisma.componentCategory.create({
    data: { name: "CPU", parentId: plc.id, sortOrder: 1 },
  });
  const coupler = await prisma.componentCategory.create({
    data: { name: "Fieldbus coupler", parentId: plc.id, sortOrder: 2 },
  });
  const ioCat = await prisma.componentCategory.create({ data: { name: "IO", sortOrder: 2 } });
  const di = await prisma.componentCategory.create({
    data: { name: "Digital input", parentId: ioCat.id, sortOrder: 1 },
  });
  const dout = await prisma.componentCategory.create({
    data: { name: "Digital output", parentId: ioCat.id, sortOrder: 2 },
  });
  const drive = await prisma.componentCategory.create({ data: { name: "Drive", sortOrder: 3 } });
  const vfd = await prisma.componentCategory.create({
    data: { name: "VFD", parentId: drive.id, sortOrder: 1 },
  });
  const safety = await prisma.componentCategory.create({ data: { name: "Safety", sortOrder: 4 } });
  const relay = await prisma.componentCategory.create({
    data: { name: "Safety relay", parentId: safety.id, sortOrder: 1 },
  });
  const sensor = await prisma.componentCategory.create({ data: { name: "Sensor", sortOrder: 5 } });
  const inductive = await prisma.componentCategory.create({
    data: { name: "Inductive", parentId: sensor.id, sortOrder: 1 },
  });
  const robot = await prisma.componentCategory.create({ data: { name: "Robot", sortOrder: 6 } });
  const sixAxis = await prisma.componentCategory.create({
    data: { name: "6-axis", parentId: robot.id, sortOrder: 1 },
  });

  const components = await Promise.all(
    [
      {
        manufacturer: "Beckhoff",
        mpn: "CX5130-0125",
        description: "Embedded PC, Intel Atom, EtherCAT master",
        categoryId: cpu.id,
        listPrice: 1850,
        leadTimeDays: 21,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/cpu-embedded.jpg",
      },
      {
        manufacturer: "Beckhoff",
        mpn: "EK1100",
        description: "EtherCAT coupler",
        categoryId: coupler.id,
        listPrice: 210,
        leadTimeDays: 10,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/fieldbus-coupler.jpg",
      },
      {
        manufacturer: "Beckhoff",
        mpn: "EL1008",
        description: "8-channel digital input 24 V DC",
        categoryId: di.id,
        listPrice: 78,
        leadTimeDays: 7,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/digital-input.jpg",
      },
      {
        manufacturer: "Beckhoff",
        mpn: "EL2008",
        description: "8-channel digital output 24 V DC",
        categoryId: dout.id,
        listPrice: 86,
        leadTimeDays: 7,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/digital-output.jpg",
      },
      {
        manufacturer: "Beckhoff",
        mpn: "EL1904",
        description: "4-channel TwinSAFE digital input",
        categoryId: di.id,
        listPrice: 195,
        leadTimeDays: 14,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/safety-input.jpg",
      },
      {
        manufacturer: "Siemens",
        mpn: "6ES7511-1AK02-0AB0",
        description: "SIMATIC S7-1500 CPU 1511-1 PN",
        categoryId: cpu.id,
        listPrice: 1720,
        leadTimeDays: 28,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/cpu-embedded.jpg",
      },
      {
        manufacturer: "Siemens",
        mpn: "6ES7155-6AU01-0BN0",
        description: "ET 200SP IM 155-6 PN ST",
        categoryId: coupler.id,
        listPrice: 265,
        leadTimeDays: 14,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/fieldbus-coupler.jpg",
      },
      {
        manufacturer: "Siemens",
        mpn: "6ES7131-6BH01-0BA0",
        description: "ET 200SP DI 16x24VDC ST",
        categoryId: di.id,
        listPrice: 92,
        leadTimeDays: 10,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/digital-input.jpg",
      },
      {
        manufacturer: "Siemens",
        mpn: "6ES7132-6BH01-0BA0",
        description: "ET 200SP DQ 16x24VDC/0.5A ST",
        categoryId: dout.id,
        listPrice: 104,
        leadTimeDays: 10,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/digital-output.jpg",
      },
      {
        manufacturer: "SEW-Eurodrive",
        mpn: "MDX91A-0040-5E3-4",
        description: "Movidrive VFD 0.55 kW",
        categoryId: vfd.id,
        listPrice: 640,
        leadTimeDays: 18,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/vfd.jpg",
      },
      {
        manufacturer: "Pilz",
        mpn: "PNOZ s4 24VDC",
        description: "Safety relay, 3 n/o + 1 n/c",
        categoryId: relay.id,
        listPrice: 285,
        leadTimeDays: 12,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/safety-relay.jpg",
      },
      {
        manufacturer: "SICK",
        mpn: "IME12-04BPSZC0S",
        description: "Inductive proximity sensor M12",
        categoryId: inductive.id,
        listPrice: 62,
        leadTimeDays: 5,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/inductive-sensor.jpg",
      },
      {
        manufacturer: "FANUC",
        mpn: "M-10iD/12",
        description: "6-axis robot, 12 kg payload",
        categoryId: sixAxis.id,
        listPrice: 28500,
        leadTimeDays: 56,
        approvalStatus: "APPROVED" as const,
        imageUrl: "/library/robot-6axis.jpg",
      },
      {
        manufacturer: "Beckhoff",
        mpn: "EL1004",
        description: "4-channel digital input (legacy)",
        categoryId: di.id,
        listPrice: 54,
        leadTimeDays: 7,
        approvalStatus: "DEPRECATED" as const,
        imageUrl: "/library/digital-input.jpg",
      },
    ].map((component) =>
      prisma.component.create({
        data: { ...component, uom: "ea" },
      }),
    ),
  );

  const byMpn = Object.fromEntries(components.map((component) => [component.mpn, component]));

  await prisma.componentVendorSku.createMany({
    data: [
      { componentId: byMpn["CX5130-0125"].id, vendorId: beckhoff.id, sku: "CX5130-0125" },
      { componentId: byMpn["EK1100"].id, vendorId: beckhoff.id, sku: "EK1100" },
      { componentId: byMpn["6ES7511-1AK02-0AB0"].id, vendorId: siemens.id, sku: "6ES7511-1AK02-0AB0" },
      { componentId: byMpn["IME12-04BPSZC0S"].id, vendorId: distributor.id, sku: "SICK-IME12" },
    ],
  });

  const project = await prisma.project.create({
    data: {
      name: "Cell 12 — Pick from Infeed, Place to Rack",
      customer: "Northline Assembly",
      site: "Plant 2",
      description: "Robot cell picking from conveyor infeed and placing to a storage rack.",
      revisionLabel: "A",
      tags: "robot-cell,pick-place",
      status: "ACTIVE",
      createdById: engineer.id,
      members: {
        create: [
          { userId: engineer.id, role: "OWNER" },
          { userId: admin.id, role: "EDITOR" },
        ],
      },
    },
  });

  const sectionNames = [
    "Conveyance",
    "Robot",
    "Storage Rack",
    "Cell Guarding",
    "Electrical Panel",
  ];
  const sections = [];
  for (const [index, name] of sectionNames.entries()) {
    sections.push(
      await prisma.section.create({
        data: { projectId: project.id, name, sortOrder: index },
      }),
    );
  }
  const [conveyance, robotSec, rack, guarding, panel] = sections;

  const configA = await prisma.configuration.create({
    data: { projectId: project.id, name: "Config A — Beckhoff", isBaseline: true },
  });
  const configB = await prisma.configuration.create({
    data: { projectId: project.id, name: "Config B — Siemens", isBaseline: false },
  });

  const aCpu = await prisma.bomLine.create({
    data: {
      configurationId: configA.id,
      sectionId: panel.id,
      componentId: byMpn["CX5130-0125"].id,
      quantity: 1,
      tag: "PLC01",
    },
  });
  const aCoupler = await prisma.bomLine.create({
    data: {
      configurationId: configA.id,
      sectionId: panel.id,
      componentId: byMpn["EK1100"].id,
      quantity: 1,
      tag: "RIO01",
    },
  });
  const aDi = await prisma.bomLine.create({
    data: {
      configurationId: configA.id,
      sectionId: panel.id,
      componentId: byMpn["EL1008"].id,
      quantity: 2,
      tag: "DI01",
    },
  });
  await prisma.bomLine.create({
    data: {
      configurationId: configA.id,
      sectionId: panel.id,
      componentId: byMpn["EL2008"].id,
      quantity: 1,
      tag: "DO01",
    },
  });
  const aVfd = await prisma.bomLine.create({
    data: {
      configurationId: configA.id,
      sectionId: conveyance.id,
      componentId: byMpn["MDX91A-0040-5E3-4"].id,
      quantity: 1,
      tag: "CONV1_VFD",
    },
  });
  await prisma.bomLine.create({
    data: {
      configurationId: configA.id,
      sectionId: guarding.id,
      componentId: byMpn["PNOZ s4 24VDC"].id,
      quantity: 1,
      tag: "SR01",
    },
  });
  const aProx = await prisma.bomLine.create({
    data: {
      configurationId: configA.id,
      sectionId: conveyance.id,
      componentId: byMpn["IME12-04BPSZC0S"].id,
      quantity: 2,
      tag: "PRX_CONV",
    },
  });
  await prisma.bomLine.create({
    data: {
      configurationId: configA.id,
      sectionId: robotSec.id,
      componentId: byMpn["M-10iD/12"].id,
      quantity: 1,
      tag: "RB01",
    },
  });
  await prisma.bomLine.create({
    data: {
      configurationId: configA.id,
      sectionId: rack.id,
      isCustom: true,
      customManufacturer: "Shop",
      customMpn: "RACK-NEST-01",
      customDescription: "Machined rack nest plate",
      quantity: 4,
      tag: "NEST",
      notes: "Custom line — not in approved catalog",
    },
  });

  await prisma.bomLine.createMany({
    data: [
      {
        configurationId: configB.id,
        sectionId: panel.id,
        componentId: byMpn["6ES7511-1AK02-0AB0"].id,
        quantity: 1,
        tag: "PLC01",
      },
      {
        configurationId: configB.id,
        sectionId: panel.id,
        componentId: byMpn["6ES7155-6AU01-0BN0"].id,
        quantity: 1,
        tag: "RIO01",
      },
      {
        configurationId: configB.id,
        sectionId: panel.id,
        componentId: byMpn["6ES7131-6BH01-0BA0"].id,
        quantity: 1,
        tag: "DI01",
      },
      {
        configurationId: configB.id,
        sectionId: panel.id,
        componentId: byMpn["6ES7132-6BH01-0BA0"].id,
        quantity: 1,
        tag: "DO01",
      },
      {
        configurationId: configB.id,
        sectionId: conveyance.id,
        componentId: byMpn["MDX91A-0040-5E3-4"].id,
        quantity: 1,
        tag: "CONV1_VFD",
      },
      {
        configurationId: configB.id,
        sectionId: guarding.id,
        componentId: byMpn["PNOZ s4 24VDC"].id,
        quantity: 1,
        tag: "SR01",
      },
      {
        configurationId: configB.id,
        sectionId: robotSec.id,
        componentId: byMpn["M-10iD/12"].id,
        quantity: 1,
        tag: "RB01",
      },
    ],
  });

  await prisma.ioPoint.createMany({
    data: [
      {
        configurationId: configA.id,
        sectionId: robotSec.id,
        type: "DO",
        tag: "Close_Gripper",
        direction: "OUTPUT",
        dataType: "BOOL",
        description: "Close gripper valve",
      },
      {
        configurationId: configA.id,
        sectionId: robotSec.id,
        type: "DI",
        tag: "Gripper_Open",
        direction: "INPUT",
        dataType: "BOOL",
        description: "Gripper open prox",
      },
      {
        configurationId: configA.id,
        sectionId: robotSec.id,
        type: "DI",
        tag: "Gripper_Closed",
        direction: "INPUT",
        dataType: "BOOL",
        description: "Gripper closed prox",
        bomLineId: aDi.id,
        channelRef: "DI01.3",
      },
      {
        configurationId: configA.id,
        sectionId: conveyance.id,
        type: "DI",
        tag: "PartPresent_ConvPick",
        direction: "INPUT",
        dataType: "BOOL",
        description: "Part present at conveyor pick",
        bomLineId: aProx.id,
        channelRef: "PRX_CONV",
      },
      {
        configurationId: configA.id,
        sectionId: rack.id,
        type: "DI",
        tag: "RackSlot01_PartPresent",
        direction: "INPUT",
        dataType: "BOOL",
        description: "Rack slot 01 occupied",
      },
      {
        configurationId: configA.id,
        sectionId: conveyance.id,
        type: "DO",
        tag: "Conv1_Run",
        direction: "OUTPUT",
        dataType: "BOOL",
        bomLineId: aVfd.id,
        channelRef: "CONV1_VFD.RUN",
      },
      {
        configurationId: configB.id,
        sectionId: robotSec.id,
        type: "DO",
        tag: "Close_Gripper",
        direction: "OUTPUT",
        dataType: "BOOL",
      },
      {
        configurationId: configB.id,
        sectionId: robotSec.id,
        type: "DI",
        tag: "Gripper_Open",
        direction: "INPUT",
        dataType: "BOOL",
      },
      {
        configurationId: configB.id,
        sectionId: robotSec.id,
        type: "DI",
        tag: "Gripper_Closed",
        direction: "INPUT",
        dataType: "BOOL",
      },
      {
        configurationId: configB.id,
        sectionId: conveyance.id,
        type: "DI",
        tag: "PartPresent_ConvPick",
        direction: "INPUT",
        dataType: "BOOL",
      },
      {
        configurationId: configB.id,
        sectionId: rack.id,
        type: "DI",
        tag: "RackSlot01_PartPresent",
        direction: "INPUT",
        dataType: "BOOL",
      },
    ],
  });

  const layoutDir = path.join(process.cwd(), "uploads", "layouts", project.id, "1");
  await mkdir(layoutDir, { recursive: true });
  const glbPath = path.join(layoutDir, "layout.glb");
  const originalPath = path.join(layoutDir, "cell-12-demo.glb");
  const demoGlb = buildDemoCellGlb();
  await writeFile(glbPath, demoGlb);
  await writeFile(originalPath, demoGlb);
  const layout = await prisma.layoutRevision.create({
    data: {
      projectId: project.id,
      revision: 1,
      filename: "cell-12-demo.glb",
      originalPath,
      glbPath,
      status: "READY",
      units: "mm",
      notes: "Seeded simplified cell layout",
      uploadedById: engineer.id,
      isActive: true,
    },
  });
  const sectionByName = {
    Conveyance: conveyance,
    Robot: robotSec,
    "Storage Rack": rack,
    "Cell Guarding": guarding,
    "Electrical Panel": panel,
  };
  await prisma.sectionMarker.createMany({
    data: DEMO_CELL_MARKERS.map((marker) => ({
      layoutRevisionId: layout.id,
      sectionId: sectionByName[marker.section].id,
      x: marker.x,
      y: marker.y,
      z: marker.z,
      normalZ: 1,
      placedById: engineer.id,
    })),
  });

  void aCpu;
  void aCoupler;
  console.log("Seeded QuoteIO demo data.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
