import { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { CalendarOff, Clock, Plus, X } from 'lucide-react-native';
import { colors } from '../data';
import {
  isValidIsoDateString,
  minutesToPickerDate,
  minutesToTimeLabel,
  pickerDateToMinutes,
  WEEKDAY_OPTIONS,
  type DateExclusionDraft,
  type WeeklyAvailabilityWindow,
} from '../lib/assistantApplicationValidation';

type WeeklyAvailabilityEditorProps = {
  windows: WeeklyAvailabilityWindow[];
  onChangeWindows: (next: WeeklyAvailabilityWindow[]) => void;
  exclusions?: DateExclusionDraft[];
  onChangeExclusions?: (next: DateExclusionDraft[]) => void;
  showExclusions?: boolean;
  showExclusionReason?: boolean;
};

type ActivePicker = {
  index: number;
  field: 'start_minute' | 'end_minute';
  value: Date;
};

export default function WeeklyAvailabilityEditor({
  windows,
  onChangeWindows,
  exclusions = [],
  onChangeExclusions,
  showExclusions = true,
  showExclusionReason = true,
}: WeeklyAvailabilityEditorProps) {
  const [activePicker, setActivePicker] = useState<ActivePicker | null>(null);
  const [newExclusionDate, setNewExclusionDate] = useState('');
  const [newExclusionReason, setNewExclusionReason] = useState('');
  const [exclusionError, setExclusionError] = useState<string | null>(null);

  const toggleDay = (dayOfWeek: number) => {
    void Haptics.selectionAsync();
    if (windows.some(entry => entry.day_of_week === dayOfWeek)) {
      onChangeWindows(windows.filter((entry) => entry.day_of_week !== dayOfWeek));
    } else {
      onChangeWindows([
        ...windows,
        { day_of_week: dayOfWeek, start_minute: 540, end_minute: 1080 },
      ]);
    }
  };

  const applyTimeChange = (
    index: number,
    field: 'start_minute' | 'end_minute',
    selectedDate: Date,
  ) => {
    const pickedMinutes = pickerDateToMinutes(selectedDate, field === 'end_minute');
    onChangeWindows(
      windows.map((entry, entryIndex) => {
        if (entryIndex !== index) return entry;
        if (field === 'start_minute') {
          const safeStart = Math.min(pickedMinutes, 1410);
          const safeEnd = entry.end_minute > safeStart ? entry.end_minute : Math.min(1440, safeStart + 60);
          return { ...entry, start_minute: safeStart, end_minute: safeEnd };
        }
        const safeEnd = Math.max(pickedMinutes, 30);
        const safeStart = entry.start_minute < safeEnd ? entry.start_minute : Math.max(0, safeEnd - 60);
        return { ...entry, start_minute: safeStart, end_minute: safeEnd };
      }),
    );
  };

  const openTimePicker = (index: number, field: 'start_minute' | 'end_minute') => {
    const existing = windows[index];
    if (!existing) return;
    void Haptics.selectionAsync();

    const currentMinutes = existing[field] === 1440 ? 1410 : existing[field];
    setActivePicker({
      index,
      field,
      value: minutesToPickerDate(currentMinutes),
    });
  };

  const handleNativePickerChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (!activePicker) return;

    if (Platform.OS === 'android') {
      const target = activePicker;
      setActivePicker(null);
      if (event.type === 'set' && selectedDate) {
        applyTimeChange(target.index, target.field, selectedDate);
      }
      return;
    }

    if (selectedDate) {
      setActivePicker((prev) => (prev ? { ...prev, value: selectedDate } : null));
    }
  };

  const handleConfirmIosPicker = () => {
    if (!activePicker) return;
    applyTimeChange(activePicker.index, activePicker.field, activePicker.value);
    setActivePicker(null);
  };

  const handleAddExclusion = () => {
    if (!onChangeExclusions) return;
    const trimmed = newExclusionDate.trim();
    if (!isValidIsoDateString(trimmed)) {
      setExclusionError('Enter a valid date in YYYY-MM-DD format (e.g. 2026-12-25).');
      return;
    }
    if (exclusions.some((item) => item.excluded_date === trimmed)) {
      setExclusionError('That date is already excluded.');
      return;
    }
    void Haptics.selectionAsync();
    setExclusionError(null);
    const reason = newExclusionReason.trim();
    const next = [
      ...exclusions,
      { excluded_date: trimmed, ...(reason ? { reason } : {}) },
    ].sort((a, b) => a.excluded_date.localeCompare(b.excluded_date));
    onChangeExclusions(next);
    setNewExclusionDate('');
    setNewExclusionReason('');
  };

  const handleRemoveExclusion = (dateStr: string) => {
    if (!onChangeExclusions) return;
    void Haptics.selectionAsync();
    onChangeExclusions(exclusions.filter((item) => item.excluded_date !== dateStr));
  };

  return (
    <View style={styles.container}>
      <View style={styles.daysList}>
        {WEEKDAY_OPTIONS.map(({ dayOfWeek, short, label }) => {
          const ranges = windows.flatMap((entry, index) =>
            entry.day_of_week === dayOfWeek ? [{ entry, index }] : [],
          );
          const enabled = ranges.length > 0;
          return (
            <View key={dayOfWeek} style={[styles.dayRow, !enabled && styles.dayRowOff]}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={`${label} availability`}
                accessibilityState={{ checked: enabled }}
                onPress={() => toggleDay(dayOfWeek)}
                style={({ pressed }) => [
                  styles.dayToggle,
                  enabled && styles.dayToggleActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.dayToggleText, enabled && styles.dayToggleTextActive]}>
                  {short}
                </Text>
              </Pressable>

              {enabled ? (
                <View style={styles.ranges}>
                  {ranges.map(({ entry, index }) => (
                    <View key={index} style={styles.timeRangeRow}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${label} start time ${minutesToTimeLabel(entry.start_minute)}`}
                        onPress={() => openTimePicker(index, 'start_minute')}
                        style={({ pressed }) => [styles.timePill, pressed && styles.pressed]}
                      >
                        <Clock size={13} color={colors.blue} strokeWidth={2} />
                        <Text style={styles.timePillText}>
                          {minutesToTimeLabel(entry.start_minute)}
                        </Text>
                      </Pressable>
                      <Text style={styles.timeDash}>–</Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${label} end time ${minutesToTimeLabel(entry.end_minute)}`}
                        onPress={() => openTimePicker(index, 'end_minute')}
                        style={({ pressed }) => [styles.timePill, pressed && styles.pressed]}
                      >
                        <Clock size={13} color={colors.blue} strokeWidth={2} />
                        <Text style={styles.timePillText}>
                          {minutesToTimeLabel(entry.end_minute)}
                        </Text>
                      </Pressable>
                      <Text style={styles.kstLabel}>KST</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.offLabel}>Unavailable</Text>
              )}
            </View>
          );
        })}
      </View>

      {showExclusions && onChangeExclusions ? (
        <View style={styles.exclusionsBlock}>
          <View style={styles.exclusionHeader}>
            <CalendarOff size={15} color={colors.blue} strokeWidth={2} />
            <Text style={styles.exclusionTitle}>Date exclusions (optional)</Text>
          </View>
          <Text style={styles.exclusionHint}>
            Block specific dates you cannot take bookings (e.g. holidays or exams).
          </Text>

          <View style={styles.exclusionInputRow}>
            <TextInput
              value={newExclusionDate}
              onChangeText={(text) => {
                setNewExclusionDate(text);
                if (exclusionError) setExclusionError(null);
              }}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
              style={[styles.input, styles.dateInput]}
            />
            {showExclusionReason && <TextInput
              value={newExclusionReason}
              onChangeText={setNewExclusionReason}
              placeholder="Reason (optional)"
              placeholderTextColor={colors.muted}
              style={[styles.input, styles.reasonInput]}
            />}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add excluded date"
              onPress={handleAddExclusion}
              style={({ pressed }) => [styles.addExclusionBtn, pressed && styles.pressed]}
            >
              <Plus size={16} color={colors.white} strokeWidth={2.4} />
            </Pressable>
          </View>

          {exclusionError ? <Text style={styles.errorText}>{exclusionError}</Text> : null}

          {exclusions.length > 0 ? (
            <View style={styles.exclusionChips}>
              {exclusions.map((item) => (
                <View key={item.excluded_date} style={styles.exclusionChip}>
                  <Text style={styles.exclusionChipText}>
                    {item.excluded_date}
                    {item.reason ? ` · ${item.reason}` : ''}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove excluded date ${item.excluded_date}`}
                    onPress={() => handleRemoveExclusion(item.excluded_date)}
                    hitSlop={6}
                  >
                    <X size={13} color={colors.navy} strokeWidth={2.4} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {activePicker && Platform.OS === 'android' ? (
        <DateTimePicker
          value={activePicker.value}
          mode="time"
          is24Hour
          minuteInterval={30}
          onChange={handleNativePickerChange}
        />
      ) : null}

      {activePicker && Platform.OS === 'web' ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setActivePicker(null)}
        >
          <View style={styles.iosModalBackdrop}>
            <View style={[styles.iosModalSheet, { maxHeight: 380 }]}>
              <View style={styles.iosModalHeader}>
                <Pressable onPress={() => setActivePicker(null)} style={styles.iosHeaderBtn}>
                  <Text style={styles.iosCancelText}>Cancel</Text>
                </Pressable>
                <Text style={styles.iosModalTitle}>
                  {activePicker.field === 'start_minute' ? 'Start time (KST)' : 'End time (KST)'}
                </Text>
                <View style={styles.iosHeaderBtn} />
              </View>
              <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ padding: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {Array.from({ length: 48 }, (_, idx) => {
                  const mins = activePicker.field === 'end_minute' ? (idx + 1) * 30 : idx * 30;
                  const current = windows[activePicker.index]?.[activePicker.field];
                  const selected = current === mins;
                  return (
                    <Pressable
                      key={mins}
                      accessibilityRole="button"
                      onPress={() => {
                        if (mins === 1440) {
                          onChangeWindows(
                            windows.map((entry, idx2) =>
                              idx2 === activePicker.index
                                ? { ...entry, end_minute: 1440 }
                                : entry,
                            ),
                          );
                        } else {
                          applyTimeChange(activePicker.index, activePicker.field, minutesToPickerDate(mins));
                        }
                        setActivePicker(null);
                      }}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: selected ? colors.blue : colors.line,
                        backgroundColor: selected ? colors.blue : colors.white,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'Manrope_700Bold',
                          fontSize: 13,
                          color: selected ? colors.white : colors.navy,
                        }}
                      >
                        {minutesToTimeLabel(mins)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}

      {activePicker && Platform.OS === 'ios' ? (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setActivePicker(null)}
        >
          <View style={styles.iosModalBackdrop}>
            <View style={styles.iosModalSheet}>
              <View style={styles.iosModalHeader}>
                <Pressable onPress={() => setActivePicker(null)} style={styles.iosHeaderBtn}>
                  <Text style={styles.iosCancelText}>Cancel</Text>
                </Pressable>
                <Text style={styles.iosModalTitle}>
                  {activePicker.field === 'start_minute' ? 'Start time (KST)' : 'End time (KST)'}
                </Text>
                <Pressable onPress={handleConfirmIosPicker} style={styles.iosHeaderBtn}>
                  <Text style={styles.iosDoneText}>Done</Text>
                </Pressable>
              </View>
              <DateTimePicker
                value={activePicker.value}
                mode="time"
                display="spinner"
                is24Hour
                minuteInterval={30}
                themeVariant="light"
                onChange={handleNativePickerChange}
                style={styles.iosPicker}
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  daysList: {
    gap: 8,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 10,
  },
  dayRowOff: {
    backgroundColor: '#FAF9F6',
  },
  dayToggle: {
    minWidth: 52,
    minHeight: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 10,
  },
  dayToggleActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  dayToggleText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: colors.muted,
  },
  dayToggleTextActive: {
    color: colors.white,
  },
  ranges: { gap: 5 },
  timeRangeRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: colors.pale,
    borderWidth: 1,
    borderColor: '#D6E0F5',
  },
  timePillText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
    color: colors.navy,
  },
  timeDash: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: colors.muted,
  },
  kstLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 11,
    color: colors.muted,
  },
  offLabel: {
    flex: 1,
    textAlign: 'right',
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: colors.muted,
  },
  exclusionsBlock: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 8,
  },
  exclusionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  exclusionTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: colors.navy,
  },
  exclusionHint: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 12,
    lineHeight: 17,
    color: colors.muted,
  },
  exclusionInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  input: {
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.cream,
    paddingHorizontal: 10,
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    color: colors.navy,
  },
  dateInput: {
    width: 116,
  },
  reasonInput: {
    flex: 1,
  },
  addExclusionBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: '#B91C1C',
  },
  exclusionChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  exclusionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.pale,
    borderWidth: 1,
    borderColor: '#D6E0F5',
  },
  exclusionChipText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    color: colors.navy,
  },
  iosModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 49, 91, 0.35)',
    justifyContent: 'flex-end',
  },
  iosModalSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingBottom: 24,
  },
  iosModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  iosHeaderBtn: {
    minWidth: 56,
    minHeight: 32,
    justifyContent: 'center',
  },
  iosModalTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: colors.navy,
  },
  iosCancelText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 14,
    color: colors.muted,
  },
  iosDoneText: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 14,
    color: colors.blue,
    textAlign: 'right',
  },
  iosPicker: {
    height: 180,
  },
  pressed: {
    opacity: 0.78,
  },
});
