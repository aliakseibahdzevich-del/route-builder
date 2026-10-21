import { useState, type ComponentRef, type ReactElement, type Ref } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radius } from '../theme';
import type { RouteStop } from '../types';

interface InstructionCardProps {
  item: RouteStop;
  disabled?: boolean;
  error?: string;
  onChange: (text: string) => void;
  onClear: () => void;
  onRemove: () => void;
  onInputLayout?: (y: number) => void;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
}

export function InstructionCard({ item, error, onChange, onClear, onRemove, onInputLayout, inputRef, disabled = false }: InstructionCardProps): ReactElement {
  const [focused, setFocused] = useState(false);
  return <View style={styles.card} testID={`instruction-card-${item.stop.id}`}>
    <View style={[styles.heading, focused && styles.focused]}>
      <Text style={styles.name}>{item.stop.name}</Text>
      <Text style={styles.quantity} accessibilityLabel={`${item.packages} ${item.packages === 1 ? 'package' : 'packages'}`}>{item.packages}×</Text>
    </View>
    <Text style={styles.address}>{item.stop.address}</Text>
    <TextInput ref={inputRef} accessibilityLabel={`Instructions for ${item.stop.name}`}
      onLayout={event => onInputLayout?.(event.nativeEvent.layout.y)}
      editable={!disabled} accessibilityState={{ disabled }} accessibilityHint={error} multiline maxLength={200}
      placeholder="Special instructions for the driver…" placeholderTextColor={colors.secondary}
      value={item.instructions} onChangeText={onChange} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      textAlignVertical="top" selectionColor={colors.accent} style={[styles.input, focused && styles.focused, error && styles.invalid]} />
    {error && <View style={styles.errorRow}>
      <View style={styles.errorIcon} accessible={false}><Text style={styles.errorIconText}>!</Text></View>
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>
    </View>}
    <View style={styles.actions}>
      <Text style={styles.counter}>{item.instructions.length}/200</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Clear all instructions for ${item.stop.name}`} disabled={disabled} onPress={onClear} style={styles.action}>
        <Text style={styles.actionText}>Clear all</Text>
      </Pressable>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.stop.name} from route`} disabled={disabled} onPress={onRemove} style={styles.remove}>
      <Text style={styles.removeText}>Remove from route</Text>
    </Pressable>
    <Text style={styles.saved}>Saved for this session</Text>
  </View>;
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10, gap: 5, borderRadius: radius.card, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.border },
  name: { flex: 1, fontSize: 15, lineHeight: 23, color: colors.text },
  quantity: { fontSize: 13, fontWeight: '600', color: colors.accent, fontVariant: ['tabular-nums'] },
  address: { fontSize: 11, lineHeight: 15, color: colors.accent },
  input: { height: 112, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white, fontSize: 15, lineHeight: 23, color: colors.text },
  focused: { borderColor: colors.accent },
  invalid: { borderColor: colors.validation },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorIcon: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.validation, alignItems: 'center', justifyContent: 'center' },
  errorIconText: { fontSize: 14, lineHeight: 18, fontWeight: '700', color: colors.white },
  error: { flex: 1, fontSize: 12, lineHeight: 17, color: colors.validationText },
  actions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  counter: { fontSize: 12, lineHeight: 16, color: colors.secondary, fontVariant: ['tabular-nums'] },
  action: { minWidth: 44, minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  actionText: { fontSize: 12, lineHeight: 16, color: colors.secondary, textDecorationLine: 'underline' },
  remove: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  removeText: { fontSize: 13, lineHeight: 18, color: colors.text },
  saved: { fontSize: 11, lineHeight: 15, color: colors.secondary, textAlign: 'center' },
});
