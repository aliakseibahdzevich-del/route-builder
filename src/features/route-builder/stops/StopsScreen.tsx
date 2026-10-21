import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useStopsCatalog } from '../api/catalog-provider';
import { RouteHeader } from '../components/RouteHeader';
import { useRouteDraft } from '../state/draft-provider';
import { colors, radius, spacing } from '../theme';
import { filterStops, groupStops } from './filter-stops';
import { StopRow } from './StopRow';

export function StopsScreen() {
  const { stops, status, retryAt, reload } = useStopsCatalog();
  const { draft, dispatch } = useRouteDraft();
  const [query, setQuery] = useState('');
  const sections = useMemo(() => groupStops(filterStops(stops, query)), [stops, query]);
  const selected = useMemo(() => new Set(draft.stops.map(({ stop }) => stop.id)), [draft.stops]);
  const count = draft.stops.length;
  const retryDisabled = retryAt !== null;
  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <RouteHeader current="stops" />
    <View style={styles.searchArea}>
      <View style={styles.search}>
        <TextInput accessibilityLabel="Search stops" placeholder="Search by name, street, or phone"
          placeholderTextColor={colors.secondary} value={query} onChangeText={setQuery}
          autoCorrect={false} returnKeyType="search" style={styles.input} />
        {query.length > 0 ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} style={styles.searchAction}>
          <Text style={styles.searchIcon}>×</Text>
        </Pressable> : <View style={styles.searchAction} accessible={false}><View style={styles.magnifier}><View style={styles.handle} /></View></View>}
      </View>
    </View>
    {status === 'loading' && <View style={styles.notice} accessibilityLiveRegion="polite"><ActivityIndicator color={colors.accent} /><Text style={styles.secondary}>Loading stops…</Text></View>}
    {status === 'error' && <View style={styles.error} accessibilityLiveRegion="polite">
      <Text style={styles.errorTitle}>Could not load stops</Text>
      <Text style={styles.secondary}>{retryDisabled ? 'Please wait before retrying.' : 'Check your connection and try again.'}</Text>
      <Pressable accessibilityRole="button" disabled={retryDisabled} onPress={reload} style={[styles.retry, retryDisabled && styles.disabled]}><Text style={styles.retryText}>Retry</Text></Pressable>
    </View>}
    <SectionList sections={sections} keyExtractor={stop => stop.id} extraData={selected}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.list}
      renderSectionHeader={({ section }) => <Text style={styles.section}>{section.title}</Text>}
      renderItem={({ item }) => <StopRow stop={item} selected={selected.has(item.id)} onPress={() => dispatch({ type: 'selectStop', stop: item })} />}
      ListEmptyComponent={status === 'ready' ? <View style={styles.empty}>
        <Text style={styles.emptyTitle}>{query.trim() ? 'No stop found' : 'No stops available'}</Text>
        <Text style={styles.emptyText}>{query.trim() ? 'Try another name, street, or phone number.' : 'The directory is currently empty.'}</Text>
      </View> : undefined}
    />
    <SafeAreaView edges={['bottom']} style={styles.footer}>
      <Pressable accessibilityRole="button" disabled={count === 0} onPress={() => router.push('/instructions')}
        style={({ pressed }) => [styles.continue, count === 0 && styles.disabled, pressed && styles.pressed]}>
        <Text style={[styles.continueText, count === 0 && styles.disabledText]}>Continue ({count} {count === 1 ? 'stop' : 'stops'})</Text>
      </Pressable>
    </SafeAreaView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.stopsBackground },
  searchArea: { paddingHorizontal: spacing.page, paddingVertical: 12 },
  search: { flexDirection: 'row', minHeight: 46, borderRadius: radius.button, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, alignItems: 'center' },
  input: { flex: 1, minHeight: 46, paddingLeft: 14, paddingVertical: 10, fontSize: 14, lineHeight: 20, color: colors.text },
  searchAction: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  searchIcon: { fontSize: 26, color: colors.secondary },
  magnifier: { width: 14, height: 14, borderWidth: 1.6, borderColor: colors.secondary, borderRadius: 7 },
  handle: { position: 'absolute', width: 7, height: 1.6, backgroundColor: colors.secondary, right: -5, bottom: -3, transform: [{ rotate: '45deg' }] },
  list: { flex: 1 },
  section: { paddingHorizontal: spacing.page, paddingVertical: 6, fontSize: 12, lineHeight: 16, fontWeight: '700', color: colors.secondary, backgroundColor: colors.stopsBackground },
  notice: { flexDirection: 'row', gap: 10, padding: 20, alignItems: 'center', justifyContent: 'center' },
  secondary: { fontSize: 13, lineHeight: 18, color: colors.secondary },
  error: { padding: spacing.page, gap: 6, alignItems: 'center' },
  errorTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 24, borderRadius: radius.button, backgroundColor: colors.accent },
  retryText: { fontWeight: '700', color: colors.white },
  empty: { paddingHorizontal: 24, paddingVertical: 46, alignItems: 'center', gap: 4 },
  emptyTitle: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.text },
  emptyText: { fontSize: 13, lineHeight: 18, color: colors.secondary, textAlign: 'center' },
  footer: { paddingHorizontal: spacing.page, paddingTop: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.white },
  continue: { minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.button, backgroundColor: colors.accent },
  continueText: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: colors.white },
  disabled: { backgroundColor: colors.disabled },
  disabledText: { color: colors.disabledText },
  pressed: { opacity: 0.75 },
});
