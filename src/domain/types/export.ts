import type { AppSettings } from './settings';
import type { ShiftTemplate } from './template';
import type { Rotation, RotationException } from './rotation';
import type { Shift } from './shift';
import type { FinanceBackup } from './finance';

export interface BackupPayload {
  readonly version: 1;
  readonly exportedAt: number;
  readonly settings: AppSettings;
  readonly templates: ReadonlyArray<ShiftTemplate>;
  readonly rotations: ReadonlyArray<Rotation>;
  readonly exceptions: ReadonlyArray<RotationException>;
  readonly shifts: ReadonlyArray<Shift>;
  readonly finance?: FinanceBackup;
}

export interface CreateBackupData {
  readonly settings: AppSettings;
  readonly templates: ReadonlyArray<ShiftTemplate>;
  readonly rotations: ReadonlyArray<Rotation>;
  readonly exceptions: ReadonlyArray<RotationException>;
  readonly shifts: ReadonlyArray<Shift>;
  readonly exportedAt: number;
  readonly finance?: FinanceBackup;
}
