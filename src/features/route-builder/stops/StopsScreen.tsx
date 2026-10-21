import { useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useStopsCatalog } from '../api/catalog-provider';
import { RouteHeader } from '../components/RouteHeader';
import { useRouteDraft } from '../state/draft-provider';
import { colors, radius, spacing } from '../theme';
import { filterStops, groupStops } from './filter-stops';
import { StopRow } from './StopRow';
import { SelectedStopsBar } from './SelectedStopsBar';
import { QuantityModal } from './QuantityModal';
import type { Stop } from '../types';

export function StopsScreen() {
  const { stops, status, retryAt, reload } = useStopsCatalog();
  const { draft, dispatch, submission, isLocked } = useRouteDraft();
  const locked = submission.status === 'submitting' || submission.status === 'success';
  const [query, setQuery] = useState('');
  const [quantityStopId, setQuantityStopId] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<'single' | Stop | null>(null);
  const sections = useMemo(() => groupStops(filterStops(stops, query)), [stops, query]);
  const selected = useMemo(() => new Map(draft.stops.map(entry => [entry.stop.id, entry])), [draft.stops]);
  const quantityStop = draft.stops.find(({ stop }) => stop.id === quantityStopId) ?? null;
  function selectStop(stop: Stop) {
    if (isLocked()) return;
    if (draft.mode === 'single' && !selected.has(stop.id) && draft.stops[0]?.instructions.length > 0) {
      setConfirmation(stop);
    } else {
      dispatch({ type: 'selectStop', stop });
    }
  }
  const retryDisabled = retryAt !== null;
  return <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
    <RouteHeader current="stops" />
    <View style={styles.modes}>
      {(['single', 'multi'] as const).map(mode => <Pressable key={mode} accessibilityRole="button"
        accessibilityLabel={mode === 'single' ? 'One stop' : 'Multi-stop route'} disabled={locked} accessibilityState={{ selected: draft.mode === mode, disabled: locked }}
        onPress={() => {
          if (isLocked()) return;
          if (mode === 'single' && draft.stops.length > 1) setConfirmation('single');
          else dispatch({ type: 'setMode', mode });
        }} style={[styles.mode, draft.mode === mode && styles.activeMode]}>
        <Text style={[styles.modeTitle, draft.mode === mode && styles.activeModeText]}>{mode === 'single' ? 'One stop' : 'Multi-stop route'}</Text>
        <Text style={[styles.modeSubtitle, draft.mode === mode && styles.activeModeText]}>{mode === 'single' ? 'Single delivery' : 'Several stops'}</Text>
      </Pressable>)}
    </View>
    <View style={styles.searchArea}>
      <View style={styles.search}>
        <TextInput accessibilityLabel="Search stops" placeholder="Search by name, street, or phone"
          editable={!locked} placeholderTextColor={colors.secondary} value={query} onChangeText={setQuery}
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
      renderItem={({ item }) => <StopRow disabled={locked} stop={item} selected={selected.has(item.id)} packages={selected.get(item.id)?.packages} onPress={() => selectStop(item)} onQuantityPress={() => { if (!isLocked()) setQuantityStopId(item.id); }} />}
      ListEmptyComponent={status === 'ready' ? <View style={styles.empty}>
        <Text style={styles.emptyTitle}>{query.trim() ? 'No stop found' : 'No stops available'}</Text>
        <Text style={styles.emptyText}>{query.trim() ? 'Try another name, street, or phone number.' : 'The directory is currently empty.'}</Text>
      </View> : undefined}
    />
    <SelectedStopsBar />
    <QuantityModal stop={locked ? null : quantityStop} onClose={() => setQuantityStopId(null)} onSave={packages => {
      if (quantityStop !== null) dispatch({ type: 'setPackages', stopId: quantityStop.stop.id, packages });
      setQuantityStopId(null);
    }} />
    {!locked && confirmation !== null && <Modal transparent animationType="fade" onRequestClose={() => setConfirmation(null)}>
      <SafeAreaView style={styles.overlay}>
        <View style={styles.dialog} accessibilityViewIsModal onAccessibilityEscape={() => setConfirmation(null)}>
          <Text style={styles.dialogTitle}>{confirmation === 'single' ? 'Keep only the first stop?' : 'Replace this stop?'}</Text>
          <Text style={styles.secondary}>{confirmation === 'single'
            ? 'The first stop will keep its packages and instructions. Other stops will be removed.'
            : 'The current stop and its instructions will be removed.'}</Text>
          <Pressable accessibilityRole="button" style={styles.confirm} onPress={() => {
            if (confirmation === 'single') dispatch({ type: 'setMode', mode: 'single' });
            else dispatch({ type: 'selectStop', stop: confirmation });
            setConfirmation(null);
          }}><Text style={styles.retryText}>{confirmation === 'single' ? 'Keep first stop' : 'Replace stop'}</Text></Pressable>
          <Pressable accessibilityRole="button" style={styles.cancel} onPress={() => setConfirmation(null)}><Text style={styles.modeTitle}>Cancel</Text></Pressable>
        </View>
      </SafeAreaView>
    </Modal>}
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
  modes: { marginHorizontal: spacing.page, marginTop: 12, padding: 4, flexDirection: 'row', borderWidth: 1, borderColor: colors.border, borderRadius: radius.button, backgroundColor: colors.white },
  mode: { flex: 1, minHeight: 52, paddingHorizontal: 8, paddingVertical: 7, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  activeMode: { backgroundColor: colors.accent },
  modeTitle: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: colors.text, textAlign: 'center' },
  modeSubtitle: { fontSize: 11, lineHeight: 15, color: colors.secondary, textAlign: 'center' },
  activeModeText: { color: colors.white },
  overlay: { flex: 1, padding: spacing.page, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(10,25,35,0.25)' },
  dialog: { width: 320, maxWidth: '100%', padding: 20, gap: 12, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  dialogTitle: { fontSize: 18, lineHeight: 24, fontWeight: '700', color: colors.text },
  confirm: { minHeight: 44, padding: 10, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  cancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.button, borderWidth: 1, borderColor: colors.border },
  disabled: { backgroundColor: colors.disabled },
});
