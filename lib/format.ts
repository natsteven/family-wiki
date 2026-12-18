// Dates are stored as midnight-ish UTC; format in UTC so they don't shift a
// day depending on the server's timezone.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(date: Date) {
  return dateFormat.format(date);
}
