import React from 'react';
import { Calendar } from 'lucide-react';

export interface AdminDateFilter {
  range: 'today' | '7d' | '30d' | 'all' | 'specific' | 'custom';
  date: string;
  startDate: string;
  endDate: string;
}

export function todayIso(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DateFilterStrip: React.FC<{
  value: AdminDateFilter;
  onChange: (next: AdminDateFilter) => void;
}> = ({ value, onChange }) => {
  const maxToday = todayIso(0);

  const presets: Array<{ key: AdminDateFilter['range']; label: string }> = [
    { key: 'all', label: 'All Time' },
    { key: 'today', label: 'Today' },
    { key: '7d', label: '7 Days' },
    { key: '30d', label: '30 Days' },
    { key: 'specific', label: 'Specific Date' },
    { key: 'custom', label: 'Custom Range' },
  ];

  const handleSpecificChange = (rawDate: string) => {
    if (!rawDate) return;
    const clamped = rawDate > maxToday ? maxToday : rawDate;
    onChange({ ...value, date: clamped });
  };

  const handleStartChange = (rawStart: string) => {
    if (!rawStart) return;
    const clampedStart = rawStart > maxToday ? maxToday : rawStart;
    const nextEnd = value.endDate && clampedStart > value.endDate ? clampedStart : value.endDate;
    onChange({ ...value, startDate: clampedStart, endDate: nextEnd });
  };

  const handleEndChange = (rawEnd: string) => {
    if (!rawEnd) return;
    const clampedEnd = rawEnd > maxToday ? maxToday : rawEnd;
    const nextStart =
      value.startDate && clampedEnd < value.startDate ? clampedEnd : value.startDate;
    onChange({ ...value, startDate: nextStart, endDate: clampedEnd });
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
      <div className="pill-row">
        {presets.map((p) => (
          <button
            key={p.key}
            className={`pill ${value.range === p.key ? 'active' : ''}`}
            onClick={() => {
              if (p.key === 'specific') {
                const initDate =
                  value.date && value.date <= maxToday ? value.date : maxToday;
                onChange({
                  range: 'specific',
                  date: initDate,
                  startDate: '',
                  endDate: '',
                });
              } else if (p.key === 'custom') {
                const initEnd =
                  value.endDate && value.endDate <= maxToday ? value.endDate : maxToday;
                const rawStart =
                  value.startDate && value.startDate <= maxToday ? value.startDate : todayIso(-14);
                const initStart = rawStart > initEnd ? initEnd : rawStart;
                onChange({
                  range: 'custom',
                  date: '',
                  startDate: initStart,
                  endDate: initEnd,
                });
              } else {
                onChange({ range: p.key, date: '', startDate: '', endDate: '' });
              }
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {value.range === 'specific' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Calendar size={15} color="#6B0F1A" />
          <input
            type="date"
            className="input"
            style={{ width: 165 }}
            max={maxToday}
            value={value.date}
            onChange={(e) => handleSpecificChange(e.target.value)}
          />
        </div>
      )}

      {value.range === 'custom' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <input
            type="date"
            className="input"
            style={{ width: 155 }}
            max={value.endDate && value.endDate <= maxToday ? value.endDate : maxToday}
            value={value.startDate}
            onChange={(e) => handleStartChange(e.target.value)}
          />
          <span style={{ fontSize: 12, color: '#8E807B', fontWeight: 700 }}>to</span>
          <input
            type="date"
            className="input"
            style={{ width: 155 }}
            min={value.startDate || undefined}
            max={maxToday}
            value={value.endDate}
            onChange={(e) => handleEndChange(e.target.value)}
          />
        </div>
      )}
    </div>
  );
};
