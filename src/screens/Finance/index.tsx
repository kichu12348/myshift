import { useState, type ReactElement } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Text } from '@/components';
import { ROOT_ROUTES } from '@/constants/routes';
import type { FinanceCheckItem } from '@/domain';
import { useFinanceAction } from '@/hooks';
import type { RootStackParamList } from '@/navigation/types';
import { useFinanceStore } from '@/store';
import { makeStyles } from '@/theme';
import { ActiveCheckSwitcher } from './components/ActiveCheckSwitcher';
import { BillEditorModal } from './components/BillEditorModal';
import { CheckCalendarModal, type CalendarModalInitialMode } from './components/CheckCalendarModal';
import { CheckChartModal } from './components/CheckChartModal';
import { CheckHeroCard } from './components/CheckHeroCard';
import { CheckItemsList } from './components/CheckItemsList';
import { EditCheckIncomeModal } from './components/EditCheckIncomeModal';
import { FinanceHeader } from './components/FinanceHeader';
import { useFinanceScreenData } from './hooks/useFinanceScreenData';

type BillModalState =
  { readonly mode: 'add' } | { readonly mode: 'edit'; readonly item: FinanceCheckItem };

export function FinanceScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const toggleAction = useFinanceAction();
  const data = useFinanceScreenData();

  const [calendarMode, setCalendarMode] = useState<CalendarModalInitialMode | null>(null);
  const [chartModalOpen, setChartModalOpen] = useState(false);
  const [incomeSheetOpen, setIncomeSheetOpen] = useState(false);
  const [billModal, setBillModal] = useState<BillModalState | null>(null);

  const hasActiveCheck =
    data.activeCheck !== null && data.shiftIncome !== null && data.summary !== null;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <FinanceHeader
        showChartButton={hasActiveCheck}
        onOpenChart={() => setChartModalOpen(true)}
        onOpenCalendar={() => setCalendarMode('browse')}
        onOpenTemplates={() => navigation.navigate(ROOT_ROUTES.FINANCE_TEMPLATES)}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {data.status === 'error' && data.checks.length === 0 ? (
          <View style={styles.errorBox}>
            <Text variant="bodySmall" tone="danger">
              {data.error ?? 'Could not load finance data'}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading finance"
              onPress={() => void useFinanceStore.getState().initialize()}
              hitSlop={styles.hitSlop}
              style={styles.retryPill}
            >
              <Text variant="bodySmall" weight="semibold" tone="accent">
                Retry
              </Text>
            </Pressable>
          </View>
        ) : data.activeCheck === null || data.shiftIncome === null || data.summary === null ? (
          <Card style={styles.emptyCard}>
            <Text variant="title" weight="semibold">
              No checks yet
            </Text>
            <Text variant="bodySmall" tone="muted">
              Plan custom date-range budgets using your shift earnings or custom templates.
            </Text>
            <Button label="Plan First Check" onPress={() => setCalendarMode('create')} />
          </Card>
        ) : (
          <>
            <ActiveCheckSwitcher
              check={data.activeCheck}
              hasPrevious={data.hasPrevious}
              hasNext={data.hasNext}
              onStep={data.stepCheck}
              onOpenCalendar={() => setCalendarMode('browse')}
              onNewCheck={() => setCalendarMode('create')}
            />
            <CheckHeroCard
              check={data.activeCheck}
              income={data.shiftIncome}
              summary={data.summary}
              onEditIncome={() => setIncomeSheetOpen(true)}
            />
            <CheckItemsList
              summary={data.summary}
              onAdd={() => setBillModal({ mode: 'add' })}
              onEdit={(item) => setBillModal({ mode: 'edit', item })}
              onTogglePaid={(itemId) =>
                void toggleAction.run(() => useFinanceStore.getState().toggleCheckItemPaid(itemId))
              }
            />
            {toggleAction.error !== null ? (
              <Text variant="bodySmall" tone="danger">
                {toggleAction.error}
              </Text>
            ) : null}
          </>
        )}
      </ScrollView>

      {calendarMode !== null ? (
        <CheckCalendarModal
          visible
          initialMode={calendarMode}
          today={data.today}
          weekStart={data.weekStart}
          checks={data.checks}
          checkTemplates={data.checkTemplates}
          activeCheck={data.activeCheck}
          resolvedShifts={data.resolvedShifts}
          templatesById={data.templatesById}
          onSelectCheckId={data.selectCheckId}
          onClose={() => setCalendarMode(null)}
        />
      ) : null}

      {incomeSheetOpen && data.activeCheck !== null && data.shiftIncome !== null ? (
        <EditCheckIncomeModal
          check={data.activeCheck}
          income={data.shiftIncome}
          onClose={() => setIncomeSheetOpen(false)}
        />
      ) : null}

      {billModal !== null && data.activeCheck !== null && data.shiftIncome !== null ? (
        <BillEditorModal
          check={data.activeCheck}
          effectiveIncome={data.shiftIncome.effectiveIncome}
          items={data.activeItems}
          item={billModal.mode === 'edit' ? billModal.item : null}
          onClose={() => setBillModal(null)}
        />
      ) : null}

      {chartModalOpen &&
      data.activeCheck !== null &&
      data.shiftIncome !== null &&
      data.summary !== null ? (
        <CheckChartModal
          check={data.activeCheck}
          income={data.shiftIncome}
          summary={data.summary}
          onClose={() => setChartModalOpen(false)}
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
    paddingHorizontal: theme.spacing.lg,
  },
  content: {
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xxxl,
    gap: theme.spacing.lg,
  },
  errorBox: {
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: theme.sizes.hairline,
    borderColor: theme.colors.border,
  },
  retryPill: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.sizes.pillPaddingVertical,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.accentSoft,
  },
  emptyCard: {
    gap: theme.spacing.md,
  },
  hitSlop: {
    top: theme.spacing.xs,
    bottom: theme.spacing.xs,
    left: theme.spacing.xs,
    right: theme.spacing.xs,
  },
}));
