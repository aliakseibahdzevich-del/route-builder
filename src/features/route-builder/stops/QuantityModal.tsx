import { useState, type ReactElement } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { RouteStop } from '../types';
import { colors, radius, spacing } from '../theme';

type Props = { stop: RouteStop | null; onSave: (packages: number) => void; onClose: () => void };

export function QuantityModal({ stop, onSave, onClose }: Props): ReactElement | null {
  // Unmount the editor on close so each opening starts from the saved draft.
  return stop === null ? null : <QuantityEditor key={stop.stop.id} stop={stop} onSave={onSave} onClose={onClose} />;
}

function QuantityEditor({ stop, onSave, onClose }: { stop: RouteStop; onSave: Props['onSave']; onClose: Props['onClose'] }) {
  const [packages, setPackages] = useState(stop.packages);
  const maximum = stop.stop.packagesMax ?? Number.MAX_SAFE_INTEGER;
  return <Modal testID="quantity-modal" transparent animationType="fade" onRequestClose={onClose}>
    <SafeAreaView style={styles.overlay}>
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Dismiss quantity" onPress={onClose} />
      <View style={styles.card} accessibilityViewIsModal onAccessibilityEscape={onClose}>
        <View style={styles.heading}>
          <Text style={styles.title}>Number of packages</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close quantity" onPress={onClose} style={styles.close}><Text style={styles.closeText}>×</Text></Pressable>
        </View>
        <Text style={styles.stopName}>{stop.stop.name}</Text>
        <View style={styles.stepper}>
          <Pressable accessibilityRole="button" accessibilityLabel="Decrease packages" disabled={packages <= 1}
            onPress={() => setPackages(value => value - 1)} style={[styles.step, styles.minus, packages <= 1 && styles.disabled]}>
            <Text style={styles.minusText}>−</Text>
          </Pressable>
          <Text accessibilityLabel={`Package quantity: ${packages}`} accessibilityLiveRegion="polite" style={styles.quantity}>{packages}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Increase packages" disabled={packages >= maximum}
            onPress={() => setPackages(value => value + 1)} style={[styles.step, styles.primary, packages >= maximum && styles.disabled]}>
            <Text style={styles.plusText}>+</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" onPress={() => onSave(packages)} style={styles.save}><Text style={styles.saveText}>Save</Text></Pressable>
      </View>
    </SafeAreaView>
  </Modal>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.page, backgroundColor: 'rgba(10,25,35,0.25)' },
  card: { width: 280, maxWidth: '100%', backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: 14, gap: 12 },
  heading: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.secondary },
  close: { width: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  closeText: { fontSize: 26, color: colors.secondary },
  stopName: { fontSize: 14, lineHeight: 20, color: colors.text },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  step: { width: 44, minHeight: 44, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  minus: { borderWidth: 1, borderColor: colors.border },
  minusText: { color: colors.text, fontSize: 25 },
  primary: { backgroundColor: colors.accent },
  plusText: { color: colors.white, fontSize: 25 },
  quantity: { flex: 1, textAlign: 'center', fontSize: 24, lineHeight: 30, fontWeight: '500', color: colors.text, fontVariant: ['tabular-nums'] },
  save: { minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  saveText: { fontSize: 14, fontWeight: '700', color: colors.white },
  disabled: { opacity: 0.4 },
});
