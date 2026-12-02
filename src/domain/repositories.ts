import type { LocalDate } from './types/dates';
import type { Rotation, RotationException } from './types/rotation';
import type { Shift } from './types/shift';
import type { ShiftTemplate } from './types/template';
import type { AppSettings } from './types/settings';
import type { ScheduledReminder } from './types/reminders';
import type {
  FinanceBackup,
  FinancePreset,
  FinanceSettings,
  LoadedPaycheck,
  Paycheck,
  PaycheckItem,
} from './finance/types';

/**
 * Repository interface for managing shift templates.
 * Templates are archived, never deleted, because rotations may reference them.
 */
export interface ShiftTemplateRepository {
  getAll(options: { readonly includeArchived: boolean }): Promise<ShiftTemplate[]>;
  getById(id: string): Promise<ShiftTemplate | null>;
  insert(template: ShiftTemplate): Promise<void>;
  update(template: ShiftTemplate): Promise<void>;
  setArchived(id: string, archivedAt: number | null): Promise<void>;
  seedIfEmpty(templates: ReadonlyArray<ShiftTemplate>): Promise<boolean>;
  deleteAll(): Promise<void>;
  insertMany(templates: ReadonlyArray<ShiftTemplate>): Promise<void>;
}

/**
 * Repository interface for managing persisted shift instances.
 */
export interface ShiftRepository {
  getAll(): Promise<Shift[]>;
  getByDateRange(from: LocalDate, to: LocalDate): Promise<Shift[]>;
  getById(id: string): Promise<Shift | null>;
  insert(shift: Shift): Promise<void>;
  update(shift: Shift): Promise<void>;
  delete(id: string): Promise<void>;
  deleteAll(): Promise<void>;
  insertMany(shifts: ReadonlyArray<Shift>): Promise<void>;
}

/**
 * Repository interface for managing repeating rotations.
 */
export interface RotationRepository {
  getAll(): Promise<Rotation[]>;
  getById(id: string): Promise<Rotation | null>;
  insert(rotation: Rotation): Promise<void>;
  update(rotation: Rotation): Promise<void>;
  delete(id: string): Promise<void>;
  deleteAll(): Promise<void>;
  insertMany(rotations: ReadonlyArray<Rotation>): Promise<void>;
}

/**
 * Repository interface for managing rotation exceptions.
 */
export interface RotationExceptionRepository {
  getAll(): Promise<RotationException[]>;
  getByDateRange(from: LocalDate, to: LocalDate): Promise<RotationException[]>;
  upsert(exception: RotationException): Promise<void>;
  delete(rotationId: string, date: LocalDate): Promise<void>;
  deleteAll(): Promise<void>;
  insertMany(exceptions: ReadonlyArray<RotationException>): Promise<void>;
}

/**
 * Repository interface for managing global application settings.
 */
export interface SettingsRepository {
  getOrCreate(defaults: AppSettings): Promise<AppSettings>;
  update(settings: AppSettings): Promise<void>;
}

/**
 * Repository interface for managing scheduled notification records.
 */
export interface ScheduledReminderRepository {
  getAll(): Promise<ScheduledReminder[]>;
  upsert(record: ScheduledReminder): Promise<void>;
  deleteById(id: string): Promise<void>;
  deleteByKey(shiftKey: string, offsetMinutes: number): Promise<void>;
}

/**
 * Repository interface for managing biweekly finance settings, recurring presets,
 * materialized paychecks, and paycheck line items.
 */
export interface FinanceRepository {
  getOrCreateSettings(defaults: FinanceSettings): Promise<FinanceSettings>;
  updateSettings(settings: FinanceSettings): Promise<void>;
  seedPresetsIfEmpty(seeds: readonly FinancePreset[]): Promise<FinancePreset[]>;
  getActivePresets(): Promise<FinancePreset[]>;
  upsertPreset(preset: FinancePreset): Promise<FinancePreset>;
  deactivatePreset(id: string): Promise<void>;
  getPaycheck(paycheckKey: LocalDate): Promise<LoadedPaycheck | null>;
  saveNewPaycheck(paycheck: Paycheck, items: readonly PaycheckItem[]): Promise<LoadedPaycheck>;
  updatePaycheck(paycheck: Paycheck): Promise<void>;
  replacePaycheckItems(paycheckKey: LocalDate, items: readonly PaycheckItem[]): Promise<void>;
  upsertItem(item: PaycheckItem): Promise<void>;
  setItemPaid(id: string, isPaid: boolean): Promise<void>;
  deleteItem(id: string): Promise<void>;
  updateFutureUncustomizedPaycheckAmounts(
    fromPaycheckKey: LocalDate,
    amount: number,
  ): Promise<void>;
  syncPresetToFuturePaychecks(
    preset: FinancePreset,
    afterPaycheckKey: LocalDate,
    createId: () => string,
    insertMissing: boolean,
  ): Promise<void>;
  reanchorFuturePaychecks(anchorPaydayDate: LocalDate, fromPaycheckKey: LocalDate): Promise<void>;
  backup(): Promise<FinanceBackup>;
  restore(data: FinanceBackup): Promise<void>;
}
