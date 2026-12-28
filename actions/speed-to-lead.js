/**
 * Measures how fast a lead was answered, counting from when the team was open.
 *
 * Inputs:  created_at, first_touch_at (milliseconds or ISO), time_zone (such as America/New_York)
 * Outputs: clock_started_at, minutes_to_first_touch, met_target
 *
 * The usual approach subtracts nights and weekends from every calculation. Here the start
 * time is moved forward once, to the next opening, and everything after is plain subtraction.
 */
const OPEN_HOUR = 8;
const CLOSE_HOUR = 17;
const TARGET_MINUTES = 30;
const MINUTE = 60_000;

function toMs(value) {
  if (value === undefined || value === null || value === '') return null;
  const ms = /^\d+$/.test(String(value)) ? Number(value) : Date.parse(value);
  if (Number.isNaN(ms)) throw new Error(`Not a date: ${value}`);
  return ms;
}

function localParts(ms, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', weekday: 'short', year: 'numeric', month: 'numeric',
    day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(ms);
  const get = (type) => parts.find((p) => p.type === type).value;
  return {
    weekday: get('weekday'), year: +get('year'), month: +get('month'), day: +get('day'),
    hour: +get('hour'), minute: +get('minute'), second: +get('second'),
  };
}

/** The exact moment a local clock shows this date and hour. Correct across clock changes. */
function localToUtc(year, month, day, hour, timeZone) {
  const wanted = Date.UTC(year, month - 1, day, hour);
  let guess = wanted;
  for (let i = 0; i < 2; i += 1) {
    const p = localParts(guess, timeZone);
    guess += wanted - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  }
  return guess;
}

function clockStart(createdMs, timeZone) {
  const now = localParts(createdMs, timeZone);
  const weekend = (day) => day === 'Sat' || day === 'Sun';
  if (!weekend(now.weekday) && now.hour >= OPEN_HOUR && now.hour < CLOSE_HOUR) return createdMs;
  let ahead = now.hour < OPEN_HOUR ? 0 : 1;
  for (;;) {
    const opening = localToUtc(now.year, now.month, now.day + ahead, OPEN_HOUR, timeZone);
    if (!weekend(localParts(opening, timeZone).weekday)) return opening;
    ahead += 1;
  }
}

function measure({ created_at: createdAt, first_touch_at: firstTouchAt, time_zone: timeZone }) {
  const created = toMs(createdAt);
  if (created === null) throw new Error('created_at is required');
  const start = clockStart(created, timeZone || 'America/New_York');
  const touched = toMs(firstTouchAt);
  if (touched === null || touched < created) {
    return { clock_started_at: start, minutes_to_first_touch: null, met_target: null };
  }
  // Someone who answers before opening gets zero, not a negative number.
  const minutes = Math.max(0, Math.round((touched - start) / MINUTE));
  return {
    clock_started_at: start,
    minutes_to_first_touch: minutes,
    met_target: touched - start <= TARGET_MINUTES * MINUTE,
  };
}

exports.main = async (event, callback) => {
  callback({ outputFields: measure(event.inputFields) });
};
exports.measure = measure;
