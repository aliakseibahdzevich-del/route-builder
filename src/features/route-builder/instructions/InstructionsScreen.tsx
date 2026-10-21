import { useEffect, useRef, useState, type ComponentRef, type ReactElement } from 'react';
import { Redirect, router, usePreventRemove } from 'expo-router';
import { ActivityIndicator, FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RouteHeader } from '../components/RouteHeader';
import { validateDraft } from '../state/draft';
import { useRouteDraft } from '../state/draft-provider';
import { colors, radius, spacing } from '../theme';
import type { RouteStop } from '../types';
import { InstructionCard } from './InstructionCard';

export function InstructionsScreen(): ReactElement {
  const { draft, dispatch, submission, submit, startNewRoute, isLocked } = useRouteDraft();
  const [attempted, setAttempted] = useState(false);
  const [clearedErrors, setClearedErrors] = useState<Set<string>>(() => new Set());
  const locked = submission.status === 'submitting' || submission.status === 'success';
  const disablePrevention = usePreventRemove(locked);
  const list = useRef<FlatList<RouteStop>>(null);
  const inputs = useRef(new Map<string, ComponentRef<typeof TextInput>>());
  const inputOffsets = useRef(new Map<string, number>());
  const pendingFocus = useRef<string | null>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollFailed = useRef(false);
  const validation = validateDraft(draft);

  function cancelFocus() {
    pendingFocus.current = null;
    if (focusTimer.current !== null) clearTimeout(focusTimer.current);
    focusTimer.current = null;
  }

  function dismissKeyboard() {
    cancelFocus();
    TextInput.State.currentlyFocusedInput()?.blur();
    Keyboard.dismiss();
  }

  useEffect(() => () => {
    if (focusTimer.current !== null) clearTimeout(focusTimer.current);
  }, []);

  function focusInvalid(stopId: string) {
    cancelFocus();
    pendingFocus.current = stopId;
    // A mounted editor can be focused directly from the Finish press. A cell
    // outside FlatList's render window gets its one focus when it mounts.
    let focused = false;
    const mountedInput = inputs.current.get(stopId);
    if (mountedInput) {
      mountedInput.focus();
      focused = true;
    }
    function alignAndFocusOnce() {
      if (pendingFocus.current !== stopId) return;
      const index = draft.stops.findIndex(({ stop }) => stop.id === stopId);
      if (index < 0 || list.current === null) return;
      scrollFailed.current = false;
      // Align the editor, not a potentially tall wrapped card heading. This
      // leaves room for both the field and its error above the fixed footer.
      list.current.scrollToIndex({ index, animated: false, viewPosition: 0, viewOffset: 0 - (inputOffsets.current.get(stopId) ?? 0) });
      const input = inputs.current.get(stopId);
      if (!scrollFailed.current && input) {
        if (!focused) {
          input.focus();
          focused = true;
        }
        focusTimer.current = null;
      } else {
        // Unmeasured cells mount after the approximate scroll. Retry with their
        // actual layout before focusing, including cards outside the render window.
        focusTimer.current = setTimeout(alignAndFocusOnce, 100);
      }
    }
    // Allow error messages to render and change the measured card heights first.
    focusTimer.current = setTimeout(alignAndFocusOnce, 100);
  }

  function alignPendingError() {
    const stopId = pendingFocus.current;
    if (stopId === null) return;
    const index = draft.stops.findIndex(({ stop }) => stop.id === stopId);
    if (index < 0) return;
    list.current?.scrollToIndex({ index, animated: false, viewPosition: 0, viewOffset: 0 - (inputOffsets.current.get(stopId) ?? 0) });
  }

  function edit(stopId: string, text: string) {
    if (isLocked()) return;
    cancelFocus();
    if (clearedErrors.has(stopId)) setClearedErrors(previous => {
      const next = new Set(previous);
      next.delete(stopId);
      return next;
    });
    dispatch({ type: 'setInstructions', stopId, text });
  }

  if (draft.stops.length === 0) return <Redirect href="/" />;

  if (submission.status === 'success') return <SafeAreaView style={styles.screen}>
    <RouteHeader current="instructions" />
    <View style={styles.success} accessibilityLiveRegion="polite">
      <Text style={styles.successTitle}>Route created</Text>
      <Text style={styles.ready}>{submission.route?.id}</Text>
      <Pressable accessibilityRole="button" style={styles.finish} onPress={() => {
        startNewRoute();
        disablePrevention();
        router.dismissTo('/');
      }}><Text style={styles.finishText}>Start new route</Text></Pressable>
    </View>
  </SafeAreaView>;

  return <SafeAreaView style={styles.screen}>
    <RouteHeader current="instructions" />
    <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <FlatList ref={list} data={draft.stops} keyExtractor={item => item.stop.id} extraData={{ attempted, clearedErrors, locked }}
        accessibilityLabel="Stop instructions" style={styles.body} contentContainerStyle={styles.content}
        onLayout={alignPendingError}
        onResponderRelease={dismissKeyboard}
        onScrollBeginDrag={dismissKeyboard}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" removeClippedSubviews={false}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          scrollFailed.current = true;
          list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false });
        }}
        renderItem={({ item }) => <InstructionCard item={item} disabled={locked}
          error={attempted && !clearedErrors.has(item.stop.id) ? validation.errorsByStopId[item.stop.id] : undefined}
          onInputLayout={y => inputOffsets.current.set(item.stop.id, y)}
          inputRef={input => {
            if (input) inputs.current.set(item.stop.id, input);
            else inputs.current.delete(item.stop.id);
          }}
          onChange={text => edit(item.stop.id, text)}
          onClear={() => {
            if (isLocked()) return;
            cancelFocus();
            setClearedErrors(previous => new Set(previous).add(item.stop.id));
            dispatch({ type: 'clearInstructions', stopId: item.stop.id });
          }}
          onRemove={() => {
            if (isLocked()) return;
            cancelFocus();
            dispatch({ type: 'removeStop', stopId: item.stop.id });
          }} />}
      />
      <View style={styles.footer}>
        {submission.status === 'submitting' && <View accessibilityLiveRegion="polite"><ActivityIndicator color={colors.accent} /><Text style={styles.ready}>Creating route…</Text></View>}
        {submission.error && <View accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Text style={styles.error}>{submission.outcomeUnknown
            ? 'Route creation could not be confirmed. Retrying may create a duplicate.'
            : submission.error.status === 429 ? 'Please wait before retrying.' : 'Route was not created. Check your details and try again.'}</Text>
          {submission.error.status === 422 && submission.error.fields?.stops && <Text style={styles.error}>{submission.error.fields.stops}</Text>}
        </View>}
        <Pressable accessibilityRole="button" disabled={locked || submission.retryAt !== null} style={[styles.finish, (locked || submission.retryAt !== null) && styles.disabled]} onPress={() => {
          if (isLocked()) return;
          setAttempted(true);
          setClearedErrors(new Set());
          const firstInvalid = draft.stops.find(({ stop }) => validation.errorsByStopId[stop.id] !== undefined);
          if (firstInvalid) focusInvalid(firstInvalid.stop.id);
          else { cancelFocus(); void submit(); }
        }}><Text style={styles.finishText}>{submission.outcomeUnknown ? 'Retry anyway' : 'Finish instructions'}</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={locked} style={styles.back} onPress={() => {
          if (isLocked()) return;
          cancelFocus();
          router.dismissTo('/');
        }}><Text style={styles.backText}>Back to Stops</Text></Pressable>
      </View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  success: { padding: spacing.page, gap: 16, flex: 1, justifyContent: 'center' },
  successTitle: { fontSize: 24, fontWeight: '700', color: colors.text, textAlign: 'center' },
  error: { fontSize: 13, lineHeight: 18, color: '#A52D35', textAlign: 'center' },
  disabled: { backgroundColor: colors.disabled },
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
