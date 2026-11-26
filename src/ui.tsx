import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Student } from './model';
import { photoSource } from './storage';

export const colors = {
  background: '#F1F5FA',
  white: '#FFFFFF',
  ink: '#14243B',
  muted: '#51647D',
  line: '#D9E2EE',
  navy: '#172F52',
  blue: '#234FA8',
  pale: '#E6EEFF',
  green: '#136343',
  greenLight: '#DDF5E9',
  red: '#9B3536',
  redLight: '#FCE8E6',
};

export type IconName = ComponentProps<typeof Ionicons>['name'];
export function Icon({ name, color = colors.blue, size = 22 }: { name: IconName; color?: string; size?: number }) {
  return <View aria-hidden><Ionicons name={name} color={color} size={size} /></View>;
}

const tones = {
  primary: [colors.blue, colors.white],
  quiet: [colors.pale, colors.blue],
  danger: [colors.redLight, colors.red],
  success: [colors.greenLight, colors.green],
} as const;

export function Button({ label, icon, onPress, disabled, tone = 'primary', style }: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  disabled?: boolean;
  tone?: keyof typeof tones;
  style?: StyleProp<ViewStyle>;
}) {
  const [backgroundColor, color] = tones[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor, opacity: disabled ? 0.48 : pressed ? 0.75 : 1 }, style]}
    >
      {icon && <Icon name={icon} size={20} color={color} />}
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function Page({ children, style, scroll = true }: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  scroll?: boolean;
}) {
  if (!scroll) return <View style={[styles.page, styles.content, { flex: 1 }, style]}>{children}</View>;
  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, style]} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Title({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ gap: 5 }}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {subtitle && <Text style={styles.detail}>{subtitle}</Text>}
    </View>
  );
}

export function Empty({ icon, title, detail }: { icon: IconName; title: string; detail: string }) {
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={29} />
      <Text style={styles.rowTitle}>{title}</Text>
      <Text style={[styles.detail, { textAlign: 'center' }]}>{detail}</Text>
    </View>
  );
}

export function StudentPhoto({ student, large = false }: { student: Pick<Student, 'name' | 'photo'>; large?: boolean }) {
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const initials = student.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const photo = student.photo;
  const frame = large ? styles.largePhoto : styles.avatar;
  if (photo && failedPhoto !== photo) {
    return <Image accessible={false} style={frame} source={photoSource(photo)} onError={() => setFailedPhoto(photo)} />;
  }
  return (
    <View style={[frame, styles.initials]} importantForAccessibility="no">
      <Text style={[styles.initialsText, large && { fontSize: 54 }]}>{initials}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 17, width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { color: colors.ink, fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -1.1 },
  section: { color: colors.ink, fontSize: 18, fontWeight: '800' },
  detail: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, padding: 13,
    backgroundColor: colors.white, borderRadius: 14, borderColor: colors.line, borderWidth: 1,
  },
  rowTitle: { color: colors.ink, fontSize: 17, fontWeight: '700' },
  button: {
    minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 12, paddingVertical: 10, gap: 6, borderRadius: 12,
  },
  buttonText: { fontSize: 15, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  buttonRow: { flexDirection: 'row', gap: 10, alignItems: 'stretch' },
  empty: {
    padding: 27, gap: 9, alignItems: 'center', backgroundColor: colors.white,
    borderColor: colors.line, borderWidth: 1, borderRadius: 14,
  },
  avatar: { width: 44, height: 44, borderRadius: 13, backgroundColor: colors.pale },
  largePhoto: { width: '100%', height: '100%', backgroundColor: colors.pale },
  initials: { alignItems: 'center', justifyContent: 'center' },
  initialsText: { fontSize: 16, fontWeight: '800', color: colors.blue },
  iconTile: { height: 48, width: 48, borderRadius: 12, backgroundColor: colors.pale, alignItems: 'center', justifyContent: 'center' },
  error: { color: colors.red, fontSize: 15, lineHeight: 21 },
  input: {
    minHeight: 48, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10,
    backgroundColor: colors.white, color: colors.ink, borderWidth: 1, borderColor: colors.line, fontSize: 16,
  },
});
