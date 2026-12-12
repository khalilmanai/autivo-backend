export const FUEL_TYPE_VALUES = ['gasoline', 'diesel', 'electric', 'hybrid', 'flex_fuel'] as const;
export const CAR_STATUS_VALUES = ['active', 'maintenance', 'inactive'] as const;

export type FuelType = (typeof FUEL_TYPE_VALUES)[number];
export type CarStatus = (typeof CAR_STATUS_VALUES)[number];
