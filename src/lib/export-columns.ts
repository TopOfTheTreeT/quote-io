export const BOM_EXPORT_COLUMNS = [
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
] as const;

export const IO_EXPORT_COLUMNS = [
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
] as const;

export const RFQ_EXPORT_COLUMNS = [
  ...BOM_EXPORT_COLUMNS,
  "ProductName",
  "VendorName",
  "ProjectName",
  "ConfigurationName",
  "RFQDate",
  "RequestedBy",
  "QuoteByDate",
  "Incoterms",
  "ScopeNotes",
  "IncludedOnRFQ",
] as const;

export const RFQ_VENDOR_EXPORT_COLUMNS = [
  "SectionPath",
  "Tag",
  "Manufacturer",
  "MPN",
  "Description",
  "Quantity",
  "UOM",
  "CustomLineFlag",
  "Notes",
  "ProductName",
  "VendorName",
  "ProjectName",
  "ConfigurationName",
  "RFQDate",
  "RequestedBy",
  "QuoteByDate",
  "Incoterms",
  "ScopeNotes",
] as const;

export const MARKER_EXPORT_COLUMNS = [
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
] as const;

export const COMPARE_EXPORT_COLUMNS = [
  "PartKey",
  "Change",
  "BaselineQty",
  "Configuration",
  "Quantity",
] as const;

export type BomExportRow = Record<(typeof BOM_EXPORT_COLUMNS)[number], string | number>;
export type IoExportRow = Record<(typeof IO_EXPORT_COLUMNS)[number], string | number>;
export type RfqExportRow = Record<(typeof RFQ_EXPORT_COLUMNS)[number], string | number>;
export type RfqVendorExportRow = Record<(typeof RFQ_VENDOR_EXPORT_COLUMNS)[number], string | number>;
export type MarkerExportRow = Record<(typeof MARKER_EXPORT_COLUMNS)[number], string | number>;
export type CompareExportRow = Record<(typeof COMPARE_EXPORT_COLUMNS)[number], string | number>;
