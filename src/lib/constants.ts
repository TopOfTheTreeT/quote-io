export const IO_TYPES = [
  "DI",
  "DO",
  "AI",
  "AO",
  "SAFETY_DI",
  "SAFETY_DO",
  "ETHERNET_IP",
  "PROFINET",
  "ROBOT_SIGNAL",
  "OTHER",
] as const;

export const IO_TYPE_LABELS: Record<(typeof IO_TYPES)[number], string> = {
  DI: "DI",
  DO: "DO",
  AI: "AI",
  AO: "AO",
  SAFETY_DI: "Safety DI",
  SAFETY_DO: "Safety DO",
  ETHERNET_IP: "EtherNet/IP device",
  PROFINET: "PROFINET device",
  ROBOT_SIGNAL: "Robot signal",
  OTHER: "Other",
};

export const IO_DIRECTIONS = ["INPUT", "OUTPUT", "BIDIRECTIONAL"] as const;

export const IO_DIRECTION_LABELS: Record<(typeof IO_DIRECTIONS)[number], string> = {
  INPUT: "Input",
  OUTPUT: "Output",
  BIDIRECTIONAL: "Bidirectional",
};

export const DATA_TYPES = ["BOOL", "INT", "REAL", "STRING"] as const;

export const PROJECT_STATUSES = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;
export const APPROVAL_STATUSES = ["DRAFT", "APPROVED", "DEPRECATED"] as const;
export const USER_ROLES = ["ADMIN", "ENGINEER", "VIEWER"] as const;

export const SESSION_COOKIE = "quoteio_session";
