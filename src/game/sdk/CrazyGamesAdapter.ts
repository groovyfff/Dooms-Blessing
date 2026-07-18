export type AdResult = "rewarded" | "finished" | "error" | "unavailable";
export interface GamePauseBridge {
  pause(): void;
  resume(): void;
  mute(): void;
  restoreAudio(): void;
  clearInput(): void;
}

interface CrazySdkLike {
  init?: () => Promise<void>;
  loadingStart?: () => void;
  loadingStop?: () => void;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  happytime?: () => void;
  requestAd?: (
    kind: "rewarded" | "midgame",
    callbacks: {
      adStarted: () => void;
      adFinished: () => void;
      adError: () => void;
    },
  ) => void;
  getMuteAudio?: () => boolean;
  addSettingsChangeListener?: (listener:(settings:{muteAudio?:boolean})=>void) => void;
}

interface CrazySdkRoot {
  init?: () => Promise<void>;
  game?: Pick<CrazySdkLike, "loadingStart" | "loadingStop" | "gameplayStart" | "gameplayStop" | "happytime"> & {
    settings?:{muteAudio?:boolean};
    addSettingsChangeListener?:(listener:(settings:{muteAudio?:boolean})=>void)=>void;
  };
  ad?: Pick<CrazySdkLike, "requestAd">;
}

export class CrazyGamesAdapter {
  private sdk: CrazySdkLike | null = null;
  private active = false;
  private initialized = false;
  private adShowing = false;
  private platformMuted = false;

  constructor(
    private readonly bridge: GamePauseBridge,
    sdk?: CrazySdkLike | null,
    private readonly adTimeoutMs = 12_000,
  ) {
    this.sdk = sdk ?? this.detect();
  }

  private detect(): CrazySdkLike | null {
    try {
      if (typeof location !== "undefined" && ["localhost", "127.0.0.1", "0.0.0.0"].includes(location.hostname)) return null;
      const global = globalThis as typeof globalThis & {
        CrazyGames?: { SDK?: CrazySdkRoot };
      };
      const root = global.CrazyGames?.SDK;
      if (!root) return null;
      return {
        init: root.init ? () => root.init!() : undefined,
        loadingStart: root.game?.loadingStart ? () => root.game!.loadingStart!() : undefined,
        loadingStop: root.game?.loadingStop ? () => root.game!.loadingStop!() : undefined,
        gameplayStart: root.game?.gameplayStart
          ? () => root.game!.gameplayStart!()
          : undefined,
        gameplayStop: root.game?.gameplayStop
          ? () => root.game!.gameplayStop!()
          : undefined,
        happytime: root.game?.happytime
          ? () => root.game!.happytime!()
          : undefined,
        requestAd: root.ad?.requestAd
          ? (kind, callbacks) => root.ad!.requestAd!(kind, callbacks)
          : undefined,
        getMuteAudio:()=>Boolean(root.game?.settings?.muteAudio),
        addSettingsChangeListener:root.game?.addSettingsChangeListener
          ? listener=>root.game!.addSettingsChangeListener!(listener)
          : undefined,
      };
    } catch {
      return null;
    }
  }

  async initialize(timeoutMs = 2500): Promise<boolean> {
    if (!this.sdk?.init) return false;
    try {
      await Promise.race([
        this.sdk.init(),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("SDK timeout")), timeoutMs),
        ),
      ]);
      this.initialized = true;
      this.applyPlatformMute(Boolean(this.sdk?.getMuteAudio?.()));
      this.sdk?.addSettingsChangeListener?.(settings=>this.applyPlatformMute(Boolean(settings.muteAudio)));
      if (this.active) this.sdk?.gameplayStart?.();
      return true;
    } catch {
      this.sdk = null;
      return false;
    }
  }

  get isAvailable(): boolean {
    return this.initialized && this.sdk !== null;
  }
  get isRewardedAvailable(): boolean {
    return this.isAvailable && typeof this.sdk?.requestAd === "function";
  }
  get isAdShowing(): boolean {
    return this.adShowing;
  }

  loadingStart():void { if(this.initialized)try{this.sdk?.loadingStart?.()}catch{/* optional telemetry */} }
  loadingStop():void { if(this.initialized)try{this.sdk?.loadingStop?.()}catch{/* optional telemetry */} }
  private applyPlatformMute(value:boolean):void {
    const changed=this.platformMuted!==value;this.platformMuted=value;
    if(value)this.bridge.mute();else if(changed&&!this.adShowing)this.bridge.restoreAudio();
  }

  gameplayStart(): void {
    if (this.active || this.adShowing) return;
    this.active = true;
    if (!this.initialized) return;
    try {
      this.sdk?.gameplayStart?.();
    } catch {
      /* safe no-op */
    }
  }
  gameplayStop(): void {
    if (!this.active) return;
    this.active = false;
    if (!this.initialized) return;
    try {
      this.sdk?.gameplayStop?.();
    } catch {
      /* safe no-op */
    }
  }
  happyTime(): void {
    try {
      this.sdk?.happytime?.();
    } catch {
      /* optional */
    }
  }

  requestRewardedAd(): Promise<AdResult> {
    return this.requestAd("rewarded");
  }
  requestMidgameAd(): Promise<AdResult> {
    return this.requestAd("midgame");
  }
  private requestAd(kind: "rewarded" | "midgame"): Promise<AdResult> {
    if (!this.isRewardedAvailable || !this.sdk?.requestAd || this.adShowing)
      return Promise.resolve("unavailable");
    return new Promise((resolve) => {
      let started = false;
      let settled = false;
      const timeout = globalThis.setTimeout(() => finish("error"), this.adTimeoutMs);
      const pause = (): void => {
        if (started) return;
        started = true;
        this.adShowing = true;
        this.gameplayStop();
        this.bridge.pause();
        this.bridge.mute();
        this.bridge.clearInput();
      };
      const finish = (result: AdResult): void => {
        if (settled) return;
        settled = true;
        globalThis.clearTimeout(timeout);
        if (started) {
          this.bridge.clearInput();
          if (!this.platformMuted) this.bridge.restoreAudio();
          this.bridge.resume();
        }
        this.adShowing = false;
        if (started) this.gameplayStart();
        resolve(result);
      };
      try {
        this.sdk!.requestAd!(kind, {
          adStarted: pause,
          adFinished: () =>
            finish(kind === "rewarded" ? "rewarded" : "finished"),
          adError: () => finish("error"),
        });
      } catch {
        finish("error");
      }
    });
  }
}
