import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components';
import { ROOT_ROUTES } from '@/constants/routes';
import {
  computePaycheckSummary,
  getMostRecentFriday,
  getNearestPayday,
  getPaycheckSlotForDate,
  stepPayday,
  type LocalDate,
  type PaycheckItem,
} from '@/domain';
import { useFinanceAction, useToday } from '@/hooks';
import type { RootStackParamList } from '@/navigation/types';
import {
  selectCurrentPaycheck,
  selectFinanceError,
  selectFinanceSettings,
  selectFinanceStatus,
  selectPaycheckItems,
  useFinanceStore,
} from '@/store';
import { makeStyles } from '@/theme';
import { BillEditorSheet } from './components/BillEditorSheet';
import { EditPaycheckAmountSheet } from './components/EditPaycheckAmountSheet';
import { FinanceHeader } from './components/FinanceHeader';
import { PaycheckHeroCard } from './components/PaycheckHeroCard';
import { PaycheckItemsList } from './components/PaycheckItemsList';
import { PaycheckNavigator } from './components/PaycheckNavigator';
import { PaydaySetupSheet } from './components/PaydaySetupSheet';
import { SwitchPresetSheet } from './components/SwitchPresetSheet';

type BillModalState = { readonly mode: 'add' } | { readonly mode: 'edit'; readonly item: PaycheckItem };

export function FinanceScreen(): ReactElement {
  const today = useToday();
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const settings = useFinanceStore(selectFinanceSettings);
  const paycheck = useFinanceStore(selectCurrentPaycheck);
  const items = useFinanceStore(selectPaycheckItems);
  const status = useFinanceStore(selectFinanceStatus);
  const error = useFinanceStore(selectFinanceError);

  const [selectedKey, setSelectedKey] = useState<LocalDate | null>(null);
  const [amountSheetOpen, setAmountSheetOpen] = useState(false);
  const [setupSheetOpen, setSetupSheetOpen] = useState(false);
  const [presetSheetOpen, setPresetSheetOpen] = useState(false);
  const [billModal, setBillModal] = useState<BillModalState | null>(null);
  const toggleAction = useFinanceAction();

  const anchorDate = settings?.anchorPaydayDate ?? getMostRecentFriday(today);
  const currentNearestPayday = useMemo(() => getNearestPayday(anchorDate, today), [anchorDate, today]);
  const activeKey = selectedKey ?? currentNearestPayday;
  const activeSlot =
    paycheck?.paycheckKey === activeKey
      ? paycheck.slot
      : getPaycheckSlotForDate(anchorDate, activeKey);

  useEffect(() => {
    if (selectedKey === null && settings !== null) {
      setSelectedKey(getNearestPayday(settings.anchorPaydayDate, today));
    }
  }, [selectedKey, settings, today]);

  const loadActivePaycheck = useCallback(() => {
    void useFinanceStore.getState().ensurePaycheckLoaded(activeKey, today);
  }, [activeKey, today]);

  useFocusEffect(loadActivePaycheck);

  const summary = useMemo(
    () => (paycheck !== null ? computePaycheckSummary(paycheck.amount, items) : null),
    [paycheck, items],
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FinanceHeader
          onOpenPresets={() =>
            navigation.navigate(ROOT_ROUTES.PRESETS_MANAGER, { paycheckKey: activeKey })
          }
          onOpenPaydaySetup={() => setSetupSheetOpen(true)}
        />
        <PaycheckNavigator
          paycheckKey={activeKey}
          slot={activeSlot}
          isCurrent={activeKey === currentNearestPayday}
          onStep={(delta) => setSelectedKey(stepPayday(activeKey, delta))}
          onPressDate={() =>
            activeKey !== currentNearestPayday
              ? setSelectedKey(currentNearestPayday)
              : setSetupSheetOpen(true)
          }
          onPressSlot={() => setPresetSheetOpen(true)}
        />
        {status === 'error' ? (
          <View style={styles.errorBox}>
            <Text variant="bodySmall" tone="danger">
              {error ?? 'Could not load paycheck'}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading paycheck"
              onPress={loadActivePaycheck}
              hitSlop={styles.hitSlop}
              style={styles.retryPill}
            >
              <Text variant="bodySmall" weight="semibold" tone="accent">
                Retry
              </Text>
            </Pressable>
          </View>
        ) : paycheck !== null && summary !== null && paycheck.paycheckKey === activeKey ? (
          <>
            <PaycheckHeroCard
              amount={paycheck.amount}
              summary={summary}
              onEditAmount={() => setAmountSheetOpen(true)}
            />
            <PaycheckItemsList
              summary={summary}
              onAdd={() => setBillModal({ mode: 'add' })}
              onEdit={(item) => setBillModal({ mode: 'edit', item })}
              onTogglePaid={(itemId) =>
                void toggleAction.run(() =>
                  useFinanceStore.getState().toggleItemPaid(paycheck.paycheckKey, itemId),
                )
              }
            />
            {toggleAction.error !== null ? (
              <Text variant="bodySmall" tone="danger">
                {toggleAction.error}
              </Text>
            ) : null}
          </>
        ) : null}
      </ScrollView>
      {amountSheetOpen && paycheck !== null ? (
        <EditPaycheckAmountSheet paycheck={paycheck} onClose={() => setAmountSheetOpen(false)} />
      ) : null}
      {billModal !== null && paycheck !== null ? (
        <BillEditorSheet
          paycheck={paycheck}
          items={items}
          item={billModal.mode === 'edit' ? billModal.item : null}
          onClose={() => setBillModal(null)}
        />
      ) : null}
      {setupSheetOpen && settings !== null ? (
        <PaydaySetupSheet
          settings={settings}
          activePaycheckKey={activeKey}
          onSavedAnchor={(nextAnchor) => setSelectedKey(nextAnchor)}
          onClose={() => setSetupSheetOpen(false)}
        />
      ) : null}
      {presetSheetOpen && paycheck !== null ? (
        <SwitchPresetSheet
          paycheckKey={paycheck.paycheckKey}
          currentSlot={paycheck.slot}
          onClose={() => setPresetSheetOpen(false)}
        />
      ) : null}
    </View>
  );
}

export default FinanceScreen;

const useStyles = makeStyles((theme) => ({
  root: {
    flex: theme.sizes.flexUnit,
    backgroundColor: theme.colors.background,
  },
  content: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xxxl + theme.sizes.tabBarHeight,
    gap: theme.spacing.lg,
  },
  errorBox: {
    gap: theme.spacing.sm,
    alignItems: 'flex-start',
  },
  retryPill: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
}));
