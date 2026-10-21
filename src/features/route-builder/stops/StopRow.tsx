import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Stop } from '../types';
import { colors, spacing } from '../theme';

interface Props { disabled?: boolean; stop: Stop; selected: boolean; packages?: number; onPress: () => void; onQuantityPress: () => void }

export const StopRow = memo(function StopRow({ disabled = false, stop, selected, packages, onPress, onQuantityPress }: Props) {
  const words = stop.name.trim().split(/\s+/);
  const initials = words.length > 1 ? `${words[0].charAt(0)}${words[words.length - 1].charAt(0)}` : stop.name.slice(0, 2);
  const avatarColor = colors.avatar[stop.id.split('').reduce((sum, c) => sum + c.charCodeAt(0), 0) % colors.avatar.length];
  return <View style={[styles.row, selected && styles.selected]}><Pressable accessibilityRole="checkbox" disabled={disabled} accessibilityState={{ checked: selected, disabled }}
    accessibilityLabel={`${stop.name}, ${stop.address}, ${stop.phone}`} onPress={onPress}
    style={({ pressed }) => [styles.selection, pressed && styles.pressed]}>
    <View style={[styles.checkbox, selected && styles.checked]} accessible={false}>
      {selected && <Text style={styles.checkmark}>✓</Text>}
    </View>
    <View style={[styles.avatar, { backgroundColor: avatarColor }]} accessible={false}><Text style={styles.initials}>{initials.toUpperCase()}</Text></View>
    <View style={styles.details}>
      <Text style={styles.name}>{stop.name}</Text>
      <Text style={styles.address}>{stop.address}</Text>
      <Text style={styles.phone}>{stop.phone}</Text>
    </View>
  </Pressable>
    {selected && <Pressable accessibilityRole="button" accessibilityLabel={`Edit packages for ${stop.name}`}
      disabled={disabled} onPress={onQuantityPress} style={styles.quantityButton}>
      <Text style={styles.quantity}>{packages}×</Text>
    </Pressable>}
  </View>;
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: spacing.page, flexDirection: 'row', alignItems: 'center', minHeight: 80, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.border },
  selection: { flex: 1, paddingVertical: 10, gap: 12, flexDirection: 'row', alignItems: 'center', minHeight: 80 },
  quantityButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginLeft: 6 },
  quantity: { paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: colors.accent, borderRadius: 20, color: colors.accent, backgroundColor: colors.white, fontSize: 12, fontWeight: '500' },
  selected: { backgroundColor: colors.selectedRow },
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
