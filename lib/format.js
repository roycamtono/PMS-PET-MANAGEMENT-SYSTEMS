// Small date and money helpers (no extra libraries needed)

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function money(n) {
  const v = Number(n || 0);
  const [whole, dec] = Math.abs(v).toFixed(2).split('.');
  return `${v < 0 ? '-' : ''}RM ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${dec}`;
}

export function toDate(v) {
  if (v instanceof Date) return v;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split('-').map(Number);
    return new Date(y, m - 1, d); // plain dates are local, not UTC
  }
  return new Date(v);
}

export function fmtDate(v) {
  const d = toDate(v);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function fmtDateLong(v) {
  const d = toDate(v);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtTime(v) {
  const d = toDate(v);
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ap}`;
}

export function fmtDateTime(v) {
  return `${fmtDate(v)} · ${fmtTime(v)}`;
}

// YYYY-MM-DD in local time
export function dateKey(v = new Date()) {
  const d = toDate(v);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function startOfDay(v = new Date()) {
  const d = toDate(v);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(v, n) {
  const d = startOfDay(v);
  d.setDate(d.getDate() + n);
  return d;
}

export function startOfWeek(v = new Date()) {
  const d = startOfDay(v);
  const diff = (d.getDay() + 6) % 7; // Monday
  d.setDate(d.getDate() - diff);
  return d;
}

export function startOfMonth(v = new Date()) {
  const d = toDate(v);
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function sameDay(a, b) {
  return dateKey(a) === dateKey(b);
}

export function age(birth) {
  if (!birth) return '';
  const b = toDate(birth);
  const now = new Date();
  let months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
  if (now.getDate() < b.getDate()) months -= 1;
  if (months < 1) return 'Under 1 month';
  if (months < 12) return `${months} month${months > 1 ? 's' : ''}`;
  const y = Math.floor(months / 12);
  return `${y} year${y > 1 ? 's' : ''}`;
}

export function daysUntil(v) {
  return Math.round((startOfDay(v) - startOfDay(new Date())) / 86400000);
}

export function hoursBetween(a, b) {
  return Math.max(0, (toDate(b) - toDate(a)) / 3600000);
}

export function hoursText(h) {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return `${hh}h ${String(mm).padStart(2, '0')}m`;
}

export function firstName(name) {
  return (name || '').trim().split(/\s+/)[0] || 'there';
}

export function initials(name) {
  const parts = (name || '?').trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
}

export const STATUS = {
  requested: { label: 'Requested', tone: 'warn' },
  confirmed: { label: 'Confirmed', tone: 'info' },
  checked_in: { label: 'Checked in', tone: 'accent' },
  completed: { label: 'Completed', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'muted' },
  no_show: { label: 'No-show', tone: 'danger' },
  unpaid: { label: 'Unpaid', tone: 'warn' },
  paid: { label: 'Paid', tone: 'ok' },
  void: { label: 'Void', tone: 'muted' },
};

export function speciesIcon(species) {
  const s = (species || '').toLowerCase();
  if (s.includes('cat')) return '🐱';
  if (s.includes('dog')) return '🐶';
  if (s.includes('rabbit')) return '🐰';
  if (s.includes('bird')) return '🐦';
  if (s.includes('hamster')) return '🐹';
  if (s.includes('fish')) return '🐟';
  if (s.includes('turtle') || s.includes('tortoise')) return '🐢';
  return '🐾';
}
