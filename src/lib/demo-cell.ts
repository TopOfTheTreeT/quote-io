import { boxMesh, meshesToGlb } from "@/lib/glb";

export const DEMO_CELL_MARKERS = [
  { section: "Conveyance", x: 0, y: 80, z: 420 },
  { section: "Robot", x: 1400, y: 80, z: 520 },
  { section: "Storage Rack", x: 2400, y: 80, z: 700 },
  { section: "Cell Guarding", x: 1200, y: 900, z: 80 },
  { section: "Electrical Panel", x: 1200, y: -700, z: 80 },
] as const;

export function buildDemoCellGlb() {
  return meshesToGlb([
    boxMesh("Floor", 1200, 0, 0, 3200, 2200, 40, [0.78, 0.76, 0.7]),
    boxMesh("Conveyor", 0, 0, 380, 1400, 360, 80, [0.35, 0.45, 0.55]),
    boxMesh("RobotBase", 1400, 0, 180, 420, 420, 280, [0.85, 0.45, 0.12]),
    boxMesh("RobotArm", 1400, 0, 620, 180, 180, 620, [0.9, 0.55, 0.18]),
    boxMesh("Rack", 2400, 0, 500, 700, 500, 920, [0.45, 0.5, 0.42]),
    boxMesh("GuardNorth", 1200, 1050, 500, 3200, 40, 1000, [0.2, 0.45, 0.55]),
    boxMesh("GuardSouth", 1200, -1050, 500, 3200, 40, 1000, [0.2, 0.45, 0.55]),
    boxMesh("Panel", 1200, -700, 700, 500, 180, 1400, [0.55, 0.55, 0.58]),
  ]);
}
