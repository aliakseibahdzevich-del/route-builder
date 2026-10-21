import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useRouteDraft } from '../state/draft-provider';
import { colors, spacing } from '../theme';

export function RouteHeader({ current }: { current: 'stops' | 'instructions' }) {
  const { draft, submission, isLocked } = useRouteDraft();
  const count = draft.stops.length;
  const packages = draft.stops.reduce((sum, stop) => sum + stop.packages, 0);
  return <View>
    <View style={styles.heading}>
      <View style={styles.mark} accessible={false}><Text style={styles.markText}>↗</Text></View>
      <View style={styles.titleBlock}>
        <Text style={styles.title}>Morning route</Text>
        <Text style={styles.summary}>{packages} {packages === 1 ? 'package' : 'packages'} | {count} {count === 1 ? 'stop' : 'stops'}</Text>
      </View>
    </View>
    <View style={styles.steps}>
      {(['stops', 'instructions'] as const).map(step => {
        const selected = current === step;
        const disabled = submission.status === 'submitting' || submission.status === 'success' || (step === 'instructions' && count === 0);
        return <Pressable key={step} accessibilityRole="button" accessibilityState={{ selected, disabled }}
          disabled={disabled} onPress={() => {
            if (selected || isLocked()) return;
            if (step === 'stops') router.dismissTo('/');
            else router.push('/instructions');
          }} style={[styles.step, selected && styles.activeStep]}>
          <Text style={[styles.stepText, selected && styles.activeText]}>{step === 'stops' ? 'Stops' : 'Instructions'}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: spacing.page, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card },
  mark: { height: 40, width: 40, borderRadius: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  markText: { fontSize: 28, fontWeight: '700', color: colors.white },
  titleBlock: { flex: 1 },
  title: { fontSize: 20, lineHeight: 28, fontWeight: '800', color: colors.text },
  summary: { fontSize: 12, lineHeight: 16, color: colors.secondary },
  steps: { flexDirection: 'row', backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.border },
  step: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  activeStep: { borderBottomColor: colors.accent },
  stepText: { fontSize: 14, lineHeight: 20, color: colors.secondary },
  activeText: { color: colors.accent, fontWeight: '700' },
});
