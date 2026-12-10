const dateFormatter = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** Format an ISO timestamp as a stable, locale-independent calendar date. */
export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}
