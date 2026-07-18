export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): boolean;
  removeItem(key: string): boolean;
  isAvailable(): boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Storage wrapper that remains useful when cookies/storage are blocked or full. */
export class SafeStorageAdapter implements StorageAdapter {
  private readonly memory = new Map<string, string>();
  private available = false;

  constructor(
    private readonly storage: StorageLike | null = SafeStorageAdapter.browserStorage(),
  ) {
    this.available = this.probe();
  }

  private static browserStorage(): StorageLike | null {
    try {
      return typeof globalThis.localStorage === "undefined"
        ? null
        : globalThis.localStorage;
    } catch {
      return null;
    }
  }

  private probe(): boolean {
    if (!this.storage) return false;
    const key = `__fallen_gate_probe_${Math.random().toString(36).slice(2)}`;
    try {
      this.storage.setItem(key, "1");
      this.storage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }

  getItem(key: string): string | null {
    if (this.available && this.storage) {
      try {
        const value = this.storage.getItem(key);
        if (value !== null) this.memory.set(key, value);
        return value ?? this.memory.get(key) ?? null;
      } catch {
        this.available = false;
      }
    }
    return this.memory.get(key) ?? null;
  }

  setItem(key: string, value: string): boolean {
    this.memory.set(key, value);
    if (!this.available || !this.storage) return false;
    try {
      this.storage.setItem(key, value);
      return true;
    } catch {
      this.available = false;
      return false;
    }
  }

  removeItem(key: string): boolean {
    this.memory.delete(key);
    if (!this.available || !this.storage) return false;
    try {
      this.storage.removeItem(key);
      return true;
    } catch {
      this.available = false;
      return false;
    }
  }

  isAvailable(): boolean {
    return this.available;
  }
}
