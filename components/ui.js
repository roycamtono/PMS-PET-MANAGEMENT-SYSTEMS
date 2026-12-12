import React from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { STATUS } from '../lib/format';

export const colors = {
  primary: '#0E7C66',
  primaryDark: '#0A5C4C',
  primarySoft: '#E2F1EC',
  accent: '#E8833A',
  accentSoft: '#FCEBDD',
  bg: '#F4F5F1',
  card: '#FFFFFF',
  text: '#16221E',
  muted: '#66756F',
  line: '#E3E7E1',
  ok: '#15803D',
  okSoft: '#DCF5E3',
  warn: '#B45309',
  warnSoft: '#FDF0CF',
  info: '#1E5BB8',
  infoSoft: '#DDE9FB',
  danger: '#C2410C',
  dangerSoft: '#FCE4D8',
};

const TONES = {
  ok: [colors.okSoft, colors.ok],
  warn: [colors.warnSoft, colors.warn],
  info: [colors.infoSoft, colors.info],
  accent: [colors.accentSoft, colors.accent],
  danger: [colors.dangerSoft, colors.danger],
  primary: [colors.primarySoft, colors.primary],
  muted: ['#ECEEEA', colors.muted],
};

// Shared look for tab bars and headers
export const tabScreenOptions = {
  headerStyle: { backgroundColor: colors.bg },
  headerShadowVisible: false,
  headerTitleStyle: { fontWeight: '700', fontSize: 20, color: colors.text },
  headerTitleAlign: 'left',
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: '#8C9893',
  tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line, height: 62, paddingBottom: 8, paddingTop: 6 },
  tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
  sceneStyle: { backgroundColor: colors.bg },
};

export function tabIcon(name) {
  return function TabIcon({ color, size, focused }) {
    return <Ionicons name={focused ? name : `${name}-outline`} size={size} color={color} />;
  };
}

export function Screen({ children, refreshing = false, onRefresh, scroll = true, top = 0, style }) {
  if (!scroll) return <View style={[styles.screen, { paddingTop: 16 + top }, style]}>{children}</View>;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={[styles.screen, { paddingTop: 8 + top }, style]}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? (
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
      ) : undefined}
    >
      {children}
    </ScrollView>
  );
}

export function H1({ children, style }) {
  return <Text style={[styles.h1, style]}>{children}</Text>;
}

export function H2({ children, style }) {
  return <Text style={[styles.h2, style]}>{children}</Text>;
}

export function Body({ children, style, numberOfLines }) {
  return <Text style={[styles.body, style]} numberOfLines={numberOfLines}>{children}</Text>;
}

export function Muted({ children, style, numberOfLines }) {
  return <Text style={[styles.muted, style]} numberOfLines={numberOfLines}>{children}</Text>;
}

export function Card({ children, style, onPress, tone }) {
  const bg = tone ? TONES[tone][0] : colors.card;
  const content = <View style={[styles.card, { backgroundColor: bg }, style]}>{children}</View>;
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      {content}
    </Pressable>
  );
}

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, small, style }) {
  const v = {
    primary: { bg: colors.primary, fg: '#fff', border: colors.primary },
    accent: { bg: colors.accent, fg: '#fff', border: colors.accent },
    secondary: { bg: colors.card, fg: colors.primary, border: colors.line },
    danger: { bg: colors.card, fg: colors.danger, border: colors.dangerSoft },
    ghost: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: v.bg, borderColor: v.border, opacity: off ? 0.55 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={v.fg} style={{ marginRight: 6 }} /> : null}
          <Text style={[styles.buttonText, small && { fontSize: 14 }, { color: v.fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Input({ label, style, multiline, ...props }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor="#9AA6A1"
        style={[styles.input, multiline && { minHeight: 84, textAlignVertical: 'top', paddingTop: 12 }, style]}
        multiline={multiline}
        {...props}
      />
    </View>
  );
}

export function Label({ children }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Badge({ status, label, tone }) {
  const s = STATUS[status] || { label: label || status, tone: tone || 'muted' };
  const [bg, fg] = TONES[tone || s.tone] || TONES.muted;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label || s.label}</Text>
    </View>
  );
}

export function Chip({ label, active, onPress, disabled }) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      style={[
        styles.chip,
        active && { backgroundColor: colors.primary, borderColor: colors.primary },
        disabled && { opacity: 0.35 },
      ]}
    >
      <Text style={[styles.chipText, active && { color: '#fff' }, disabled && { textDecorationLine: 'line-through' }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ChipRow({ children, scroll }) {
  if (scroll) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }} style={{ marginBottom: 14 }}>
        {children}
      </ScrollView>
    );
  }
  return <View style={styles.chipRow}>{children}</View>;
}

export function Segmented({ options, value, onChange }) {
  return (
    <View style={styles.segment}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.segmentItem, on && styles.segmentOn]}>
            <Text style={[styles.segmentText, on && { color: colors.text }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Section({ title, action, onAction, children, style }) {
  return (
    <View style={[{ marginTop: 18 }, style]}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {action ? (
          <Pressable onPress={onAction} hitSlop={10}>
            <Text style={styles.sectionAction}>{action}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function ListItem({ icon, emoji, title, subtitle, right, onPress, tone = 'primary', last }) {
  const [bg, fg] = TONES[tone] || TONES.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.listItem, !last && styles.listDivider, { opacity: pressed ? 0.7 : 1 }]}
    >
      {icon || emoji ? (
        <View style={[styles.listIcon, { backgroundColor: bg }]}>
          {emoji ? <Text style={{ fontSize: 20 }}>{emoji}</Text> : <Ionicons name={icon} size={20} color={fg} />}
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={styles.listTitle} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.listSub} numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {typeof right === 'string' ? <Text style={styles.listRight}>{right}</Text> : right}
      {onPress ? <Ionicons name="chevron-forward" size={18} color="#A8B3AE" style={{ marginLeft: 6 }} /> : null}
    </Pressable>
  );
}

export function Stat({ label, value, tone = 'primary', icon }) {
  const [bg, fg] = TONES[tone];
  return (
    <View style={[styles.stat, { backgroundColor: bg }]}>
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={[styles.statValue, { color: fg }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value || '—'}</Text>
    </View>
  );
}

export function Empty({ icon = 'leaf-outline', text, children }) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={30} color="#A8B3AE" />
      <Text style={styles.emptyText}>{text}</Text>
      {children}
    </View>
  );
}

export function Loading({ text }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, padding: 24 }}>
      <ActivityIndicator size="large" color={colors.primary} />
      {text ? <Muted style={{ marginTop: 12 }}>{text}</Muted> : null}
    </View>
  );
}

export function Avatar({ text, emoji, size = 48, tone = 'primary' }) {
  const [bg, fg] = TONES[tone];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: emoji ? size * 0.5 : size * 0.38, fontWeight: '700', color: fg }}>{emoji || text}</Text>
    </View>
  );
}

export function Logo({ size = 72 }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="paw" size={size * 0.5} color="#fff" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 40, backgroundColor: colors.bg, flexGrow: 1 },
  h1: { fontSize: 26, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
  h2: { fontSize: 18, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, color: colors.text, lineHeight: 21 },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  card: { borderRadius: 18, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.line },
  button: {
    minHeight: 50, borderRadius: 14, paddingHorizontal: 18, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginTop: 4,
  },
  buttonSmall: { minHeight: 38, borderRadius: 11, paddingHorizontal: 12 },
  buttonText: { fontSize: 16, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginBottom: 6 },
  input: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.text,
  },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  chip: {
    paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1,
    borderColor: colors.line, backgroundColor: colors.card,
  },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  segment: { flexDirection: 'row', backgroundColor: '#E7EAE4', borderRadius: 12, padding: 3, marginBottom: 14 },
  segmentItem: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  segmentOn: { backgroundColor: colors.card },
  segmentText: { fontSize: 14, fontWeight: '700', color: colors.muted },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  sectionAction: { fontSize: 14, fontWeight: '700', color: colors.primary },
  listItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  listDivider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  listIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  listTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  listSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  listRight: { fontSize: 15, fontWeight: '700', color: colors.text },
  stat: { flex: 1, borderRadius: 16, padding: 12, gap: 2 },
  statValue: { fontSize: 20, fontWeight: '800', marginTop: 4 },
  statLabel: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, gap: 12 },
  rowLabel: { fontSize: 14, color: colors.muted },
  rowValue: { fontSize: 14, color: colors.text, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  empty: { alignItems: 'center', padding: 24, gap: 8 },
  emptyText: { fontSize: 14, color: colors.muted, textAlign: 'center' },
});
