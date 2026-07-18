import { describe, expect, it, vi } from "vitest";
import { CrazyGamesAdapter } from "../game/sdk/CrazyGamesAdapter";
import { SafeStorageAdapter, type StorageLike } from "../game/storage/SafeStorageAdapter";

function bridge() {
  return { pause:vi.fn(), resume:vi.fn(), mute:vi.fn(), restoreAudio:vi.fn(), clearInput:vi.fn() };
}

describe("CrazyGames lifecycle",()=>{
  it("defers gameplayStart until SDK initialization and balances stop",async()=>{
    const gameStart=vi.fn(),gameStop=vi.fn(),sdk={init:vi.fn(async()=>{}),gameplayStart:gameStart,gameplayStop:gameStop};
    const adapter=new CrazyGamesAdapter(bridge(),sdk);adapter.gameplayStart();expect(gameStart).not.toHaveBeenCalled();
    await expect(adapter.initialize()).resolves.toBe(true);expect(gameStart).toHaveBeenCalledOnce();adapter.gameplayStop();expect(gameStop).toHaveBeenCalledOnce();
  });

  it("pauses, mutes and restores exactly once for a rewarded ad",async()=>{
    const b=bridge();let callbacks:{adStarted:()=>void;adFinished:()=>void;adError:()=>void}|undefined;
    const sdk={init:vi.fn(async()=>{}),gameplayStart:vi.fn(),gameplayStop:vi.fn(),requestAd:vi.fn((_kind:"rewarded"|"midgame",next:typeof callbacks)=>{callbacks=next})};
    const adapter=new CrazyGamesAdapter(b,sdk,500);await adapter.initialize();adapter.gameplayStart();const result=adapter.requestRewardedAd();callbacks?.adStarted();
    expect(b.pause).toHaveBeenCalledOnce();expect(b.mute).toHaveBeenCalledOnce();expect(b.clearInput).toHaveBeenCalledOnce();callbacks?.adFinished();callbacks?.adFinished();
    await expect(result).resolves.toBe("rewarded");expect(b.resume).toHaveBeenCalledOnce();expect(b.restoreAudio).toHaveBeenCalledOnce();
  });

  it("never grants a reward after an ad error",async()=>{
    const b=bridge();let callbacks:{adStarted:()=>void;adFinished:()=>void;adError:()=>void}|undefined;
    const sdk={init:vi.fn(async()=>{}),requestAd:vi.fn((_kind:"rewarded"|"midgame",next:typeof callbacks)=>{callbacks=next})};const adapter=new CrazyGamesAdapter(b,sdk,500);await adapter.initialize();
    const result=adapter.requestRewardedAd();callbacks?.adStarted();callbacks?.adError();callbacks?.adFinished();await expect(result).resolves.toBe("error");expect(b.resume).toHaveBeenCalledOnce();
  });

  it("honors platform muteAudio changes above in-game audio",async()=>{
    const b=bridge();let listener:((settings:{muteAudio?:boolean})=>void)|undefined;
    const sdk={init:vi.fn(async()=>{}),getMuteAudio:()=>true,addSettingsChangeListener:(next:(settings:{muteAudio?:boolean})=>void)=>{listener=next}};
    const adapter=new CrazyGamesAdapter(b,sdk);await adapter.initialize();expect(b.mute).toHaveBeenCalledOnce();listener?.({muteAudio:false});expect(b.restoreAudio).toHaveBeenCalledOnce();
  });
});

describe("incognito-safe storage",()=>{
  it("falls back to memory when probing or writes throw",()=>{
    const blocked:StorageLike={getItem:()=>{throw new Error("blocked")},setItem:()=>{throw new Error("quota")},removeItem:()=>{throw new Error("blocked")}};
    const storage=new SafeStorageAdapter(blocked);expect(storage.isAvailable()).toBe(false);expect(storage.setItem("checkpoint","safe")).toBe(false);expect(storage.getItem("checkpoint")).toBe("safe");expect(storage.removeItem("checkpoint")).toBe(false);expect(storage.getItem("checkpoint")).toBeNull();
  });
});
