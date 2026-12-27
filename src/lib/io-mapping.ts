export const IO_CAPABLE_CATEGORY_NAMES = ["PLC", "IO", "Drive", "Safety", "Sensor", "Robot"] as const;

type CategoryLite = { id: string; name: string; parentId: string | null };

type BomLineLite = {
  isCustom: boolean;
  component: { categoryId: string } | null;
};

const INPUT_TYPES = new Set(["DI", "SAFETY_DI", "AI"]);
const OUTPUT_TYPES = new Set(["DO", "SAFETY_DO", "AO"]);

function categoryChain(categoryId: string | null | undefined, categories: CategoryLite[]) {
  const byId = new Map(categories.map((category) => [category.id, category]));
  const names: string[] = [];
  let current = categoryId ? byId.get(categoryId) : undefined;
  const guard = new Set<string>();
  while (current && !guard.has(current.id)) {
    guard.add(current.id);
    names.push(current.name);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return names;
}

export function isIoCapableDevice(line: BomLineLite, categories: CategoryLite[]) {
  if (line.isCustom) return true;
  const names = categoryChain(line.component?.categoryId, categories);
  return names.some((name) => (IO_CAPABLE_CATEGORY_NAMES as readonly string[]).includes(name));
}

export function ioMappingWarnings(input: {
  type: string;
  direction: string;
  bomLineId: string | null;
  channelRef: string | null;
  deviceCategoryNames: string[];
  occupied: Array<{ id: string; tag: string; bomLineId: string | null; channelRef: string | null }>;
  pointId?: string;
}) {
  const warnings: string[] = [];
  if (INPUT_TYPES.has(input.type) && input.direction === "OUTPUT") {
    warnings.push(`${input.type} is mapped with output direction`);
  }
  if (OUTPUT_TYPES.has(input.type) && input.direction === "INPUT") {
    warnings.push(`${input.type} is mapped with input direction`);
  }

  const names = input.deviceCategoryNames;
  if (input.bomLineId && names.length) {
    if (names.includes("Digital input") && OUTPUT_TYPES.has(input.type)) {
      warnings.push(`${input.type} is assigned to a digital input device`);
    }
    if (names.includes("Digital output") && INPUT_TYPES.has(input.type)) {
      warnings.push(`${input.type} is assigned to a digital output device`);
    }
    if (
      (names.includes("Inductive") || names.includes("Sensor")) &&
      OUTPUT_TYPES.has(input.type)
    ) {
      warnings.push(`${input.type} is assigned to a sensor`);
    }
    if (names.includes("Safety relay") && !input.type.startsWith("SAFETY_")) {
      warnings.push(`${input.type} is assigned to a safety relay`);
    }
  }

  const channel = input.channelRef?.trim().toLowerCase();
  if (input.bomLineId && channel) {
    const occupant = input.occupied.find(
      (point) =>
        point.id !== input.pointId &&
        point.bomLineId === input.bomLineId &&
        (point.channelRef ?? "").trim().toLowerCase() === channel,
    );
    if (occupant) {
      warnings.push(`Channel ${input.channelRef} is already used by ${occupant.tag}`);
    }
  }

  return warnings;
}

export function deviceCategoryNames(
  categoryId: string | null | undefined,
  categories: CategoryLite[],
) {
  return categoryChain(categoryId, categories);
}
