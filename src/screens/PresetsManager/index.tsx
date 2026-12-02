import { useMemo, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, Text } from '@/components';
import { ROOT_ROUTES } from '@/constants';
import {
  getMostRecentFriday,
  getNearestPayday,
  getPaycheckSlotForDate,
  type FinancePreset,
  type PaycheckSlot,
} from '@/domain';
import { useFinanceAction, useToday } from '@/hooks';
import type { RootStackScreenProps } from '@/navigation/types';
import { haptics } from '@/services';
import {
  selectCurrentPaycheck,
  selectFinancePresets,
  selectFinanceSettings,
  useFinanceStore,
} from '@/store';
import { makeStyles } from '@/theme';
import { PresetEditorSheet } from './components/PresetEditorSheet';
import { PresetsListCard } from './components/PresetsListCard';
import { SlotTabBar } from './components/SlotTabBar';

export function PresetsManagerScreen({
  navigation,
  route,
}: RootStackScreenProps<typeof ROOT_ROUTES.PRESETS_MANAGER>): ReactElement {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const today = useToday();
  const applyAction = useFinanceAction();

  const presets = useFinanceStore(selectFinancePresets);
  const settings = useFinanceStore(selectFinanceSettings);
  const currentPaycheck = useFinanceStore(selectCurrentPaycheck);

  const anchorDate = settings?.anchorPaydayDate ?? getMostRecentFriday(today);
  const targetPaycheckKey =
    route.params?.paycheckKey ?? currentPaycheck?.paycheckKey ?? getNearestPayday(anchorDate, today);

  const [selectedSlot, setSelectedSlot] = useState<PaycheckSlot>(() =>
    getPaycheckSlotForDate(anchorDate, targetPaycheckKey),
  );
  const [editorState, setEditorState] = useState<
    { readonly mode: 'add' } | { readonly mode: 'edit'; readonly preset: FinancePreset } | null
  >(null);

  const slotPresets = useMemo(
    () =>
      presets
        .filter((preset) => preset.slot === selectedSlot || preset.slot === 'ALL')
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [presets, selectedSlot],
  );

  const handleApplyToCurrent = (): void => {
    void applyAction.run(async () => {
      const store = useFinanceStore.getState();
      await store.ensurePaycheckLoaded(targetPaycheckKey, today);
      await store.applyPresetSlot(targetPaycheckKey, selectedSlot);
      haptics.success();
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    });
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => navigation.goBack()}
            hitSlop={styles.hitSlop}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <Icon name="chevron-left" size={22} tone="text" />
          </Pressable>
          <Text variant="title" weight="semibold">
            Recurring Presets
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add preset"
          onPress={() => {
            haptics.selection();
            setEditorState({ mode: 'add' });
          }}
          hitSlop={styles.hitSlop}
          style={({ pressed }) => [styles.addPill, pressed && styles.pressed]}
        >
          <Icon name="plus" size={16} tone="accent" />
          <Text variant="bodySmall" weight="semibold" tone="accent">
            Add
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <SlotTabBar selectedSlot={selectedSlot} onSelectSlot={setSelectedSlot} />
        <PresetsListCard
          presets={slotPresets}
          selectedSlot={selectedSlot}
          onEdit={(preset) => setEditorState({ mode: 'edit', preset })}
        />
        {applyAction.error !== null ? (
          <Text variant="bodySmall" tone="danger">
            {applyAction.error}
          </Text>
        ) : null}
        <Button
          label="Apply to current paycheck"
          variant="secondary"
          disabled={applyAction.busy}
          onPress={handleApplyToCurrent}
          accessibilityLabel="Apply to current paycheck"
        />
      </ScrollView>

      {editorState !== null ? (
        <PresetEditorSheet
          preset={editorState.mode === 'edit' ? editorState.preset : null}
          defaultSlot={selectedSlot}
          onClose={() => setEditorState(null)}
        />
      ) : null}
    </View>
  );
}

export default PresetsManagerScreen;

const useStyles = makeStyles((theme) => ({
  root: {
    flex: theme.sizes.flexUnit,
    backgroundColor: theme.colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  backButton: {
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: theme.spacing.xs,
  },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  content: {
    padding: theme.spacing.lg,
    gap: theme.spacing.lg,
  },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
}));
