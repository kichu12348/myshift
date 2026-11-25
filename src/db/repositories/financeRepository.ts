import { asc, eq, getTableColumns, sql } from 'drizzle-orm';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_PAY_CYCLE_SETTINGS,
  isPayFrequency,
  isValidPayCycleSettings,
  isPeriodOverrideMap,
  isPaycheckSlot,
  isLocalDate,
  DEFAULT_PAY_CYCLE_PROFILE,
  isFinanceRuleType,
  isFinanceValueMode,
  isPayCycleLengthUnit,
  type FinanceRepository,
  type FinanceTemplate,
  type MonthlyFinanceConfig,
  type MonthlyFinanceEntry,
  type PayCycleProfile,
} from '@/domain';
import { DataIntegrityError } from '../errors';
import type { AppDatabase } from '../client';
import {
  financeTemplates,
  monthlyFinanceConfigs,
  monthlyFinanceEntries,
  settings,
} from '../schema';
import { validateHexColor, validateNullableLocalDate } from './validation';

type FinanceTemplateRow = typeof financeTemplates.$inferSelect;
type MonthlyFinanceConfigRow = typeof monthlyFinanceConfigs.$inferSelect;
type MonthlyFinanceEntryRow = typeof monthlyFinanceEntries.$inferSelect;
type SettingsRow = typeof settings.$inferSelect;

// Decode JSON here so malformed records retain their table and row context.
const configColumns = {
  ...getTableColumns(monthlyFinanceConfigs),
  periodOverridesByKey: sql<string>`${monthlyFinanceConfigs.periodOverridesByKey}`,
};

const SETTINGS_ROW_ID = 1;

export function mapRowToPayCycleProfile(row: SettingsRow): PayCycleProfile {
  const table = 'settings';
  const rowId = String(row.id);

  if (!isPayCycleLengthUnit(row.payCycleLengthUnit)) {
    throw new DataIntegrityError(
      table,
      rowId,
      `Invalid payCycleLengthUnit: ${String(row.payCycleLengthUnit)}`,
    );
  }

  const paydayDayOfMonth = row.paydayDayOfMonth;
  if (paydayDayOfMonth < 1 || paydayDayOfMonth > 31) {
    throw new DataIntegrityError(
      table,
      rowId,
      `paydayDayOfMonth must be between 1 and 31, got ${paydayDayOfMonth}`,
    );
  }

  const cycleLengthDays = row.payCycleLengthDays;
  if (cycleLengthDays < 1) {
    throw new DataIntegrityError(
      table,
      rowId,
      `payCycleLengthDays must be at least 1, got ${cycleLengthDays}`,
    );
  }

  return {
    isConfigured: row.payCycleConfigured,
    paydayDayOfMonth,
    anchorPaydayDate: row.anchorPaydayDate,
    cycleLengthUnit: row.payCycleLengthUnit,
    cycleLengthDays,
  };
}

export function mapRowToFinanceTemplate(row: FinanceTemplateRow): FinanceTemplate {
  const table = 'finance_templates';
  const rowId = row.id;

  if (!isFinanceRuleType(row.category)) {
    throw new DataIntegrityError(
      table,
      rowId,
      `Invalid category in finance template: ${String(row.category)}`,
    );
  }

  if (!isFinanceValueMode(row.valueMode)) {
    throw new DataIntegrityError(
      table,
      rowId,
      `Invalid valueMode in finance template: ${String(row.valueMode)}`,
    );
  }

  if (!isPaycheckSlot(row.paycheckSlot))
    throw new DataIntegrityError(table, rowId, 'Invalid paycheck slot');
  return {
    paycheckSlot: row.paycheckSlot,
    id: row.id,
    name: row.name,
    category: row.category,
    valueMode: row.valueMode,
    value: row.value,
    icon: row.icon,
    color: validateHexColor(row.color, table, rowId),
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  };
}

export function mapRowToMonthlyFinanceConfig(
  row: Omit<MonthlyFinanceConfigRow, 'periodOverridesByKey'> & {
    periodOverridesByKey: unknown;
  },
): MonthlyFinanceConfig {
  const table = 'monthly_finance_configs';
  const rowId = row.monthKey;

  if (
    !isLocalDate(row.monthKey + '-01') ||
    !isPayFrequency(row.payFrequency) ||
    !isValidPayCycleSettings(row)
  ) {
    throw new DataIntegrityError(table, rowId, 'Invalid monthly pay cycle settings');
  }
  let overrides: unknown = row.periodOverridesByKey;
  if (typeof overrides === 'string') {
    try {
      overrides = JSON.parse(overrides);
    } catch (error: unknown) {
      throw new DataIntegrityError(table, rowId, 'Invalid pay period JSON: ' + String(error));
    }
  }
  if (!isPeriodOverrideMap(overrides, row.monthKey)) {
    throw new DataIntegrityError(table, rowId, 'Invalid pay period overrides');
  }
  return {
    payFrequency: row.payFrequency,
    anchorPaydayDate: row.anchorPaydayDate,
    overtimeMultiplier: row.overtimeMultiplier,
    weeklyOvertimeThresholdHours: row.weeklyOvertimeThresholdHours,
    periodOverridesByKey: overrides,
    monthKey: row.monthKey,
    customStartDate: validateNullableLocalDate(row.customStartDate, table, rowId),
    customEndDate: validateNullableLocalDate(row.customEndDate, table, rowId),
    periodStartDate: validateNullableLocalDate(row.periodStartDate, table, rowId),
    periodEndDate: validateNullableLocalDate(row.periodEndDate, table, rowId),
    manualGrossOverride: row.manualGrossOverride,
    notes: row.notes,
  };
}

export function mapRowToMonthlyFinanceEntry(row: MonthlyFinanceEntryRow): MonthlyFinanceEntry {
  const table = 'monthly_finance_entries';
  const rowId = row.id;

  if (!isFinanceRuleType(row.category)) {
    throw new DataIntegrityError(
      table,
      rowId,
      `Invalid category in monthly finance entry: ${String(row.category)}`,
    );
  }

  if (!isFinanceValueMode(row.valueMode)) {
    throw new DataIntegrityError(
      table,
      rowId,
      `Invalid valueMode in monthly finance entry: ${String(row.valueMode)}`,
    );
  }

  if (!isPaycheckSlot(row.paycheckSlot))
    throw new DataIntegrityError(table, rowId, 'Invalid paycheck slot');
  return {
    paycheckSlot: row.paycheckSlot,
    id: row.id,
    monthKey: row.monthKey,
    templateId: row.templateId,
    name: row.name,
    category: row.category,
    valueMode: row.valueMode,
    value: row.value,
    icon: row.icon,
    color: validateHexColor(row.color, table, rowId),
    sortOrder: row.sortOrder,
    isPaid: row.isPaid,
  };
}

function configRow(config: MonthlyFinanceConfig): MonthlyFinanceConfigRow {
  return {
    ...DEFAULT_PAY_CYCLE_SETTINGS,
    ...config,
    periodStartDate: config.periodStartDate ?? config.customStartDate,
    periodEndDate: config.periodEndDate ?? config.customEndDate,
    periodOverridesByKey: config.periodOverridesByKey ?? {},
  };
}

export function createFinanceRepository(db: AppDatabase): FinanceRepository {
  return {
    async getPayCycleProfile(): Promise<PayCycleProfile> {
      const rows = await db
        .select()
        .from(settings)
        .where(eq(settings.id, SETTINGS_ROW_ID))
        .limit(1);

      const existing = rows[0];
      if (existing === undefined) {
        return DEFAULT_PAY_CYCLE_PROFILE;
      }

      return mapRowToPayCycleProfile(existing);
    },

    async savePayCycleProfile(profile: PayCycleProfile): Promise<void> {
      const existing = await db
        .select({ id: settings.id })
        .from(settings)
        .where(eq(settings.id, SETTINGS_ROW_ID))
        .limit(1);

      if (existing[0] === undefined) {
        await db.insert(settings).values({
          id: SETTINGS_ROW_ID,
          remindersEnabled: DEFAULT_APP_SETTINGS.remindersEnabled,
          defaultMinutesBefore: [...DEFAULT_APP_SETTINGS.defaultMinutesBefore],
          themeMode: DEFAULT_APP_SETTINGS.themeMode,
          weekStart: DEFAULT_APP_SETTINGS.weekStart,
          timeFormat: DEFAULT_APP_SETTINGS.timeFormat,
          onboardingCompleted: DEFAULT_APP_SETTINGS.onboardingCompleted,
          hapticsEnabled: DEFAULT_APP_SETTINGS.hapticsEnabled,
          payCycleConfigured: profile.isConfigured,
          paydayDayOfMonth: profile.paydayDayOfMonth,
          anchorPaydayDate: profile.anchorPaydayDate,
          payCycleLengthUnit: profile.cycleLengthUnit,
          payCycleLengthDays: profile.cycleLengthDays,
        });
      } else {
        await db
          .update(settings)
          .set({
            payCycleConfigured: profile.isConfigured,
            paydayDayOfMonth: profile.paydayDayOfMonth,
            anchorPaydayDate: profile.anchorPaydayDate,
            payCycleLengthUnit: profile.cycleLengthUnit,
            payCycleLengthDays: profile.cycleLengthDays,
          })
          .where(eq(settings.id, SETTINGS_ROW_ID));
      }
    },

    async getMonthlyConfig(monthKey: string): Promise<MonthlyFinanceConfig | null> {
      const rows = await db
        .select(configColumns)
        .from(monthlyFinanceConfigs)
        .where(eq(monthlyFinanceConfigs.monthKey, monthKey))
        .limit(1);

      const existing = rows[0];
      if (existing === undefined) {
        return null;
      }

      return mapRowToMonthlyFinanceConfig(existing);
    },

    async upsertMonthlyConfig(config: MonthlyFinanceConfig): Promise<void> {
      const row = configRow(config);
      await db
        .insert(monthlyFinanceConfigs)
        .values(row)
        .onConflictDoUpdate({ target: monthlyFinanceConfigs.monthKey, set: row });
    },

    replaceMonthStructure(config, entries): Promise<void> {
      const row = configRow(config);
      return Promise.resolve().then(() =>
        db.transaction((tx) => {
          tx.insert(monthlyFinanceConfigs)
            .values(row)
            .onConflictDoUpdate({ target: monthlyFinanceConfigs.monthKey, set: row })
            .run();
          tx.delete(monthlyFinanceEntries)
            .where(eq(monthlyFinanceEntries.monthKey, config.monthKey))
            .run();
          for (const entry of entries) tx.insert(monthlyFinanceEntries).values(entry).run();
        }),
      );
    },

    async getAllConfigs(): Promise<MonthlyFinanceConfig[]> {
      const rows = await db
        .select(configColumns)
        .from(monthlyFinanceConfigs)
        .orderBy(asc(monthlyFinanceConfigs.monthKey));

      return rows.map(mapRowToMonthlyFinanceConfig);
    },

    async getMonthlyEntries(monthKey: string): Promise<MonthlyFinanceEntry[]> {
      const rows = await db
        .select()
        .from(monthlyFinanceEntries)
        .where(eq(monthlyFinanceEntries.monthKey, monthKey))
        .orderBy(asc(monthlyFinanceEntries.sortOrder));

      return rows.map(mapRowToMonthlyFinanceEntry);
    },

    async getAllEntries(): Promise<MonthlyFinanceEntry[]> {
      const rows = await db
        .select()
        .from(monthlyFinanceEntries)
        .orderBy(asc(monthlyFinanceEntries.monthKey), asc(monthlyFinanceEntries.sortOrder));

      return rows.map(mapRowToMonthlyFinanceEntry);
    },

    async upsertMonthlyEntry(entry: MonthlyFinanceEntry): Promise<void> {
      await db
        .insert(monthlyFinanceEntries)
        .values(entry)
        .onConflictDoUpdate({ target: monthlyFinanceEntries.id, set: entry });
    },

    async deleteMonthlyEntry(id: string): Promise<void> {
      await db.delete(monthlyFinanceEntries).where(eq(monthlyFinanceEntries.id, id));
    },

    async setEntryPaid(id: string, isPaid: boolean): Promise<void> {
      await db
        .update(monthlyFinanceEntries)
        .set({ isPaid })
        .where(eq(monthlyFinanceEntries.id, id));
    },

    async insertMonthlyEntries(entries: ReadonlyArray<MonthlyFinanceEntry>): Promise<void> {
      if (entries.length === 0) {
        return;
      }

      await db.insert(monthlyFinanceEntries).values([...entries]);
    },

    async getTemplates(options?: {
      readonly includeInactive?: boolean;
    }): Promise<FinanceTemplate[]> {
      const query = db.select().from(financeTemplates).orderBy(asc(financeTemplates.sortOrder));

      const rows = await query;
      const filtered = options?.includeInactive ? rows : rows.filter((r) => r.isActive);

      return filtered.map(mapRowToFinanceTemplate);
    },

    async upsertTemplate(template: FinanceTemplate): Promise<void> {
      await db
        .insert(financeTemplates)
        .values(template)
        .onConflictDoUpdate({ target: financeTemplates.id, set: template });
    },

    async insertManyTemplates(templates: ReadonlyArray<FinanceTemplate>): Promise<void> {
      if (templates.length === 0) {
        return;
      }
      await db.insert(financeTemplates).values([...templates]);
    },

    async insertManyConfigs(configs: ReadonlyArray<MonthlyFinanceConfig>): Promise<void> {
      if (configs.length === 0) {
        return;
      }
      await db.insert(monthlyFinanceConfigs).values(configs.map(configRow));
    },

    async deleteTemplate(id: string): Promise<void> {
      await db.delete(financeTemplates).where(eq(financeTemplates.id, id));
    },

    async deleteAll(): Promise<void> {
      await db.delete(monthlyFinanceEntries);
      await db.delete(monthlyFinanceConfigs);
      await db.delete(financeTemplates);
    },

    async getConfiguredMonths(): Promise<string[]> {
      const rows = await db
        .select({ monthKey: monthlyFinanceEntries.monthKey })
        .from(monthlyFinanceEntries)
        .union(db.select({ monthKey: monthlyFinanceConfigs.monthKey }).from(monthlyFinanceConfigs));
      return rows
        .map((row) => row.monthKey)
        .sort()
        .reverse();
    },
  };
}
