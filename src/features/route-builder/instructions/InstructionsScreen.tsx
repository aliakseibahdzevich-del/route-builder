import { useEffect, useRef, useState, type ComponentRef, type ReactElement } from 'react';
import { Redirect, router } from 'expo-router';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RouteHeader } from '../components/RouteHeader';
import { validateDraft } from '../state/draft';
import { useRouteDraft } from '../state/draft-provider';
import { colors, radius, spacing } from '../theme';
import type { RouteStop } from '../types';
import { InstructionCard } from './InstructionCard';

export function InstructionsScreen(): ReactElement {
  const { draft, dispatch } = useRouteDraft();
  const [attempted, setAttempted] = useState(false);
  const [ready, setReady] = useState(false);
  const list = useRef<FlatList<RouteStop>>(null);
  const inputs = useRef(new Map<string, ComponentRef<typeof TextInput>>());
  const pendingFocus = useRef<string | null>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollFailed = useRef(false);
  const validation = validateDraft(draft);

  function cancelFocus() {
    pendingFocus.current = null;
    if (focusTimer.current !== null) clearTimeout(focusTimer.current);
    focusTimer.current = null;
  }

  useEffect(() => () => {
    if (focusTimer.current !== null) clearTimeout(focusTimer.current);
  }, []);

  function focusInvalid(stopId: string) {
    cancelFocus();
    pendingFocus.current = stopId;
    function attemptFocus() {
      if (pendingFocus.current !== stopId) return;
      const index = draft.stops.findIndex(({ stop }) => stop.id === stopId);
      if (index < 0 || list.current === null) return;
      scrollFailed.current = false;
      list.current.scrollToIndex({ index, animated: false, viewPosition: 0 });
      const input = inputs.current.get(stopId);
      if (!scrollFailed.current && input) {
        input.focus();
        cancelFocus();
      } else {
        // Unmeasured cells mount after the approximate scroll. Retry with their
        // actual layout before focusing, including cards outside the render window.
        focusTimer.current = setTimeout(attemptFocus, 100);
      }
    }
    // Allow error messages to render and change the measured card heights first.
    focusTimer.current = setTimeout(attemptFocus, 100);
  }

  function edit(stopId: string, text: string) {
    cancelFocus();
    setReady(false);
    dispatch({ type: 'setInstructions', stopId, text });
  }

  if (draft.stops.length === 0) return <Redirect href="/" />;

  return <SafeAreaView style={styles.screen}>
    <RouteHeader current="instructions" />
    <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <FlatList ref={list} data={draft.stops} keyExtractor={item => item.stop.id} extraData={attempted}
        accessibilityLabel="Stop instructions" style={styles.body} contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" removeClippedSubviews={false}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          scrollFailed.current = true;
          list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
        }}
        renderItem={({ item }) => <InstructionCard item={item}
          error={attempted ? validation.errorsByStopId[item.stop.id] : undefined}
          inputRef={input => {
            if (input) inputs.current.set(item.stop.id, input);
            else inputs.current.delete(item.stop.id);
          }}
          onChange={text => edit(item.stop.id, text)}
          onClear={() => {
            cancelFocus();
            setReady(false);
            dispatch({ type: 'clearInstructions', stopId: item.stop.id });
          }}
          onRemove={() => {
            cancelFocus();
            setReady(false);
            dispatch({ type: 'removeStop', stopId: item.stop.id });
          }} />}
      />
      <View style={styles.footer}>
        {ready && <Text accessibilityLiveRegion="polite" style={styles.ready}>Instructions ready</Text>}
        <Pressable accessibilityRole="button" style={styles.finish} onPress={() => {
          setAttempted(true);
          setReady(validation.canSubmit);
          const firstInvalid = draft.stops.find(({ stop }) => validation.errorsByStopId[stop.id] !== undefined);
          if (firstInvalid) focusInvalid(firstInvalid.stop.id);
        }}><Text style={styles.finishText}>Finish instructions</Text></Pressable>
        <Pressable accessibilityRole="button" style={styles.back} onPress={() => {
          cancelFocus();
          router.dismissTo('/');
        }}><Text style={styles.backText}>Back to Stops</Text></Pressable>
      </View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.instructionsBackground },
  body: { flex: 1 },
  content: { padding: spacing.page, gap: spacing.gap },
  footer: { paddingHorizontal: spacing.page, paddingTop: 12, gap: 4 },
  finish: { minHeight: 52, borderRadius: radius.button, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  finishText: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: colors.white },
  back: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  backText: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: colors.accent },
  ready: { fontSize: 13, lineHeight: 18, color: colors.accent, textAlign: 'center', paddingBottom: 4 },
});
