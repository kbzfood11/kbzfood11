import React from 'react';
import { Platform, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../theme/tokens';

export type DateFilterMode = 'all' | 'specific' | 'range';
export type OrderSortMode = 'newest' | 'oldest' | 'amount_desc';

export interface DateFilterValue {
  mode: DateFilterMode;
  date: string;
  startDate: string;
  endDate: string;
  sort?: OrderSortMode;
}

export function getTodayKey(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const DateField: React.FC<{
  label: string;
  value: string;
  onChange: (val: string) => void;
}> = ({ label, value, onChange }) => {
  if (Platform.OS === 'web') {
    return (
      <View style={styles.fieldWrap}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {React.createElement('input', {
          type: 'date',
          value: value || '',
          onChange: (e: any) => onChange(e.target.value),
          style: {
            backgroundColor: COLORS.surface,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 10,
            padding: '8px 10px',
            fontSize: 12.5,
            color: COLORS.ink,
            fontFamily: 'inherit',
            outline: 'none',
            width: '100%',
            boxSizing: 'border-box',
          },
        })}
      </View>
    );
  }

  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.nativeInput}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={COLORS.inkMuted}
        value={value}
        onChangeText={onChange}
      />
    </View>
  );
};

export const DateRangeFilterBar: React.FC<{
  value: DateFilterValue;
  onChange: (next: DateFilterValue) => void;
  showSort?: boolean;
  hideAllOption?: boolean;
}> = ({ value, onChange, showSort = true, hideAllOption = false }) => {
  const setMode = (mode: DateFilterMode) => {
    if (mode === 'all') {
      onChange({ ...value, mode: 'all', date: '', startDate: '', endDate: '' });
    } else if (mode === 'specific') {
      onChange({
        ...value,
        mode: 'specific',
        date: value.date || getTodayKey(0),
        startDate: '',
        endDate: '',
      });
    } else {
      onChange({
        ...value,
        mode: 'range',
        date: '',
        startDate: value.startDate || getTodayKey(-7),
        endDate: value.endDate || getTodayKey(0),
      });
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.pillsRow}>
          {!hideAllOption && (
            <TouchableOpacity
              style={[styles.modePill, value.mode === 'all' && styles.modePillActive]}
              onPress={() => setMode('all')}
            >
              <Ionicons
                name="calendar-clear-outline"
                size={13}
                color={value.mode === 'all' ? COLORS.white : COLORS.inkSecondary}
              />
              <Text style={[styles.modeText, value.mode === 'all' && styles.modeTextActive]}>
                All Dates
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.modePill, value.mode === 'specific' && styles.modePillActive]}
            onPress={() => setMode('specific')}
          >
            <Ionicons
              name="today-outline"
              size={13}
              color={value.mode === 'specific' ? COLORS.white : COLORS.inkSecondary}
            />
            <Text style={[styles.modeText, value.mode === 'specific' && styles.modeTextActive]}>
              Specific Date
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modePill, value.mode === 'range' && styles.modePillActive]}
            onPress={() => setMode('range')}
          >
            <Ionicons
              name="calendar-outline"
              size={13}
              color={value.mode === 'range' ? COLORS.white : COLORS.inkSecondary}
            />
            <Text style={[styles.modeText, value.mode === 'range' && styles.modeTextActive]}>
              Date Range
            </Text>
          </TouchableOpacity>
        </View>

        {showSort && (
          <View style={styles.sortRow}>
            {[
              { key: 'newest', label: 'Newest' },
              { key: 'oldest', label: 'Oldest' },
              { key: 'amount_desc', label: 'High ₹' },
            ].map((s) => {
              const active = (value.sort || 'newest') === s.key;
              return (
                <TouchableOpacity
                  key={s.key}
                  style={[styles.sortPill, active && styles.sortPillActive]}
                  onPress={() => onChange({ ...value, sort: s.key as OrderSortMode })}
                >
                  <Text style={[styles.sortText, active && styles.sortTextActive]}>{s.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </View>

      {value.mode === 'specific' && (
        <View style={styles.inputsRow}>
          <DateField
            label="Select Date"
            value={value.date}
            onChange={(d) => onChange({ ...value, date: d })}
          />
          <View style={styles.quickPresets}>
            <TouchableOpacity
              style={styles.presetBtn}
              onPress={() => onChange({ ...value, date: getTodayKey(0) })}
            >
              <Text style={styles.presetText}>Today</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.presetBtn}
              onPress={() => onChange({ ...value, date: getTodayKey(-1) })}
            >
              <Text style={styles.presetText}>Yesterday</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {value.mode === 'range' && (
        <View style={styles.inputsRow}>
          <DateField
            label="From Date"
            value={value.startDate}
            onChange={(d) => onChange({ ...value, startDate: d })}
          />
          <DateField
            label="To Date"
            value={value.endDate}
            onChange={(d) => onChange({ ...value, endDate: d })}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modePillActive: {
    backgroundColor: COLORS.maroon,
    borderColor: COLORS.gold,
  },
  modeText: { fontSize: 11.5, fontWeight: '700', color: COLORS.inkSecondary },
  modeTextActive: { color: COLORS.white },
  sortRow: {
    flexDirection: 'row',
    gap: 5,
  },
  sortPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceMuted,
  },
  sortPillActive: {
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.gold,
  },
  sortText: { fontSize: 11, fontWeight: '700', color: COLORS.inkSecondary },
  sortTextActive: { color: COLORS.maroonDeep, fontWeight: '800' },
  inputsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    alignItems: 'flex-end',
  },
  fieldWrap: {
    flex: 1,
    minWidth: 135,
  },
  fieldLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.inkMuted,
    marginBottom: 4,
  },
  nativeInput: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12.5,
    color: COLORS.ink,
  },
  quickPresets: {
    flexDirection: 'row',
    gap: 6,
    paddingBottom: 2,
  },
  presetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.goldSoft,
    borderWidth: 1,
    borderColor: COLORS.goldBorder,
  },
  presetText: { fontSize: 11.5, fontWeight: '700', color: COLORS.maroon },
});
