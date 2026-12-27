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
  "ScopeNotes",
  "IncludedOnRFQ",
] as const;

export type BomExportRow = Record<(typeof BOM_EXPORT_COLUMNS)[number], string | number>;
export type IoExportRow = Record<(typeof IO_EXPORT_COLUMNS)[number], string | number>;
export type RfqExportRow = Record<(typeof RFQ_EXPORT_COLUMNS)[number], string | number>;
