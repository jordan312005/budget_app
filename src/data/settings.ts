/**
 * Settings repository — the singleton row holding global app state
 * (budget mode, slider tightness, period, currency).
 */
import type { SQLiteBindValue } from 'expo-sqlite';

import { getDb } from '@/db/client';
import type { Settings } from '@/types';
import { invalidateData } from './reactive';

interface SettingsRow {
  id: string;
  budget_mode: string;
  suggestion_tightness: string;
  budget_period: string;
  currency: string;
  onboarded_at: number;
  created_at: number;
  updated_at: number;
}

function mapRow(row: SettingsRow): Settings {
  return {
    id: 'singleton',
    budgetMode: row.budget_mode as Settings['budgetMode'],
    suggestionTightness: row.suggestion_tightness as Settings['suggestionTightness'],
    budgetPeriod: row.budget_period as Settings['budgetPeriod'],
    currency: row.currency,
    onboardedAt: row.onboarded_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getSettings(): Promise<Settings> {
  const row = await getDb().getFirstAsync<SettingsRow>(
    'SELECT * FROM settings WHERE id = ?',
    ['singleton'],
  );
  if (!row) throw new Error('Settings row missing — seed did not run.');
  return mapRow(row);
}

type SettingsPatch = Partial<
  Pick<Settings, 'budgetMode' | 'suggestionTightness' | 'budgetPeriod' | 'currency'>
>;

const COLUMN_MAP: Record<keyof SettingsPatch, string> = {
  budgetMode: 'budget_mode',
  suggestionTightness: 'suggestion_tightness',
  budgetPeriod: 'budget_period',
  currency: 'currency',
};

export async function updateSettings(patch: SettingsPatch): Promise<void> {
  const sets: string[] = [];
  const values: SQLiteBindValue[] = [];
  for (const key of Object.keys(patch) as (keyof SettingsPatch)[]) {
    sets.push(`${COLUMN_MAP[key]} = ?`);
    values.push(patch[key] ?? null);
  }
  if (sets.length === 0) return;
  sets.push('updated_at = ?', 'dirty = 1');
  values.push(Date.now());
  await getDb().runAsync(
    `UPDATE settings SET ${sets.join(', ')} WHERE id = ?`,
    [...values, 'singleton'],
  );
  invalidateData();
}
