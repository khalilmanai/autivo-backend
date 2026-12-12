export const MAINTENANCE_TYPE_VALUES = [
  'maintenance',
  'repair',
  'paint',
  'accident',
  'fuel',
  'document',
  'inspection',
  'modification',
  'tires',
  'battery',
  'electrical',
] as const;

export type MaintenanceType = (typeof MAINTENANCE_TYPE_VALUES)[number];

export const MAINTENANCE_TYPE_LABELS: Record<MaintenanceType, string> = {
  maintenance: 'Maintenance',
  repair: 'Repair',
  paint: 'Paint & body',
  accident: 'Accident',
  fuel: 'Fuel',
  document: 'Document',
  inspection: 'Inspection',
  modification: 'Modification',
  tires: 'Tires',
  battery: 'Battery',
  electrical: 'Electrical',
};
