export type { StoreStatus } from './types';

export {
  useTemplateStore,
  selectTemplates,
  selectTemplatesStatus,
  selectTemplatesError,
  type TemplateState,
} from './templateStore';

export {
  useShiftStore,
  selectShifts,
  selectShiftRange,
  selectShiftStatus,
  selectShiftError,
  type ShiftState,
} from './shiftStore';

export {
  useRotationStore,
  selectRotations,
  selectExceptions,
  selectExceptionsRange,
  selectRotationStatus,
  selectRotationError,
  type RotationState,
} from './rotationStore';

export {
  useSettingsStore,
  selectSettings,
  selectThemeMode,
  selectOnboardingCompleted,
  selectSettingsStatus,
  selectSettingsError,
  type SettingsState,
} from './settingsStore';

export {
  useFinanceStore,
  selectFinanceSettings,
  selectFinancePresets,
  selectCurrentPaycheck,
  selectPaycheckItems,
  selectFinanceStatus,
  selectFinanceError,
  type FinanceState,
  type PaycheckItemDraft,
  type PresetDraft,
} from './useFinanceStore';

export {
  exportFullBackup,
  exportMonthlyCsv,
  initializeStores,
  restoreDatabaseAndStores,
} from './bootstrap';
