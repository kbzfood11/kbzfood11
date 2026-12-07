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
  const presets: Array<{ key: AdminDateFilter['range']; label: string }> = [
    { key: 'all', label: 'All Time' },
    { key: 'today', label: 'Today' },
    { key: '7d', label: '7 Days' },
    { key: '30d', label: '30 Days' },
    { key: 'specific', label: 'Specific Date' },
    { key: 'custom', label: 'Custom Range' },
  ];

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
      <div className="pill-row">
        {presets.map((p) => (
          <button
            key={p.key}
            className={`pill ${value.range === p.key ? 'active' : ''}`}
            onClick={() => {
              if (p.key === 'specific') {
                onChange({
                  range: 'specific',
                  date: value.date || todayIso(0),
                  startDate: '',
                  endDate: '',
                });
              } else if (p.key === 'custom') {
                onChange({
                  range: 'custom',
                  date: '',
                  startDate: value.startDate || todayIso(-14),
                  endDate: value.endDate || todayIso(0),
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
            value={value.date}
            onChange={(e) => onChange({ ...value, date: e.target.value })}
          />
        </div>
      )}

      {value.range === 'custom' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input
            type="date"
            className="input"
            style={{ width: 155 }}
            value={value.startDate}
            onChange={(e) => onChange({ ...value, startDate: e.target.value })}
          />
          <span style={{ fontSize: 12, color: '#8E807B', fontWeight: 700 }}>to</span>
          <input
            type="date"
            className="input"
            style={{ width: 155 }}
            value={value.endDate}
            onChange={(e) => onChange({ ...value, endDate: e.target.value })}
          />
        </div>
      )}
    </div>
  );
};
