export const formatYear = (date: string) => String(new Date(date).getUTCFullYear());

export const formatRange = (start: string, end?: string) =>
  `${formatYear(start)} — ${end ? formatYear(end) : "Present"}`;
