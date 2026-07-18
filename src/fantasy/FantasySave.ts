import type { UpgradeId } from "./content";
import { SafeStorageAdapter } from "../game/storage/SafeStorageAdapter";

export interface FantasySettings {
  master: number;
  music: number;
  effects: number;
  reducedFlashes: boolean;
  showControls: boolean;
}
export interface FantasyCheckpoint {
  version: 1;
  seed: number;
  stage: number;
  upgrades: UpgradeId[];
  savedAt: number;
}

const storage = new SafeStorageAdapter();
const CHECKPOINT = "fallen-gate-checkpoint-v1";
const SETTINGS = "fallen-gate-settings-v1";
const defaults: FantasySettings = { master: 0.7, music: 0.5, effects: 0.8, reducedFlashes: false, showControls: true };

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try { return JSON.parse(raw) as T; } catch { return null; }
}

export const fantasySave = {
  loadCheckpoint(): FantasyCheckpoint | null {
    const data = safeParse<FantasyCheckpoint>(storage.getItem(CHECKPOINT));
    return data?.version === 1 && data.stage >= 1 && data.stage <= 10 && Array.isArray(data.upgrades) ? data : null;
  },
  saveCheckpoint(value: FantasyCheckpoint): void { storage.setItem(CHECKPOINT, JSON.stringify(value)); },
  clearCheckpoint(): void { storage.removeItem(CHECKPOINT); },
  loadSettings(): FantasySettings { return { ...defaults, ...(safeParse<Partial<FantasySettings>>(storage.getItem(SETTINGS)) ?? {}) }; },
  saveSettings(value: FantasySettings): void { storage.setItem(SETTINGS, JSON.stringify(value)); },
  storageAvailable(): boolean { return storage.isAvailable(); },
};
