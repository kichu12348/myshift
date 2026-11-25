import { useState, type ReactElement } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components';
import { FinanceSegments } from '@/components/FinanceSegments';
import { MONTH_NAMES } from '@/constants';
import type { PaycheckViewFilter } from '@/domain';
import { useFinanceStore } from '@/store';
import { makeStyles } from '@/theme';
import { formatMonthDayRange } from '@/utils';
import { EarningsBreakdownCard } from './components/EarningsBreakdownCard';
import { FinanceModals, type FinanceModalState } from './components/FinanceModals';
import { FinanceMonthHeader } from './components/FinanceMonthHeader';
import { GrossPayHeroCard } from './components/GrossPayHeroCard';
import { WaterfallExpenseList } from './components/WaterfallExpenseList';
import { useFinanceMonth } from './hooks/useFinanceMonth';

export function FinanceScreen(): ReactElement {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const view = useFinanceMonth();
  const { cycle, filter, monthKey } = view;
  const multi = cycle.periods.length > 1;
  const [modal, setModal] = useState<FinanceModalState | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const storeError = useFinanceStore((s) => s.error);

  const run = (action: Promise<void>): void => {
    setActionError(null);
    void action.catch((e: unknown) =>
      setActionError(e instanceof Error ? e.message : 'Could not update budget'),
    );
  };

  const dateRange =
    formatMonthDayRange(view.range.start, view.range.end) +
    (view.overtime > 0 ? ' · ' + Number(view.overtime.toFixed(2)) + 'h OT' : '');

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <FinanceMonthHeader
        monthTitle={(MONTH_NAMES[view.month.month - 1] ?? '') + ' ' + view.month.year}
        goToCurrentMonth={view.currentMonth}
        goToPreviousMonth={() => view.changeMonth(-1)}
        goToNextMonth={() => view.changeMonth(1)}
      />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {(actionError || storeError) && (
          <Text tone="danger" variant="bodySmall">
            {actionError ?? storeError}
          </Text>
        )}
        {multi && (
          <FinanceSegments<PaycheckViewFilter>
            label="Paycheck view"
            options={[
              ...cycle.periods.map((p) => ({
                label: 'P' + p.paycheckIndex,
                value: p.paycheckIndex,
              })),
              { label: 'All', value: 'all' },
            ]}
            value={filter}
            onChange={useFinanceStore.getState().setActivePaycheckFilter}
          />
        )}
        <GrossPayHeroCard
          dailyAllowance={view.daily}
          effectiveStartDate={view.range.start}
          effectiveEndDate={view.range.end}
          paydayDate={view.payday}
          onOpenCutoffModal={() => setModal({ kind: 'gross' })}
        />
        <EarningsBreakdownCard
          isManualGross={view.manual}
          grossPay={view.gross}
          totalDeductions={view.taxes}
          takeHomePay={view.takeHome}
          dateRangeText={dateRange}
          onPressGross={() => setModal({ kind: 'gross' })}
        />
        <WaterfallExpenseList
          items={view.items}
          showSlots={multi && filter === 'all'}
          unallocated={view.unallocated}
          onTogglePaid={(id) => run(useFinanceStore.getState().toggleEntryPaid(monthKey, id))}
          onAddItem={() => setModal({ kind: 'entry' })}
          onCopyStructure={() => setModal({ kind: 'copy' })}
          onPressItem={(entry) => setModal({ kind: 'entry', entry })}
        />
      </ScrollView>
      <FinanceModals
        modal={modal}
        view={view}
        onClose={() => setModal(null)}
        onError={setActionError}
      />
    </View>
  );
}

export default FinanceScreen;

const useStyles = makeStyles((theme) => ({
  root: { flex: 1, backgroundColor: theme.colors.background },
  scroll: {
    gap: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.xxl,
  },
}));
