import { Injectable } from '@angular/core';

export interface LoginLockoutStatus {
  isLocked: boolean;
  failedAttempts: number;
  remainingAttempts: number;
  lockedUntil: number | null;
  remainingMs: number;
  remainingFormatted: string;
}

interface StoredLockoutState {
  failedAttempts: number;
  lockedUntil: number | null;
}

@Injectable({
  providedIn: 'root',
})
export class LoginLockoutService {
  /** Lock the login page after more than 3 consecutive failed attempts (on the 4th failure). */
  readonly MAX_FAILED_ATTEMPTS = 3;

  /** Lockout duration: 30 minutes. */
  readonly LOCKOUT_DURATION_MS = 30 * 60 * 1000;

  private readonly storagePrefix = 'cif_login_lockout_';

  private key(pageKey: string): string {
    return `${this.storagePrefix}${pageKey}`;
  }

  private read(pageKey: string): StoredLockoutState {
    try {
      const raw = localStorage.getItem(this.key(pageKey));
      if (!raw) {
        return { failedAttempts: 0, lockedUntil: null };
      }
      const parsed = JSON.parse(raw) as Partial<StoredLockoutState>;
      const failedAttempts =
        typeof parsed.failedAttempts === 'number' && parsed.failedAttempts > 0
          ? Math.floor(parsed.failedAttempts)
          : 0;
      const lockedUntil =
        typeof parsed.lockedUntil === 'number' && Number.isFinite(parsed.lockedUntil)
          ? parsed.lockedUntil
          : null;
      return { failedAttempts, lockedUntil };
    } catch {
      return { failedAttempts: 0, lockedUntil: null };
    }
  }

  private write(pageKey: string, state: StoredLockoutState): void {
    try {
      localStorage.setItem(this.key(pageKey), JSON.stringify(state));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  getStatus(pageKey: string): LoginLockoutStatus {
    const state = this.read(pageKey);
    const now = Date.now();

    if (state.lockedUntil !== null) {
      if (state.lockedUntil > now) {
        const remainingMs = state.lockedUntil - now;
        return {
          isLocked: true,
          failedAttempts: state.failedAttempts,
          remainingAttempts: 0,
          lockedUntil: state.lockedUntil,
          remainingMs,
          remainingFormatted: this.formatRemaining(remainingMs),
        };
      }
      // Lockout expired — reset state cleanly
      this.reset(pageKey);
      return this.unlockedStatus(0);
    }

    return this.unlockedStatus(state.failedAttempts);
  }

  recordFailure(pageKey: string): LoginLockoutStatus {
    const current = this.getStatus(pageKey);
    if (current.isLocked) {
      return current;
    }

    const failedAttempts = current.failedAttempts + 1;
    if (failedAttempts > this.MAX_FAILED_ATTEMPTS) {
      const lockedUntil = Date.now() + this.LOCKOUT_DURATION_MS;
      this.write(pageKey, { failedAttempts, lockedUntil });
      const remainingMs = this.LOCKOUT_DURATION_MS;
      return {
        isLocked: true,
        failedAttempts,
        remainingAttempts: 0,
        lockedUntil,
        remainingMs,
        remainingFormatted: this.formatRemaining(remainingMs),
      };
    }

    this.write(pageKey, { failedAttempts, lockedUntil: null });
    return this.unlockedStatus(failedAttempts);
  }

  reset(pageKey: string): void {
    try {
      localStorage.removeItem(this.key(pageKey));
    } catch {
      // Ignore storage errors
    }
  }

  formatRemaining(ms: number): string {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  private unlockedStatus(failedAttempts: number): LoginLockoutStatus {
    const maxBeforeLock = this.MAX_FAILED_ATTEMPTS + 1;
    return {
      isLocked: false,
      failedAttempts,
      remainingAttempts: Math.max(0, maxBeforeLock - failedAttempts),
      lockedUntil: null,
      remainingMs: 0,
      remainingFormatted: '00:00',
    };
  }
}

