import Phaser from "phaser";
import { audioService } from "../../game/audio/AudioService";
import { CrazyGamesAdapter } from "../../game/sdk/CrazyGamesAdapter";
import { DEMON_ID, FINAL_PHASE_ONE, FINAL_PHASE_TWO, HERO_ID, MINIBOSSES, MOBS, STAGE_BOSSES } from "../content";

export class FantasyBootScene extends Phaser.Scene {
  private readonly sdk=new CrazyGamesAdapter({pause:()=>{},resume:()=>{},mute:()=>audioService.setMuted(true),restoreAudio:()=>audioService.setMuted(false),clearInput:()=>{}});
  private loadComplete=false;
  constructor(){ super("fantasy-boot"); }
  preload():void {
    void this.sdk.initialize().then(ready=>{if(ready){this.sdk.loadingStart();if(this.loadComplete)this.sdk.loadingStop()}});
    const actors=[HERO_ID,DEMON_ID,...MOBS.map(x=>x.id),...MINIBOSSES.map(x=>x.id),...STAGE_BOSSES.map(x=>x.id),FINAL_PHASE_ONE.id,FINAL_PHASE_TWO.id];
    for(const id of actors)this.load.spritesheet(`fantasy:${id}`,`assets/fantasy/actors/${id}.png`,{frameWidth:144,frameHeight:144});
    this.load.spritesheet("fantasy:aether-warden-shield","assets/fantasy/actors/aether-warden-shield.png",{frameWidth:144,frameHeight:144});
    this.load.spritesheet("fantasy:impact","assets/fantasy/effects/divine-impact.png",{frameWidth:32,frameHeight:32});
    this.load.image("fantasy:title","assets/fantasy/title-key-art.png");
    this.load.image("fantasy:sanctuary","assets/fantasy/environments/celestial-sanctuary.webp");
    const bar=this.add.rectangle(160,322,320,5,0x182333).setOrigin(0);const fill=this.add.rectangle(160,322,0,5,0x68dcff).setOrigin(0);void bar;
    this.load.on("progress",(value:number)=>fill.width=320*value);
  }
  create():void {
    this.loadComplete=true;this.sdk.loadingStop();
    const arrow=this.add.graphics();arrow.fillStyle(0xfff3b0).fillTriangle(23,0,30,4,23,8);arrow.lineStyle(3,0xd8a940).lineBetween(3,4,24,4);arrow.lineStyle(1,0xffffff,.95).lineBetween(5,3,24,3);arrow.fillStyle(0xbfeeff,.9).fillTriangle(1,4,7,0,6,4).fillTriangle(1,4,7,8,6,4);arrow.generateTexture("fantasy:heaven-arrow",32,9);arrow.destroy();
    const actors=[HERO_ID,DEMON_ID,...MOBS.map(x=>x.id),...MINIBOSSES.map(x=>x.id),...STAGE_BOSSES.map(x=>x.id),FINAL_PHASE_ONE.id,FINAL_PHASE_TWO.id];
    const sequences:Record<string,number[]>={idle:[0,1,0,2],run:[1,0,2,0],attack:[3,4],block:[4],dodge:[5],cast:[6,3],hit:[7],death:[8,9]};
    for(const id of actors)for(const [name,frames] of Object.entries(sequences))this.anims.create({key:`${id}:${name}`,frames:this.anims.generateFrameNumbers(`fantasy:${id}`,{frames}),frameRate:name==="attack"?12:name==="run"?8:5,repeat:name==="idle"||name==="run"?-1:0});
    this.anims.create({key:`${HERO_ID}:shield`,frames:this.anims.generateFrameNumbers("fantasy:aether-warden-shield",{frames:[0,1,0,2]}),frameRate:5,repeat:-1});
    this.anims.create({key:"fantasy:impact",frames:this.anims.generateFrameNumbers("fantasy:impact",{start:0,end:5}),frameRate:20});
    document.getElementById("loading-screen")?.remove();
    this.scene.start("fantasy-title");
  }
}
