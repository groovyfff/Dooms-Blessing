import { describe, expect, it } from "vitest";
import { CRITICAL_HIT_CHANCE, CRITICAL_HIT_MULTIPLIER, FINAL_PHASE_ONE, FINAL_PHASE_TWO, MINIBOSSES, STAGE_BOSSES, ULTIMATE_CHARGE_SECONDS, ULTIMATE_DURATION_SECONDS, UPGRADES, generateStage, offerUpgrades, playerDamageRoll, stageScale } from "./content";

describe("fantasy run generation",()=>{
  it("uses a 100 second charge and 20 second demon form",()=>{expect(ULTIMATE_CHARGE_SECONDS).toBe(100);expect(ULTIMATE_DURATION_SECONDS).toBe(20)});
  it("applies a balanced critical hit on exactly seven percent of the random interval",()=>{expect(CRITICAL_HIT_CHANCE).toBe(.07);expect(CRITICAL_HIT_MULTIPLIER).toBe(1.75);expect(playerDamageRoll(20,.069)).toEqual({damage:35,critical:true});expect(playerDamageRoll(20,.07)).toEqual({damage:20,critical:false})});
  it("always creates seven chambers with boss only in chamber seven",()=>{
    for(let seed=1;seed<=500;seed++)for(let stage=1;stage<=10;stage++){
      const rooms=generateStage(seed,stage);expect(rooms).toHaveLength(7);expect(rooms[0].miniboss).toBeUndefined();expect(rooms[6].boss).toBeDefined();
      expect(rooms.filter(x=>x.miniboss).every(x=>x.room>=2&&x.room<=6)).toBe(true);
      if(stage===10)expect(rooms[6].boss?.id).toBe(FINAL_PHASE_ONE.id);else expect(STAGE_BOSSES.map(x=>x.id)).toContain(rooms[6].boss?.id);
    }
  });
  it("raises miniboss incidence while keeping the pool canonical",()=>{
    const incidence=(stage:number)=>Array.from({length:4000},(_,i)=>generateStage(i+10,stage).some(x=>x.miniboss)).filter(Boolean).length;
    expect(incidence(8)).toBeGreaterThan(incidence(1));
    for(let seed=1;seed<200;seed++)for(const room of generateStage(seed,9))if(room.miniboss)expect(MINIBOSSES.map(x=>x.id)).toContain(room.miniboss.id);
  });
  it("offers exactly three distinct balanced blessings",()=>{
    for(let seed=1;seed<300;seed++){const offered=offerUpgrades(seed,(seed%10)+1);expect(offered).toHaveLength(3);expect(new Set(offered.map(x=>x.id)).size).toBe(3);expect(offered.every(x=>UPGRADES.includes(x))).toBe(true)}
  });
  it("increases pressure by chamber and stage without unbounded speed",()=>{
    expect(stageScale(1,1)).toEqual({hp:1,damage:1,speed:1});expect(stageScale(2,1).hp).toBeGreaterThan(stageScale(1,7).hp);expect(stageScale(10,7).speed).toBeLessThanOrEqual(1.42);
  });
  it("defines a stronger distinct final second phase",()=>{expect(FINAL_PHASE_TWO.id).not.toBe(FINAL_PHASE_ONE.id);expect(FINAL_PHASE_TWO.hp).toBeGreaterThan(FINAL_PHASE_ONE.hp);expect(FINAL_PHASE_TWO.cooldown).toBeLessThan(FINAL_PHASE_ONE.cooldown)});
});
