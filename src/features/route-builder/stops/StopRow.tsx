import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Stop } from '../types';
import { colors, spacing } from '../theme';

interface Props { stop: Stop; selected: boolean; onPress: () => void }

export const StopRow = memo(function StopRow({ stop, selected, onPress }: Props) {
  const words = stop.name.trim().split(/\s+/);
  const initials = words.length > 1 ? `${words[0].charAt(0)}${words[words.length - 1].charAt(0)}` : stop.name.slice(0, 2);
  const avatarColor = colors.avatar[stop.id.split('').reduce((sum, c) => sum + c.charCodeAt(0), 0) % colors.avatar.length];
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }}
    accessibilityLabel={`${stop.name}, ${stop.address}, ${stop.phone}`} onPress={onPress}
    style={({ pressed }) => [styles.row, selected && styles.selected, pressed && styles.pressed]}>
    <View style={[styles.checkbox, selected && styles.checked]} accessible={false}>
      {selected && <Text style={styles.checkmark}>✓</Text>}
    </View>
    <View style={[styles.avatar, { backgroundColor: avatarColor }]} accessible={false}><Text style={styles.initials}>{initials.toUpperCase()}</Text></View>
    <View style={styles.details}>
      <Text style={styles.name}>{stop.name}</Text>
      <Text style={styles.address}>{stop.address}</Text>
      <Text style={styles.phone}>{stop.phone}</Text>
    </View>
  </Pressable>;
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: spacing.page, paddingVertical: 10, gap: 12, flexDirection: 'row', alignItems: 'center', minHeight: 80, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.border },
  selected: { backgroundColor: colors.card },
  pressed: { opacity: 0.75 },
  checkbox: { width: 23, height: 23, borderRadius: 6, borderWidth: 1.5, borderColor: colors.checkbox, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkmark: { color: colors.white, fontSize: 16, lineHeight: 20, fontWeight: '700' },
  avatar: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  initials: { fontSize: 12, fontWeight: '700', color: colors.text },
  details: { flex: 1, gap: 1 },
  name: { fontSize: 14, lineHeight: 20, color: colors.text },
  address: { fontSize: 12, lineHeight: 16, color: colors.secondary },
  phone: { fontSize: 13, lineHeight: 18, color: colors.secondary },
});
