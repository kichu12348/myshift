import type { ReactElement } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { BarChart, PieChart, type barDataItem, type pieDataItem } from 'react-native-gifted-charts';
import { Card, Text, resolveFinanceColor } from '@/components';
import {
  formatCompactChartAxisLabel,
  type CheckChartDataset,
  type CheckChartEntry,
} from '@/domain';
import { makeStyles, useTheme } from '@/theme';
import { formatCurrency } from '@/utils';

export type CheckChartMode = 'pie' | 'bar';

export interface CheckChartVisualCardProps {
  readonly mode: CheckChartMode;
  readonly dataset: CheckChartDataset;
  readonly selectedId: string | null;
  readonly selectedEntry: CheckChartEntry | null;
  readonly reduceMotion: boolean;
  readonly onSelectEntry: (id: string) => void;
}

const CHART_ANIMATION_MS = 220;
const BAR_LOWLIGHT_OPACITY = 0.35;
const BAR_SECTIONS = 4;
const REF_DASH = 4;

/**
 * Interactive chart surface rendering either a focusable Donut/Pie chart
 * or a Bar graph with a dashed paycheck income reference line.
 */
export function CheckChartVisualCard({
  mode,
  dataset,
  selectedId,
  selectedEntry,
  reduceMotion,
  onSelectEntry,
}: CheckChartVisualCardProps): ReactElement {
  const { width: screenWidth } = useWindowDimensions();
  const { theme } = useTheme();
  const styles = useStyles();

  const selectedIndex =
    selectedId !== null ? dataset.entries.findIndex((entry) => entry.id === selectedId) : -1;
  const chartContainerWidth = Math.min(
    screenWidth - theme.spacing.lg * 4,
    theme.sizes.dialogMaxWidth,
  );
  const barChartWidth = Math.max(
    theme.sizes.statCardMinHeight * 2,
    chartContainerWidth - theme.sizes.chartYAxisWidth,
  );

  const pieData: pieDataItem[] = dataset.entries.map((entry) => ({
    value: entry.amount,
    color: resolveFinanceColor(entry.colorKey, theme),
    tooltipText: entry.label,
    focused: entry.id === selectedId,
    onPress: () => onSelectEntry(entry.id),
  }));

  const barData: barDataItem[] = dataset.entries.map((entry) => ({
    value: entry.amount,
    label: entry.shortLabel,
    frontColor: resolveFinanceColor(entry.colorKey, theme),
    onPress: () => onSelectEntry(entry.id),
  }));

  const centerTitle = selectedEntry !== null ? selectedEntry.label : 'Paycheck';
  const centerValue =
    selectedEntry !== null
      ? formatCurrency(selectedEntry.amount)
      : formatCurrency(dataset.totalIncome);
  const centerSub =
    selectedEntry !== null
      ? `${selectedEntry.pctOfIncome ?? selectedEntry.sharePct}%`
      : dataset.isOverdrawn
        ? 'Overdrawn'
        : `${formatCurrency(dataset.remainingBalance)} left`;

  return (
    <Card style={styles.card}>
      {mode === 'pie' ? (
        <View style={styles.pieWrap} accessibilityLabel="Paycheck allocation pie chart">
          <PieChart
            data={pieData}
            donut
            radius={theme.sizes.chartPieRadius}
            innerRadius={theme.sizes.chartPieInnerRadius}
            extraRadius={theme.sizes.chartPieExtraRadius}
            innerCircleColor={theme.colors.surface}
            strokeWidth={theme.sizes.selectedBorder}
            strokeColor={theme.colors.surface}
            focusOnPress
            toggleFocusOnPress={false}
            isAnimated={!reduceMotion}
            animationDuration={CHART_ANIMATION_MS}
            {...(selectedIndex >= 0 ? { focusedPieIndex: selectedIndex } : {})}
            centerLabelComponent={() => (
              <View style={styles.centerLabel}>
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {centerTitle}
                </Text>
                <Text variant="body" weight="semibold" tabularNums numberOfLines={1}>
                  {centerValue}
                </Text>
                <Text
                  variant="micro"
                  tone={selectedEntry === null && dataset.isOverdrawn ? 'danger' : 'accent'}
                  weight="semibold"
                  tabularNums
                >
                  {centerSub}
                </Text>
              </View>
            )}
          />
        </View>
      ) : (
        <View style={styles.barWrap} accessibilityLabel="Paycheck allocation bar chart">
          <BarChart
            data={barData}
            width={barChartWidth}
            height={theme.sizes.chartBarHeight}
            barWidth={theme.sizes.chartBarWidth}
            spacing={theme.sizes.chartBarSpacing}
            initialSpacing={theme.spacing.sm}
            endSpacing={theme.spacing.sm}
            maxValue={dataset.maxBarValue}
            noOfSections={BAR_SECTIONS}
            barBorderRadius={theme.radius.xs}
            yAxisLabelWidth={theme.sizes.chartYAxisWidth}
            yAxisLabelPrefix="$"
            formatYLabel={formatCompactChartAxisLabel}
            xAxisColor={theme.colors.border}
            yAxisColor={theme.colors.border}
            rulesColor={theme.colors.border}
            yAxisTextStyle={{
              color: theme.colors.textMuted,
              fontSize: theme.typography.size.caption,
            }}
            xAxisLabelTextStyle={{
              color: theme.colors.textMuted,
              fontSize: theme.typography.size.micro,
            }}
            highlightEnabled
            highlightedBarIndex={selectedIndex}
            lowlightOpacity={BAR_LOWLIGHT_OPACITY}
            focusBarOnPress
            {...(selectedIndex >= 0 ? { focusedBarIndex: selectedIndex } : {})}
            showReferenceLine1={dataset.totalIncome > 0}
            referenceLine1Position={dataset.totalIncome}
            referenceLine1Config={{
              color: theme.colors.accent,
              type: 'dashed',
              dashWidth: REF_DASH,
              dashGap: REF_DASH,
              thickness: theme.sizes.size1,
              labelText: 'Income',
              labelTextStyle: {
                color: theme.colors.accent,
                fontSize: theme.typography.size.micro,
              },
            }}
            isAnimated={!reduceMotion}
            animationDuration={CHART_ANIMATION_MS}
          />
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles((theme) => ({
  card: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.lg,
  },
  pieWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xs,
  },
  centerLabel: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xs,
    gap: theme.spacing.xs,
  },
  barWrap: {
    alignSelf: 'stretch',
    overflow: 'hidden',
    paddingTop: theme.spacing.sm,
  },
}));
