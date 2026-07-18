import type { GamePauseBridge } from "./CrazyGamesAdapter";
export type SimulatedAdOutcome =
  | "completed"
  | "skipped"
  | "error"
  | "timeout"
  | "duplicate-success"
  | "success-then-error"
  | "focus-loss"
  | "scene-transition";
export class DevelopmentAdSimulator {
  constructor(private readonly enabled = import.meta.env.DEV) {}
  async run(
    outcome: SimulatedAdOutcome,
    bridge: GamePauseBridge,
    onReward: () => void,
  ): Promise<boolean> {
    if (!this.enabled) return false;
    bridge.pause();
    bridge.mute();
    bridge.clearInput();
    let settled = false;
    return await new Promise((resolve) => {
      const finish = (success: boolean) => {
        if (settled) return;
        settled = true;
        if (success) onReward();
        bridge.clearInput();
        bridge.restoreAudio();
        bridge.resume();
        resolve(success);
      };
      if (outcome === "timeout") setTimeout(() => finish(false), 40);
      else queueMicrotask(() => {
        if (outcome === "focus-loss") {
          bridge.pause();
          bridge.clearInput();
          finish(true);
        } else if (outcome === "duplicate-success") {
          finish(true);
          finish(true);
        } else if (outcome === "success-then-error") {
          finish(true);
          finish(false);
        } else if (outcome === "scene-transition") {
          finish(true);
        } else finish(outcome === "completed");
      });
    });
  }
}
