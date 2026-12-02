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
  createFinanceStore,
  selectCheckTemplates,
  selectTemplateItems,
  selectChecks,
  selectCheckItems,
  selectFinanceResolvedShifts,
  selectFinanceShiftTemplates,
  selectFinanceStatus,
  selectFinanceError,
  type CheckItemDraft,
  type CheckTemplateDraft,
  type CreateCheckInput,
  type FinanceShiftDataSource,
  type FinanceState,
  type TemplateItemDraft,
} from './useFinanceStore';

export {
  exportFullBackup,
  exportMonthlyCsv,
  initializeStores,
  restoreDatabaseAndStores,
} from './bootstrap';
