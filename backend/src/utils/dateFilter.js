/**
 * Convert an ISO timestamp to local YYYY-MM-DD calendar string.
 */
function toLocalDateKey(isoOrDate) {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Shared date & range filter for orders, analytics, and report exports.
 */
function matchesDateFilter(dateIso, { range = 'all', date = '', startDate = '', endDate = '' } = {}) {
  const created = new Date(dateIso);
  if (Number.isNaN(created.getTime())) return false;

  const dayKey = toLocalDateKey(created);

  if (date && String(date).trim()) {
    return dayKey === String(date).trim();
  }

  if ((startDate && String(startDate).trim()) || (endDate && String(endDate).trim())) {
    const start = String(startDate || '').trim();
    const end = String(endDate || '').trim();
    if (start && dayKey < start) return false;
    if (end && dayKey > end) return false;
    return true;
  }

  if (!range || range === 'all') return true;
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  if (range === 'today') {
    return dayKey === toLocalDateKey(new Date());
  }
  if (range === '7d') return created.getTime() >= now - 7 * dayMs;
  if (range === '30d') return created.getTime() >= now - 30 * dayMs;
  return true;
}

module.exports = { toLocalDateKey, matchesDateFilter };
