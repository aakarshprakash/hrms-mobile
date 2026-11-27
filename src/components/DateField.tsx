import { Pressable, StyleSheet, View } from 'react-native'
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import { Ionicons } from '@expo/vector-icons'
import { colors, font, radius } from '@/theme'
import { formatDay, isoDate, parseDay } from '@/lib/format'
import { Text } from './ui'

/** A date input that opens the system date picker; value is YYYY-MM-DD. */
export function DateField({ label, value, onChange, minimumDate, maximumDate }: {
  label: string
  value: string
  onChange: (v: string) => void
  minimumDate?: Date
  maximumDate?: Date
}) {
  const open = () => DateTimePickerAndroid.open({
    value: parseDay(value),
    mode: 'date',
    minimumDate,
    maximumDate,
    onChange: (event, date) => { if (event.type === 'set' && date) onChange(isoDate(date)) },
  })

  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Text variant="label">{label}</Text>
      <Pressable onPress={open} style={styles.field} accessibilityRole="button" accessibilityLabel={`${label}: ${formatDay(value)}`}>
        <Ionicons name="calendar-outline" size={18} color={colors.textMuted} />
        <Text style={{ fontSize: font.base, fontWeight: '600' }}>{formatDay(value, { day: 'numeric', month: 'short', year: 'numeric' })}</Text>
      </Pressable>
    </View>
  )
}

/** A time input (HH:mm, 24h) on the system time picker. */
export function TimeField({ label, value, onChange }: { label: string; value: string | null; onChange: (v: string | null) => void }) {
  const open = () => {
    const base = new Date()
    if (value) { const [h, m] = value.split(':').map(Number); base.setHours(h, m, 0, 0) }
    DateTimePickerAndroid.open({
      value: base, mode: 'time', is24Hour: false,
      onChange: (event, date) => {
        if (event.type === 'set' && date) onChange(`${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`)
      },
    })
  }
  const shown = value ? new Date(`2000-01-01T${value}:00`).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }) : 'Not set'
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <Text variant="label">{label}</Text>
      <Pressable onPress={open} style={styles.field} accessibilityRole="button" accessibilityLabel={`${label}: ${shown}`}>
        <Ionicons name="time-outline" size={18} color={colors.textMuted} />
        <Text style={{ flex: 1, fontSize: font.base, fontWeight: '600', color: value ? colors.text : colors.textMuted }}>{shown}</Text>
        {value && (
          <Pressable hitSlop={12} onPress={() => onChange(null)} accessibilityLabel={`Clear ${label}`}>
            <Ionicons name="close-circle" size={20} color={colors.textMuted} />
          </Pressable>
        )}
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 50, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14 },
})
