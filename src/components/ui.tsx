import { memo, useState, type ComponentRef, type ReactNode, type Ref } from 'react'
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text as RNText, TextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native'
import { SafeAreaView, type Edge } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { colors, font, radius, shadow, space, tones, type Tone } from '@/theme'
import { initials } from '@/lib/format'

export type IconName = keyof typeof Ionicons.glyphMap

/* ── Text ─────────────────────────────────────────────────────────────── */

type Variant = 'title' | 'heading' | 'subheading' | 'body' | 'label' | 'caption' | 'muted'

const variants: Record<Variant, TextStyle> = {
  title: { fontSize: font.xxl, fontWeight: '700', color: colors.text, letterSpacing: -0.4 },
  heading: { fontSize: font.lg, fontWeight: '700', color: colors.text },
  subheading: { fontSize: font.md, fontWeight: '600', color: colors.text },
  body: { fontSize: font.base, color: colors.text },
  label: { fontSize: font.sm, fontWeight: '600', color: colors.textSecondary },
  caption: { fontSize: font.xs, color: colors.textSecondary },
  muted: { fontSize: font.sm, color: colors.textMuted },
}

export function Text({ variant = 'body', style, ...props }: TextProps & { variant?: Variant }) {
  return <RNText {...props} style={[variants[variant], style]} />
}

/* ── Layout ───────────────────────────────────────────────────────────── */

export function Screen({
  children, scroll = true, refreshing, onRefresh, edges = ['top'], padded = true, contentStyle,
}: {
  children: ReactNode
  scroll?: boolean
  refreshing?: boolean
  onRefresh?: () => void
  edges?: Edge[]
  padded?: boolean
  contentStyle?: StyleProp<ViewStyle>
}) {
  const inner = [padded && { padding: space.lg }, { gap: space.lg }, contentStyle]
  return (
    <SafeAreaView edges={edges} style={styles.screen}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[inner, { paddingBottom: 32 }]}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} /> : undefined}>
          {children}
        </ScrollView>
      ) : <View style={[{ flex: 1 }, inner]}>{children}</View>}
    </SafeAreaView>
  )
}

export function Card({ children, style, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  return <View style={[styles.card, padded && { padding: space.lg }, style]}>{children}</View>
}

export function Row({ children, style, gap = space.sm }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginBottom: -4 }}>
      <Text variant="subheading">{title}</Text>
      {action && <Pressable hitSlop={10} onPress={onAction}><Text style={{ color: colors.brand, fontWeight: '600', fontSize: font.sm }}>{action}</Text></Pressable>}
    </Row>
  )
}

/* ── Controls ─────────────────────────────────────────────────────────── */

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'success'

const buttonTones: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.brand, fg: '#fff' },
  success: { bg: colors.success, fg: '#fff' },
  danger: { bg: colors.danger, fg: '#fff' },
  secondary: { bg: colors.surface, fg: colors.text, border: colors.border },
  ghost: { bg: 'transparent', fg: colors.brand },
}

export function Button({
  title, onPress, variant = 'primary', icon, loading, loadingText, disabled, style, size = 'md',
}: {
  title: string
  loadingText?: string
  onPress?: () => void
  variant?: ButtonVariant
  icon?: IconName
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  size?: 'sm' | 'md' | 'lg'
}) {
  const t = buttonTones[variant]
  const h = size === 'lg' ? 54 : size === 'sm' ? 36 : 46
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      android_ripple={{ color: 'rgba(0,0,0,0.08)' }}
      style={({ pressed }) => [
        styles.button,
        { height: h, backgroundColor: t.bg, borderColor: t.border ?? t.bg, opacity: disabled ? 0.5 : pressed ? 0.88 : 1 },
        style,
      ]}>
      {loading ? (
        <>
          <ActivityIndicator color={t.fg} />
          {!!loadingText && <RNText style={{ color: t.fg, fontWeight: '700', fontSize: size === 'sm' ? font.sm : font.base }}>{loadingText}</RNText>}
        </>
      ) : (
        <>
          {icon && <Ionicons name={icon} size={size === 'sm' ? 16 : 19} color={t.fg} />}
          <RNText style={{ color: t.fg, fontWeight: '700', fontSize: size === 'sm' ? font.sm : font.base }}>{title}</RNText>
        </>
      )}
    </Pressable>
  )
}

export function Input({ label, error, secure, style, inputRef, ...props }: TextInputProps & { label?: string; error?: string; secure?: boolean; inputRef?: Ref<ComponentRef<typeof TextInput>> }) {
  const [hidden, setHidden] = useState(true)
  const [focused, setFocused] = useState(false)
  return (
    <View style={{ gap: 6 }}>
      {label && <Text variant="label">{label}</Text>}
      <View style={[styles.input, props.multiline && styles.inputMultiline, focused && { borderColor: colors.brand }, !!error && { borderColor: colors.danger }]}>
        <TextInput
          ref={inputRef}
          placeholderTextColor={colors.textMuted}
          {...props}
          secureTextEntry={secure && hidden}
          onFocus={(e) => { setFocused(true); props.onFocus?.(e) }}
          onBlur={(e) => { setFocused(false); props.onBlur?.(e) }}
          style={[{ flex: 1, fontSize: font.base, color: colors.text, paddingVertical: 0 }, style]}
        />
        {secure && (
          <Pressable hitSlop={10} onPress={() => setHidden((h) => !h)} accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      {!!error && <Text style={{ color: colors.danger, fontSize: font.xs }}>{error}</Text>}
    </View>
  )
}

export function Chip({ label, active, onPress, tone = 'brand' }: { label: string; active?: boolean; onPress?: () => void; tone?: Tone }) {
  const t = tones[tone]
  return (
    <Pressable onPress={onPress} style={[styles.chip, active ? { backgroundColor: t.fg, borderColor: t.fg } : { backgroundColor: colors.surface }]}>
      <RNText style={{ color: active ? '#fff' : colors.textSecondary, fontWeight: '600', fontSize: font.sm }}>{label}</RNText>
    </Pressable>
  )
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => (
        <Pressable key={o.key} onPress={() => onChange(o.key)} style={[styles.segment, value === o.key && styles.segmentActive]}>
          <RNText style={{ fontWeight: '600', fontSize: font.sm, color: value === o.key ? colors.text : colors.textSecondary }}>{o.label}</RNText>
        </Pressable>
      ))}
    </View>
  )
}

/* ── Display ──────────────────────────────────────────────────────────── */

export const Badge = memo(function Badge({ label, tone = 'neutral', icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const t = tones[tone]
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      {icon && <Ionicons name={icon} size={12} color={t.fg} />}
      <RNText style={{ color: t.fg, fontSize: font.xs, fontWeight: '700', textTransform: 'capitalize' }}>{label}</RNText>
    </View>
  )
})

const STATUS_TONES: Record<string, Tone> = {
  present: 'success', approved: 'success', active: 'success', paid: 'success',
  late: 'warning', pending: 'warning', half_day: 'warning', early_exit: 'warning',
  absent: 'danger', rejected: 'danger', cancelled: 'neutral', not_in: 'danger',
  on_leave: 'violet', holiday: 'brand', weekly_off: 'neutral', off: 'neutral',
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge label={status.replace(/_/g, ' ')} tone={STATUS_TONES[status] ?? 'neutral'} />
}

export function IconTile({ icon, tone = 'brand', size = 40 }: { icon: IconName; tone?: Tone; size?: number }) {
  const t = tones[tone]
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={size * 0.5} color={t.fg} />
    </View>
  )
}

const AVATAR_BG = ['#dbeafe', '#dcfce7', '#fef3c7', '#ede9fe', '#fce7f3', '#cffafe']
const AVATAR_FG = ['#1d4ed8', '#15803d', '#b45309', '#6d28d9', '#be185d', '#0e7490']

export function Avatar({ name, size = 44 }: { name?: string | null; size?: number }) {
  let h = 0
  for (const ch of name ?? '') h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const i = h % AVATAR_BG.length
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: AVATAR_BG[i], alignItems: 'center', justifyContent: 'center' }}>
      <RNText style={{ color: AVATAR_FG[i], fontWeight: '700', fontSize: size * 0.36 }}>{initials(name)}</RNText>
    </View>
  )
}

export function ListItem({
  title, subtitle, icon, tone, right, onPress, chevron = !!onPress,
}: {
  title: string
  subtitle?: string
  icon?: IconName
  tone?: Tone
  right?: ReactNode
  onPress?: PressableProps['onPress']
  chevron?: boolean
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} android_ripple={{ color: 'rgba(0,0,0,0.05)' }}
      style={({ pressed }) => [styles.listItem, pressed && { backgroundColor: '#f8fafc' }]}>
      {icon && <IconTile icon={icon} tone={tone} size={38} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" style={{ fontWeight: '600' }} numberOfLines={1}>{title}</Text>
        {!!subtitle && <Text variant="caption" numberOfLines={2}>{subtitle}</Text>}
      </View>
      {right}
      {chevron && <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
    </Pressable>
  )
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: space.lg }} />
}

export function Empty({ icon = 'file-tray-outline', title, text, action }: { icon?: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36, paddingHorizontal: space.xl, gap: 8 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={28} color={colors.textMuted} />
      </View>
      <Text variant="subheading" style={{ textAlign: 'center' }}>{title}</Text>
      {!!text && <Text variant="caption" style={{ textAlign: 'center' }}>{text}</Text>}
      {action}
    </View>
  )
}

export function Banner({ tone = 'danger', text, icon }: { tone?: Tone; text: string; icon?: IconName }) {
  const t = tones[tone]
  return (
    <View style={[styles.banner, { backgroundColor: t.bg, borderColor: t.fg + '33' }]}>
      <Ionicons name={icon ?? (tone === 'danger' ? 'alert-circle' : tone === 'success' ? 'checkmark-circle' : 'information-circle')} size={18} color={t.fg} />
      <RNText style={{ flex: 1, color: t.fg, fontSize: font.sm, lineHeight: 19 }}>{text}</RNText>
    </View>
  )
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={{ paddingVertical: 40, alignItems: 'center', gap: 10 }}>
      <ActivityIndicator color={colors.brand} />
      {label && <Text variant="muted">{label}</Text>}
    </View>
  )
}

export function Skeleton({ height = 16, width = '100%', style }: { height?: number; width?: number | `${number}%`; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height, width, borderRadius: 8, backgroundColor: '#eef2f6' }, style]} />
}

/** Placeholder cards while a list loads: keeps the layout still instead of a lone spinner. */
export function ListSkeleton({ rows = 4, height = 76 }: { rows?: number; height?: number }) {
  return (
    <View style={{ gap: space.sm }} accessibilityLabel="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.card, { height, padding: space.md, gap: 10, justifyContent: 'center' }]}>
          <Skeleton height={14} width="55%" />
          <Skeleton height={12} width="85%" />
        </View>
      ))}
    </View>
  )
}

export function Stat({ label, value, tone = 'neutral' }: { label: string; value: string | number; tone?: Tone }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <RNText style={{ fontSize: font.xl, fontWeight: '700', color: tone === 'neutral' ? colors.text : tones[tone].fg }}>{value}</RNText>
      <Text variant="caption">{label}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadow.card },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radius.md, paddingHorizontal: space.lg, borderWidth: 1, overflow: 'hidden' },
  inputMultiline: { alignItems: 'flex-start', paddingVertical: 12 },
  input: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14 },
  chip: { paddingHorizontal: 14, height: 36, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', backgroundColor: '#eef2f6', borderRadius: radius.md, padding: 3 },
  segment: { flex: 1, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: colors.surface, ...shadow.card },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' },
  listItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 13 },
  banner: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: radius.md, borderWidth: 1, padding: space.md },
})
