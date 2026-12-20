const formatterCache = new Map();

export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== "string" || !timeZone.trim()) return false;

  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function getFormatter(timeZone) {
  if (!formatterCache.has(timeZone)) {
    formatterCache.set(
      timeZone,
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    );
  }
  return formatterCache.get(timeZone);
}

function getZonedParts(date, timeZone) {
  const parts = getFormatter(timeZone).formatToParts(date);
  const values = {};

  for (const { type, value } of parts) {
    if (type !== "literal") values[type] = Number(value);
  }

  return values;
}

function getTimeZoneOffsetMs(date, timeZone) {
  const parts = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );
  const wholeSeconds = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - wholeSeconds;
}

function zonedWallTimeToUtc(
  { year, month, day, hour, minute, second, millisecond },
  timeZone
) {
  const guess = Date.UTC(year, month - 1, day, hour, minute, second, millisecond);
  const firstOffset = getTimeZoneOffsetMs(new Date(guess), timeZone);
  let candidate = guess - firstOffset;

  // Re-evaluate the offset at the resolved instant so DST transitions land on
  // the intended local wall-clock time instead of a fixed 24h UTC offset.
  const secondOffset = getTimeZoneOffsetMs(new Date(candidate), timeZone);
  if (secondOffset !== firstOffset) {
    candidate = guess - secondOffset;
  }

  return new Date(candidate);
}

export function getDateKeyInTimeZone(date, timeZone = "UTC") {
  const source = date instanceof Date ? date : new Date(date);
  const safeTimeZone =
    timeZone && isValidTimeZone(timeZone) ? timeZone : "UTC";
  const parts = getZonedParts(source, safeTimeZone);

  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(
    parts.day
  ).padStart(2, "0")}`;
}

export function nextDailyDueAt(dueAt, timeZone = "UTC") {
  const source = dueAt instanceof Date ? dueAt : new Date(dueAt);
  const safeTimeZone =
    timeZone && isValidTimeZone(timeZone) ? timeZone : "UTC";

  const local = getZonedParts(source, safeTimeZone);
  const nextLocalDate = new Date(
    Date.UTC(local.year, local.month - 1, local.day + 1)
  );

  return zonedWallTimeToUtc(
    {
      year: nextLocalDate.getUTCFullYear(),
      month: nextLocalDate.getUTCMonth() + 1,
      day: nextLocalDate.getUTCDate(),
      hour: local.hour,
      minute: local.minute,
      second: local.second,
      millisecond: source.getUTCMilliseconds(),
    },
    safeTimeZone
  );
}
