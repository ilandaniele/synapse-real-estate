export const SUNRISE_HOUR = 6.5;
export const SUNSET_HOUR = 19.5;
export const DEFAULT_HOUR = 11;
export const HOURS_IN_DAY = 24;

export const normalizeHour = (hour: number): number => ((hour % HOURS_IN_DAY) + HOURS_IN_DAY) % HOURS_IN_DAY;

export const isNightHour = (hour: number): boolean => {
  const h = normalizeHour(hour);
  return h < SUNRISE_HOUR || h > SUNSET_HOUR;
};

export const formatHour = (hour: number): string => `${String(Math.floor(normalizeHour(hour))).padStart(2, "0")}:00`;
