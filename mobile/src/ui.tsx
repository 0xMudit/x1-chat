import React, { createContext, useContext } from 'react'
import {
  Pressable,
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  TextInput,
  type TextInputProps,
  type ViewStyle,
} from 'react-native'
import { createButton } from '@gluestack-ui/core/button/creator'
import { createInput } from '@gluestack-ui/core/input/creator'
import { ChevronRight, type LucideIcon } from 'lucide-react-native'

const Button = createButton({
  Root: Pressable,
  Text,
  Group: View,
  Spinner: ActivityIndicator,
  Icon: View,
})
const Input = createInput({ Root: View, Input: TextInput, Icon: View, Slot: Pressable })
export const night = {
  bg: '#19191c',
  panel: '#232327',
  surface: '#2c2c31',
  fg: '#f5f1ed',
  muted: '#b2adb0',
  stroke: '#39393f',
  brand: '#ffa47c',
  soft: '#3c2d29',
  positive: '#8ddab7',
}
export const day = {
  bg: '#fcfaf7',
  panel: '#ffffff',
  surface: '#f0eeeb',
  fg: '#242225',
  muted: '#666169',
  stroke: '#e1ded9',
  brand: '#ac4622',
  soft: '#fce5d9',
  positive: '#187355',
}
export const Palette = createContext(night)
export const useColors = () => useContext(Palette)
export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  page: { paddingHorizontal: 18, paddingBottom: 36, gap: 13 },
  title: { fontSize: 29, letterSpacing: -1, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24 },
  card: { padding: 16, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, gap: 10 },
  label: { fontSize: 15, fontWeight: '600', lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 19 },
})
export function Action({
  name,
  icon: Icon,
  run,
  solid,
  quiet,
  disabled,
  style,
  compact,
}: {
  name: string
  icon?: LucideIcon
  run: () => void
  solid?: boolean
  quiet?: boolean
  disabled?: boolean
  style?: ViewStyle
  compact?: boolean
}) {
  const c = useColors()
  const ink = solid ? c.bg : quiet ? c.muted : c.fg
  return (
    <Button
      accessibilityLabel={name}
      accessibilityRole="button"
      isDisabled={disabled}
      onPress={run}
      style={[
        s.row,
        {
          justifyContent: 'center',
          minHeight: 44,
          paddingHorizontal: compact ? 10 : 15,
          backgroundColor: solid ? c.brand : quiet ? 'transparent' : c.surface,
          borderRadius: 16,
          opacity: disabled ? 0.43 : 1,
        },
        style,
      ]}
    >
      {Icon && <Icon size={compact ? 21 : 18} color={ink} strokeWidth={1.85} />}
      {!compact && <Button.Text style={[s.label, { color: ink }]}>{name}</Button.Text>}
    </Button>
  )
}
export function Field(props: TextInputProps) {
  const c = useColors()
  return (
    <Input style={{ borderRadius: 16, backgroundColor: c.surface, paddingHorizontal: 14 }}>
      <Input.Input
        {...props}
        aria-label={props.accessibilityLabel || props.placeholder}
        placeholderTextColor={c.muted}
        style={[
          s.body,
          { minHeight: 48, maxHeight: 185, color: c.fg, paddingVertical: 12 },
          props.style,
        ]}
      />
    </Input>
  )
}
export function Row({
  icon: Icon,
  title,
  hint,
  run,
  selected,
  tail,
}: {
  icon: LucideIcon
  title: string
  hint?: string
  run: () => void
  selected?: boolean
  tail?: React.ReactNode
}) {
  const c = useColors()
  return (
    <Pressable
      onPress={run}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        s.row,
        {
          backgroundColor: selected ? c.soft : pressed ? c.surface : c.panel,
          borderRadius: 16,
          padding: 13,
          minHeight: 54,
        },
      ]}
    >
      <Icon size={20} color={selected ? c.brand : c.muted} strokeWidth={1.8} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={2} style={[s.label, { color: c.fg }]}>
          {title}
        </Text>
        {!!hint && (
          <Text numberOfLines={3} style={[s.small, { color: c.muted }]}>
            {hint}
          </Text>
        )}
      </View>
      {tail || <ChevronRight size={16} color={c.muted} />}
    </Pressable>
  )
}
export function Heading({ children }: { children: React.ReactNode }) {
  const c = useColors()
  return (
    <Text
      style={{
        color: c.muted,
        fontSize: 12,
        letterSpacing: 1,
        fontWeight: '700',
        marginTop: 12,
        textTransform: 'uppercase',
      }}
    >
      {children}
    </Text>
  )
}
export function Hint({ children }: { children: React.ReactNode }) {
  const c = useColors()
  return <Text style={[s.small, { color: c.muted }]}>{children}</Text>
}
