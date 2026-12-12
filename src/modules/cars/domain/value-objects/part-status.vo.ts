export const PART_STATUS_VALUES = [
  'original',
  'replaced',
  'serviced',
  'worn',
  'damaged',
] as const;

export type PartStatus = (typeof PART_STATUS_VALUES)[number];

export const VALID_PART_IDS = [
  'engine',
  'battery',
  'alternator',
  'radiator',
  'air-filter',
  'oil-filter',
  'belts',
  'transmission',
  'front-left-brake',
  'front-right-brake',
  'rear-left-brake',
  'rear-right-brake',
  'front-left-suspension',
  'front-right-suspension',
  'rear-left-suspension',
  'rear-right-suspension',
  'front-left-tire',
  'front-right-tire',
  'rear-left-tire',
  'rear-right-tire',
  'exhaust',
  'fuel-system',
  'cooling',
  'steering',
  'headlights',
  'tail-lights',
  'body-front',
  'body-rear',
  'interior',
  'electrical',
] as const;

export type ValidPartId = (typeof VALID_PART_IDS)[number];

export function isValidPartId(id: string): id is ValidPartId {
  return (VALID_PART_IDS as readonly string[]).includes(id);
}
