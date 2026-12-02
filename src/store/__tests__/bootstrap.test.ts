import { exportFullBackup, restoreDatabaseAndStores } from '../bootstrap';
import type {
  AppSettings,
  BackupPayload,
  FinanceBackup,
  Rotation,
  RotationException,
  Shift,
  ShiftTemplate,
} from '@/domain';
import { DEFAULT_APP_SETTINGS, parseBackupPayload } from '@/domain';

const mockSettingsGetOrCreate = jest.fn<Promise<AppSettings>, [defaults: AppSettings]>();
const mockSettingsUpdate = jest.fn<Promise<void>, [settings: AppSettings]>();

const mockTemplatesGetAll = jest.fn<
  Promise<ShiftTemplate[]>,
  [options?: { readonly includeArchived?: boolean }]
>();
const mockTemplatesInsertMany = jest.fn<Promise<void>, [templates: ReadonlyArray<ShiftTemplate>]>();
const mockTemplatesDeleteAll = jest.fn<Promise<void>, []>();
const mockTemplatesSeedIfEmpty = jest.fn<
  Promise<boolean>,
  [defaults: ReadonlyArray<ShiftTemplate>]
>();

const mockRotationsGetAll = jest.fn<Promise<Rotation[]>, []>();
const mockRotationsInsertMany = jest.fn<Promise<void>, [rotations: ReadonlyArray<Rotation>]>();
const mockRotationsDeleteAll = jest.fn<Promise<void>, []>();

const mockExceptionsGetAll = jest.fn<Promise<RotationException[]>, []>();
const mockExceptionsInsertMany = jest.fn<
  Promise<void>,
  [exceptions: ReadonlyArray<RotationException>]
>();
const mockExceptionsDeleteAll = jest.fn<Promise<void>, []>();

const mockShiftsGetAll = jest.fn<Promise<Shift[]>, []>();
const mockShiftsInsertMany = jest.fn<Promise<void>, [shifts: ReadonlyArray<Shift>]>();
const mockShiftsDeleteAll = jest.fn<Promise<void>, []>();

const mockBackup = jest.fn<Promise<FinanceBackup>, []>();
const mockRestore = jest.fn<Promise<void>, [FinanceBackup]>();
jest.mock('@/db', () => ({
  repositories: {
    settings: {
      getOrCreate: (defaults: AppSettings) => mockSettingsGetOrCreate(defaults),
      update: (settings: AppSettings) => mockSettingsUpdate(settings),
    },
    templates: {
      getAll: (options?: { readonly includeArchived?: boolean }) => mockTemplatesGetAll(options),
      insertMany: (templates: ReadonlyArray<ShiftTemplate>) => mockTemplatesInsertMany(templates),
      deleteAll: () => mockTemplatesDeleteAll(),
      seedIfEmpty: (defaults: ReadonlyArray<ShiftTemplate>) => mockTemplatesSeedIfEmpty(defaults),
    },
    rotations: {
      getAll: () => mockRotationsGetAll(),
      insertMany: (rotations: ReadonlyArray<Rotation>) => mockRotationsInsertMany(rotations),
      deleteAll: () => mockRotationsDeleteAll(),
    },
    rotationExceptions: {
      getAll: () => mockExceptionsGetAll(),
      insertMany: (exceptions: ReadonlyArray<RotationException>) =>
        mockExceptionsInsertMany(exceptions),
      deleteAll: () => mockExceptionsDeleteAll(),
    },
    shifts: {
      getAll: () => mockShiftsGetAll(),
      insertMany: (shifts: ReadonlyArray<Shift>) => mockShiftsInsertMany(shifts),
      deleteAll: () => mockShiftsDeleteAll(),
    },
    finance: {
      backup: () => mockBackup(),
      restore: (data: FinanceBackup) => mockRestore(data),
      getOrCreateSettings: jest.fn().mockResolvedValue({
        id: 'default',
        anchorPaydayDate: '2026-11-06',
        defaultPaycheckAmount: 2500,
      }),
      seedPresetsIfEmpty: jest.fn().mockResolvedValue([]),
    },
  },
}));

jest.mock('@/services', () => {
  const actual = jest.requireActual<Record<string, unknown>>('@/services');
  return {
    ...actual,
    reconcileReminders: jest.fn().mockResolvedValue(undefined),
  };
});

describe('bootstrap exportFullBackup and restoreDatabaseAndStores', () => {
  const sampleSettings: AppSettings = DEFAULT_APP_SETTINGS;

  const sampleTemplate: ShiftTemplate = {
    id: 'tpl-day',
    name: 'Day',
    icon: 'sun',
    color: '#F59E0B',
    startTime: '07:00',
    endTime: '19:00',
    breakMinutes: 60,
    hourlyRate: 35,
    isOff: false,
    reminderOverride: null,
    archivedAt: null,
  };

  const finance: FinanceBackup = {
    settings: {
      id: 'default',
      anchorPaydayDate: '2026-11-06',
      defaultPaycheckAmount: 2500,
    },
    presets: [],
    paychecks: [
      {
        paycheckKey: '2026-11-06',
        slot: 'A',
        amount: 4000,
        isCustomAmount: true,
        isInitialized: true,
      },
    ],
    items: [],
  };
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exports full backup payload including finance records', async () => {
    mockSettingsGetOrCreate.mockResolvedValueOnce(sampleSettings);
    mockTemplatesGetAll.mockResolvedValueOnce([sampleTemplate]);
    mockRotationsGetAll.mockResolvedValueOnce([]);
    mockExceptionsGetAll.mockResolvedValueOnce([]);
    mockShiftsGetAll.mockResolvedValueOnce([]);
    mockBackup.mockResolvedValueOnce(finance);

    const json = await exportFullBackup();
    const parsed = parseBackupPayload(json);

    expect(parsed.version).toBe(1);
    expect(parsed.settings).toEqual(sampleSettings);
    expect(parsed.templates).toEqual([sampleTemplate]);
    expect(parsed.finance).toEqual(finance);
  });

  it('restores database and stores including finance records and resets stores', async () => {
    mockShiftsDeleteAll.mockResolvedValueOnce(undefined);
    mockExceptionsDeleteAll.mockResolvedValueOnce(undefined);
    mockRotationsDeleteAll.mockResolvedValueOnce(undefined);
    mockTemplatesDeleteAll.mockResolvedValueOnce(undefined);

    mockTemplatesInsertMany.mockResolvedValueOnce(undefined);
    mockRotationsInsertMany.mockResolvedValueOnce(undefined);
    mockExceptionsInsertMany.mockResolvedValueOnce(undefined);
    mockShiftsInsertMany.mockResolvedValueOnce(undefined);
    mockSettingsUpdate.mockResolvedValueOnce(undefined);

    // Mocks for re-initializing stores:
    mockTemplatesSeedIfEmpty.mockResolvedValueOnce(false);
    mockSettingsGetOrCreate.mockResolvedValueOnce(sampleSettings);
    mockTemplatesGetAll.mockResolvedValueOnce([sampleTemplate]);
    mockRotationsGetAll.mockResolvedValueOnce([]);

    const payload: BackupPayload = {
      version: 1,
      exportedAt: 1729759999000,
      settings: sampleSettings,
      templates: [sampleTemplate],
      rotations: [],
      exceptions: [],
      shifts: [],
      finance,
    };

    await restoreDatabaseAndStores(payload);

    expect(mockRestore).toHaveBeenCalledWith(finance);
  });
});
