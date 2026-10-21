import type { ReactElement } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useRouteDraft } from '../state/draft-provider';
import { colors, radius, spacing } from '../theme';

export function SelectedStopsBar(): ReactElement {
  const { draft, dispatch, submission, isLocked } = useRouteDraft();
  const locked = submission.status === 'submitting' || submission.status === 'success';
  const count = draft.stops.length;
  return <SafeAreaView edges={['bottom']} style={styles.footer}>
    {count > 0 && <ScrollView horizontal accessibilityLabel="Selected stops" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {draft.stops.map(({ stop, packages }) => <View key={stop.id} style={styles.chip}>
        <Text numberOfLines={1} style={styles.name}>{stop.name}</Text>
        <View style={styles.chipActions}>
          <Text style={styles.quantity}>{packages}×</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${stop.name} from route`}
            disabled={locked} onPress={() => dispatch({ type: 'removeStop', stopId: stop.id })} style={styles.remove}><Text style={styles.removeText}>×</Text></Pressable>
        </View>
      </View>)}
    </ScrollView>}
    <Pressable accessibilityRole="button" disabled={count === 0 || locked} onPress={() => { if (!isLocked()) router.push('/instructions'); }}
      style={({ pressed }) => [styles.continue, (count === 0 || locked) && styles.disabled, pressed && styles.pressed]}>
      <Text style={[styles.continueText, (count === 0 || locked) && styles.disabledText]}>Continue ({count} {count === 1 ? 'stop' : 'stops'})</Text>
    </Pressable>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  footer: { paddingTop: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.white },
  chips: { paddingHorizontal: spacing.page, paddingBottom: 12, gap: 8 },
  chip: { width: 138, paddingLeft: 10, paddingTop: 8, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: radius.button },
  name: { fontSize: 13, lineHeight: 18, fontWeight: '500', color: colors.text, paddingRight: 10 },
  chipActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  quantity: { borderRadius: 20, paddingVertical: 2, paddingHorizontal: 8, fontSize: 11, fontWeight: '500', color: colors.accent, backgroundColor: colors.accentSoft },
  remove: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  removeText: { fontSize: 22, color: colors.secondary },
  continue: { marginHorizontal: spacing.page, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.button, backgroundColor: colors.accent },
  continueText: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: colors.white },
  disabled: { backgroundColor: colors.disabled },
  disabledText: { color: colors.disabledText },
  pressed: { opacity: 0.75 },
});
