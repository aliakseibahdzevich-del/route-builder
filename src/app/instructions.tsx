import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RouteHeader } from '@/features/route-builder/components/RouteHeader';
import { useRouteDraft } from '@/features/route-builder/state/draft-provider';
import { colors, radius, spacing } from '@/features/route-builder/theme';

export default function Instructions() {
  const { draft } = useRouteDraft();
  return <SafeAreaView style={styles.screen}>
    <RouteHeader current="instructions" />
    <ScrollView contentContainerStyle={styles.content}>
      {draft.stops.length === 0 && <Text style={styles.secondary}>Choose stops to start your route.</Text>}
      {draft.stops.map(({ stop, packages }) => <View key={stop.id} style={styles.card}>
        <Text style={styles.name}>{stop.name}</Text>
        <Text style={styles.secondary}>{packages} {packages === 1 ? 'package' : 'packages'}</Text>
        <Text style={styles.secondary}>{stop.address}</Text>
      </View>)}
    </ScrollView>
    <Pressable accessibilityRole="button" onPress={() => router.dismissTo('/')} style={styles.back}><Text style={styles.backText}>Back to Stops</Text></Pressable>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.instructionsBackground },
  content: { padding: spacing.page, gap: 12 },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, gap: 4 },
  name: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '700' },
  secondary: { color: colors.secondary, fontSize: 13, lineHeight: 18 },
  back: { minHeight: 52, margin: spacing.page, borderRadius: radius.button, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.accent },
  backText: { color: colors.white, fontSize: 15, fontWeight: '700' },
});
