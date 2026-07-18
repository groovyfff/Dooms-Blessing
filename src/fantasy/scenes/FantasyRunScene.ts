import Phaser from "phaser";
import { audioService } from "../../game/audio/AudioService";
import { CrazyGamesAdapter } from "../../game/sdk/CrazyGamesAdapter";
import { button, label, panel } from "../../game/ui/PixelUi";
import { fantasySave, type FantasyCheckpoint } from "../FantasySave";
import {
  DEMON_ID, FINAL_PHASE_TWO, HERO_ID, MOBS, ULTIMATE_CHARGE_SECONDS, ULTIMATE_DURATION_SECONDS, generateStage, offerUpgrades, playerDamageRoll, stageScale,
  type EnemyDefinition, type StageRoom, type UpgradeId,
} from "../content";

interface Foe extends Phaser.Physics.Arcade.Sprite {
  definition: EnemyDefinition; hp:number; maxHp:number; damage:number; nextAttack:number; stunnedUntil:number; announced:boolean; phaseTwo:boolean;shadow:Phaser.GameObjects.Ellipse;
}
interface Projectile extends Phaser.Physics.Arcade.Image { damage:number; bornAt:number; }
interface RunData { checkpoint?:FantasyCheckpoint }

export class FantasyRunScene extends Phaser.Scene {
  private seed=1;private stage=1;private room=1;private rooms:StageRoom[]=[];private upgrades:UpgradeId[]=[];
  private hero!:Phaser.Physics.Arcade.Sprite;private heroShadow!:Phaser.GameObjects.Ellipse;private foes:Foe[]=[];private projectiles:Projectile[]=[];private door?:Phaser.Physics.Arcade.Sprite;private doorLabel?:Phaser.GameObjects.Text;private pickups:Phaser.Physics.Arcade.Image[]=[];
  private cursors!:Phaser.Types.Input.Keyboard.CursorKeys;private keys!:Record<string,Phaser.Input.Keyboard.Key>;private move=new Phaser.Math.Vector2();private aim=new Phaser.Math.Vector2(1,0);
  private touchMove=new Phaser.Math.Vector2();
  private hp=120;private maxHp=120;private shield=100;private maxShield=100;private shieldHeld=false;private shieldBrokenUntil=0;private dodgeReadyAt=0;private dodgeMotionUntil=0;private abilityReadyAt=0;private abilityTransforming=false;private ultimate=0;private ultimateUntil=0;private invulnerableUntil=0;private attackReadyAt=0;
  private shieldVisualActive=false;private shieldAura?:Phaser.GameObjects.Graphics;private lastDamage?:{amount:number;critical:boolean};
  private paused=false;private overlay=true;private roomCleared=false;private controls?:Phaser.GameObjects.Container;private hpFill?:Phaser.GameObjects.Rectangle;private shieldFill?:Phaser.GameObjects.Rectangle;private ultFill?:Phaser.GameObjects.Rectangle;private roomLabel?:Phaser.GameObjects.Text;private cooldownLabel?:Phaser.GameObjects.Text;private bossUi?:Phaser.GameObjects.Container;private sdk?:CrazyGamesAdapter;
  constructor(){super("fantasy-run")}
  init(data:RunData):void{
    const cp=data.checkpoint;this.seed=cp?.seed??((Date.now()>>>0)||1);this.stage=cp?.stage??1;this.upgrades=[...(cp?.upgrades??[])];this.room=1;this.maxHp=this.maxHealth();this.hp=this.maxHp;this.maxShield=this.maxShieldValue();this.shield=this.maxShield;this.overlay=true;
  }
  create():void{
    document.body.dataset.scene="run";document.body.dataset.stage=String(this.stage);document.body.dataset.room="1";
    this.physics.world.setBounds(24,48,592,280);this.cameras.main.setBackgroundColor("#0b1118");
    this.rooms=generateStage(this.seed,this.stage);this.drawSanctuary();
    this.heroShadow=this.add.ellipse(104,218,44,13,0x02050a,.38).setDepth(14);this.hero=this.physics.add.sprite(104,190,`fantasy:${HERO_ID}`,0).setScale(.68).setDepth(20).setCollideWorldBounds(true);
    this.hero.body?.setSize(50,70).setOffset(47,35);this.hero.play(`${HERO_ID}:idle`);
    this.createHud();this.bindInput();this.configureSdk();this.startRoom();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{this.sdk?.gameplayStop();audioService.stopMusic();this.input.keyboard?.removeAllListeners();this.game.events.off("external-pause",this.externalPause,this)});
  }
  private configureSdk():void{
    const settings=fantasySave.loadSettings();audioService.setVolumes(settings.master,settings.music,settings.effects);audioService.setTheme("fallen-gate",this.stage);audioService.startMusic(.9+this.stage*.055);
    this.sdk=new CrazyGamesAdapter({pause:()=>{this.physics.pause();this.paused=true},resume:()=>{this.physics.resume();this.paused=false},mute:()=>audioService.setMuted(true),restoreAudio:()=>audioService.setMuted(false),clearInput:()=>{this.hero?.setVelocity(0);this.shieldHeld=false}});
    void this.sdk.initialize();this.game.events.on("external-pause",this.externalPause,this);
  }
  private drawSanctuary():void{
    this.children.getByName("sanctuary-art")?.destroy();
    const corruption=(this.stage-1)/9,hell=corruption>.52,root=this.add.container(0,0).setName("sanctuary-art").setDepth(0),back=this.add.image(0,0,"fantasy:sanctuary").setOrigin(0).setDisplaySize(640,360);
    const grade=Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(0xffffff),Phaser.Display.Color.ValueToColor(0x6f2430),100,Math.round(corruption*82));back.setTint(Phaser.Display.Color.GetColor(grade.r,grade.g,grade.b));root.add(back);
    const g=this.add.graphics();root.add(g);g.fillStyle(0x07101b,.08+.18*corruption).fillRoundedRect(22,91,596,242,26);g.lineStyle(2,hell?0xe34b3f:0xf0cf78,.35+.25*corruption).strokeEllipse(320,224,570,232);g.lineStyle(1,hell?0xff604e:0x9eeaff,.2).strokeEllipse(320,224,520,202);
    g.fillStyle(0x03050a,.5).fillRect(0,45,640,26);g.fillStyle(0x03050a,.24).fillRect(0,71,640,18);g.fillStyle(0x03050a,.2).fillRect(0,342,640,18);
    for(let i=0;i<10;i++){const a=i*Math.PI/5,r=38+(i%2)*25,x=320+Math.cos(a)*r,y=221+Math.sin(a)*r*.55;g.fillStyle(hell?0xe64b37:0xf4d77b,.13+.13*corruption).fillCircle(x,y,2+(i%3));}
    if(corruption>.16)for(let i=0;i<18;i++){const x=52+(i*73+this.stage*17)%536,y=122+(i*47)%188;g.lineStyle(1+(i%2),0xe63c35,.18+corruption*.48).beginPath().moveTo(x,y).lineTo(x+8,y+7).lineTo(x+3,y+16).lineTo(x+14,y+24).strokePath();}
    if(hell)for(let i=0;i<32;i++){const x=(i*97+this.stage*31)%640,y=92+(i*43)%238;g.fillStyle(i%3?0xe44932:0x8e2448,.14+.18*corruption).fillCircle(x,y,1+(i%2));}
  }
  private bindInput():void{
    this.cursors=this.input.keyboard!.createCursorKeys();this.keys=this.input.keyboard!.addKeys("W,A,S,D,SHIFT,E,Q,ESC") as Record<string,Phaser.Input.Keyboard.Key>;
    this.keys.SHIFT.on("down",()=>this.dodge());this.keys.E.on("down",()=>this.ability());this.keys.Q.on("down",()=>this.useUltimate());this.keys.ESC.on("down",()=>this.togglePause());
    this.input.on("pointermove",(p:Phaser.Input.Pointer)=>{this.aim.set(p.worldX-this.hero.x,p.worldY-this.hero.y);if(this.aim.lengthSq())this.aim.normalize()});
    this.input.on("pointerdown",(p:Phaser.Input.Pointer)=>{if(p.button===0)this.swordAttack();if(p.button===2&&!this.isDemon())this.shieldHeld=true});
    this.input.on("pointerup",(p:Phaser.Input.Pointer)=>{if(p.button===2)this.shieldHeld=false});
    this.createTouchControls();
  }
  private createHud():void{
    const bg=this.add.rectangle(0,0,640,45,0x080b12,.94).setOrigin(0).setDepth(80);void bg;
    this.add.image(9,4,`fantasy:${HERO_ID}`,0).setOrigin(0).setCrop(30,14,84,105).setDisplaySize(32,37).setDepth(82);
    label(this,45,3,"AETHER WARDEN",8,"#dcecff").setDepth(82);this.hpFill=this.add.rectangle(46,16,128,6,0xd94b59).setOrigin(0).setDepth(82);this.shieldFill=this.add.rectangle(46,27,100,5,0x69d7ff).setOrigin(0).setDepth(82);
    this.roomLabel=label(this,320,4,"",9,"#f3d47b",.5).setAlign("center").setDepth(82);this.cooldownLabel=label(this,464,4,"",7,"#dbe7ed").setDepth(82);
    this.add.rectangle(464,30,144,6,0x171b24).setOrigin(0).setDepth(81);this.ultFill=this.add.rectangle(465,31,0,4,0xc33b42).setOrigin(0).setDepth(82);
    if(fantasySave.loadSettings().showControls&&!window.matchMedia('(pointer: coarse)').matches)this.showControlGuide();
  }
  private showControlGuide():void{
    this.controls?.destroy();const root=this.add.container(0,0).setDepth(90);root.add(this.add.rectangle(8,288,318,63,0x080b12,.86).setOrigin(0).setStrokeStyle(1,0x637c8b));
    root.add(label(this,17,294,"WASD  MOVE     LMB  SWORD     RMB  HOLD SHIELD\nSHIFT BAT DODGE [5s]    E  DEMON CLEAVE [14s]\nQ  ABYSSAL FORM [100s / 20s]",7,"#d9e6eb"));
    const hide=label(this,314,292,"×",10,"#e6bd55",1).setInteractive({useHandCursor:true}).on("pointerdown",()=>root.setVisible(false));root.add(hide);this.controls=root;
  }
  private startRoom():void{
    this.foes.forEach(x=>{x.shadow.destroy();x.destroy()});this.foes=[];this.projectiles.forEach(x=>x.destroy());this.projectiles=[];this.pickups.forEach(x=>x.destroy());this.pickups=[];this.door?.destroy();this.door=undefined;this.doorLabel?.destroy();this.doorLabel=undefined;this.bossUi?.destroy();this.roomCleared=false;this.overlay=true;this.abilityTransforming=false;if(!this.isDemon())this.setNormalHero();
    this.invulnerableUntil=this.time.now+1200;this.dodgeMotionUntil=0;document.body.dataset.room=String(this.room);const spec=this.rooms[this.room-1];this.roomLabel?.setText(`STAGE ${this.stage}/10 · CHAMBER ${this.room}/7\n${this.stageName()}`);
    const boss=spec.boss??spec.miniboss;if(boss)this.showAnnouncement(boss,()=>this.spawnEncounter(spec));else{this.spawnEncounter(spec);this.overlay=false;this.sdk?.gameplayStart()}
  }
  private stageName():string { const names=["THE FIRST LIGHT","GARDENS OF OATH","CHOIR ASCENT","FRACTURED EDEN","ASHEN FIRMAMENT","THE BLEEDING CLOUD","CINDER THRONE","BLACK HALO","HELL'S VESTIBULE","THE TENTH GATE"];return names[this.stage-1] }
  private showAnnouncement(def:EnemyDefinition,done:()=>void):void{
    this.sdk?.gameplayStop();audioService.tone("power");const root=this.add.container(0,0).setDepth(150);root.add(this.add.rectangle(0,0,640,360,0x05060a,.91).setOrigin(0));root.add(this.add.sprite(320,154,`fantasy:${def.id}`,0).setScale(def.rank==="boss"||def.rank==="final"?1:.78));
    root.add(label(this,320,42,def.rank==="miniboss"?"OMEN ENTERS THE SANCTUARY":this.stage===10?"THE TENTH SEAL BREAKS":"THE GATE REMEMBERS",10,"#d44b4b",.5));root.add(label(this,320,238,def.name.toUpperCase(),21,"#f1d27a",.5));root.add(label(this,320,271,def.title.toUpperCase(),8,"#d6e3e8",.5));
    this.cameras.main.shake(260,.006);this.time.delayedCall(1850,()=>{root.destroy();done();this.overlay=false;this.sdk?.gameplayStart()});
  }
  private spawnEncounter(spec:StageRoom):void{
    if(spec.boss){this.spawnFoe(spec.boss,430,178,true);return}if(spec.miniboss){this.spawnFoe(spec.miniboss,430,178,true);this.spawnFoe(MOBS[0],480,245);return}
    const count=Math.min(8,2+Math.floor((this.stage+this.room)/2));for(let i=0;i<count;i++){const roll=(i+this.room+this.stage)%7;const def=roll>=5?MOBS[2]:roll>=2?MOBS[1]:MOBS[0];this.spawnFoe(def,250+(i%4)*88,105+Math.floor(i/4)*125)}
  }
  private spawnFoe(def:EnemyDefinition,x:number,y:number,boss=false):void{
    const scale=stageScale(this.stage,this.room),bossRamp=boss?Math.min(1,.65+this.stage*.1):1,foe=this.physics.add.sprite(x,y,`fantasy:${def.id}`,0) as Foe;foe.shadow=this.add.ellipse(x,y+25,boss?54:36,boss?16:11,0x020308,.34).setDepth(13);foe.definition=def;foe.maxHp=def.hp*scale.hp*bossRamp;foe.hp=foe.maxHp;foe.damage=def.damage*scale.damage*(boss?Math.min(1,.72+this.stage*.08):1);foe.nextAttack=this.time.now+900;foe.stunnedUntil=0;foe.announced=boss;foe.phaseTwo=false;
    foe.setScale(boss?.78:def.rank==="miniboss"?.66:.5).setDepth(18).setCollideWorldBounds(true).play(`${def.id}:idle`);if(boss)foe.body?.setSize(60,72).setOffset(42,34);else if(def.rank==="miniboss")foe.body?.setSize(54,66).setOffset(45,37);else foe.body?.setSize(50,62).setOffset(47,39);this.foes.push(foe);
    if(boss)this.makeBossBar(foe);
  }
  private makeBossBar(foe:Foe):void{
    const root=this.add.container(0,0).setDepth(88);root.add(panel(this,152,47,336,28,0x080b12));root.add(label(this,320,50,foe.definition.name.toUpperCase(),8,"#f1d27a",.5));const track=this.add.rectangle(169,64,302,6,0x27151a).setOrigin(0),fill=this.add.rectangle(170,65,300,4,0xd7424f).setOrigin(0);root.add([track,fill]);root.setData("fill",fill);this.bossUi=root;
  }
  update(time:number,delta:number):void{
    if(this.paused||this.overlay)return;this.updateHero(time,delta);this.updateFoes(time,delta);this.updateProjectiles(time);this.updateHud(time);
    if(this.roomCleared&&this.door&&Phaser.Math.Distance.Between(this.hero.x,this.hero.y,this.door.x,this.door.y)<34)this.enterDoor();
    window.__FALLEN_GATE_TELEMETRY__={scene:"run",stage:this.stage,room:this.room,hp:Math.round(this.hp*10)/10,maxHp:this.maxHp,shield:Math.round(this.shield*10)/10,ultimate:Math.round(this.ultimate*10)/10,demon:this.isDemon(),abilityTransforming:this.abilityTransforming,shielding:this.shieldVisualActive,lastDamage:this.lastDamage,roomCleared:this.roomCleared,door:this.door?{x:this.door.x,y:this.door.y}:null,hero:{x:Math.round(this.hero.x),y:Math.round(this.hero.y)},foes:this.foes.filter(x=>x.active).map(x=>({id:x.definition.id,x:Math.round(x.x),y:Math.round(x.y),hp:Math.round(x.hp)})),projectiles:this.projectiles.filter(x=>x.active).map(x=>({x:Math.round(x.x),y:Math.round(x.y)}))};
  }
  private updateHero(time:number,delta:number):void{
    const left=this.keys.A.isDown||this.cursors.left.isDown,right=this.keys.D.isDown||this.cursors.right.isDown,up=this.keys.W.isDown||this.cursors.up.isDown,down=this.keys.S.isDown||this.cursors.down.isDown;this.move.set(Number(right)-Number(left),Number(down)-Number(up));if(this.touchMove.lengthSq())this.move.copy(this.touchMove);if(this.move.lengthSq())this.move.normalize();if(this.abilityTransforming)this.move.set(0,0);
    const shielding=this.shieldHeld&&!this.isDemon()&&!this.abilityTransforming&&time>=this.shieldBrokenUntil&&this.shield>0;this.setShieldVisual(shielding);const speed=(shielding?72:this.isDemon()?112:126);if(time>=this.dodgeMotionUntil)this.hero.setVelocity(this.move.x*speed,this.move.y*speed);
    if(this.move.lengthSq()&&this.hero.anims.currentAnim?.key.endsWith(":idle"))this.hero.play(`${this.isDemon()?DEMON_ID:HERO_ID}:run`,true);else if(!this.move.lengthSq()&&this.hero.anims.currentAnim?.key.endsWith(":run"))this.hero.play(`${this.isDemon()?DEMON_ID:HERO_ID}:idle`,true);
    if(Math.abs(this.move.x)>.1)this.hero.setFlipX(this.move.x<0);this.hero.setRotation(Phaser.Math.Linear(this.hero.rotation,this.move.x*.045,.18)).setDepth(20+this.hero.y*.01);
    const regen=.42+this.count("healthRegen")*.18*this.upgradePotency();this.hp=Math.min(this.maxHp,this.hp+regen*delta/1000);
    if(this.shield<=0&&this.shieldBrokenUntil>0&&time>=this.shieldBrokenUntil){this.shield=this.maxShield;this.shieldBrokenUntil=0}
    else if(!shielding&&this.shieldBrokenUntil===0)this.shield=Math.min(this.maxShield,this.shield+13*delta/1000);
    if(this.ultimateUntil>0){if(time>=this.ultimateUntil)this.endUltimate()}else this.ultimate=Math.min(ULTIMATE_CHARGE_SECONDS,this.ultimate+(1+this.count("ultimate")*.08*this.upgradePotency())*delta/1000);
    this.heroShadow.setPosition(this.hero.x,this.hero.y+27).setScale(this.isDemon()||this.abilityTransforming?1.35:1);this.shieldAura?.setPosition(this.hero.x,this.hero.y);if(delta>120)this.hero.setVelocity(0);
  }
  private updateFoes(time:number,delta:number):void{
    for(const foe of this.foes){if(!foe.active)continue;foe.shadow.setPosition(foe.x,foe.y+(foe.definition.rank==="boss"||foe.definition.rank==="final"?29:23));foe.setFlipX(this.hero.x>foe.x).setDepth(18+foe.y*.01);if(time<foe.stunnedUntil){foe.setVelocity(0);foe.setTint(0x81b8ff);continue}else foe.clearTint();
      const d=Phaser.Math.Distance.Between(foe.x,foe.y,this.hero.x,this.hero.y),def=foe.definition,scale=stageScale(this.stage,this.room);
      if(d>def.range*.82)this.physics.moveToObject(foe,this.hero,def.speed*scale.speed);else foe.setVelocity(0);
      if(time>=foe.nextAttack&&d<def.range){foe.nextAttack=time+def.cooldown/scale.speed;this.enemyAttack(foe)}
      if(this.bossUi){const fill=this.bossUi.getData("fill") as Phaser.GameObjects.Rectangle;fill?.setSize(300*Math.max(0,foe.hp/foe.maxHp),4)}
    }
    void delta;
  }
  private enemyAttack(foe:Foe):void{
    const def=foe.definition,warning=this.createAttackTelegraph(foe);foe.play(`${def.id}:attack`,true);audioService.tone("shoot");
    this.tweens.add({targets:warning,scale:1.08,alpha:.3,duration:430,onComplete:()=>{warning.destroy();if(!foe.active)return;
      if(["arrow","fan","beam","orbit","nova","flame"].includes(def.pattern))this.firePattern(foe);else if(Phaser.Math.Distance.Between(foe.x,foe.y,this.hero.x,this.hero.y)<def.range+18)this.receiveDamage(foe.damage,foe.x,foe.y);
      foe.play(`${def.id}:idle`,true);
    }});
  }
  private createAttackTelegraph(foe:Foe):Phaser.GameObjects.Container{
    const root=this.add.container(foe.x,foe.y).setDepth(10),g=this.add.graphics(),pattern=foe.definition.pattern,ranged=["arrow","fan","beam","flame"].includes(pattern);root.add(g);
    if(ranged){const angle=Phaser.Math.Angle.Between(foe.x,foe.y,this.hero.x,this.hero.y),length=pattern==="beam"?165:pattern==="fan"?118:96;root.setRotation(angle);g.fillStyle(0xf3c65f,.1).fillRoundedRect(8,-6,length,12,5);g.lineStyle(2,0xffe59a,.75).lineBetween(10,0,length,0);for(let x=28;x<length;x+=24)g.fillStyle(0xfff0b0,.45).fillTriangle(x,-5,x+8,0,x,5);g.fillStyle(0xffffff,.75).fillTriangle(length-3,-8,length+10,0,length-3,8)}
    else {const radius=pattern==="nova"?64:pattern==="slam"?45:30;g.fillStyle(0xb51f35,.1).fillCircle(0,0,radius);g.lineStyle(2,0xffb36b,.7).strokeCircle(0,0,radius);g.lineStyle(1,0xffe2a0,.45).strokeCircle(0,0,radius*.62);for(let i=0;i<10;i++){const a=i*Math.PI/5,x=Math.cos(a)*radius,y=Math.sin(a)*radius;g.fillStyle(0xffd47c,.62).fillTriangle(x,y,Math.cos(a-.12)*radius*.72,Math.sin(a-.12)*radius*.72,Math.cos(a+.12)*radius*.72,Math.sin(a+.12)*radius*.72)}}
    return root;
  }
  private firePattern(foe:Foe):void{
    const base=Phaser.Math.Angle.Between(foe.x,foe.y,this.hero.x,this.hero.y),count=foe.definition.pattern==="fan"?5:foe.definition.pattern==="nova"?12:foe.definition.pattern==="orbit"?8:foe.definition.pattern==="flame"?3:1;
    for(let i=0;i<count;i++){const spread=foe.definition.pattern==="nova"||foe.definition.pattern==="orbit"?i*Math.PI*2/count:(i-(count-1)/2)*.18,angle=base+spread,isArrow=foe.definition.pattern==="arrow"||foe.definition.pattern==="fan",p=this.physics.add.image(foe.x,foe.y,isArrow?"fantasy:heaven-arrow":"fantasy:impact",isArrow?undefined:0) as Projectile;p.damage=foe.damage*(count>5?.62:count>1?.78:1);p.bornAt=this.time.now;if(isArrow){p.setScale(.82).setRotation(angle).setDepth(17);p.body?.setSize(27,7);const trail=this.add.rectangle(foe.x-Math.cos(angle)*10,foe.y-Math.sin(angle)*10,18,2,0xffe59a,.58).setRotation(angle).setDepth(16);this.tweens.add({targets:trail,alpha:0,scaleX:1.8,duration:190,onComplete:()=>trail.destroy()})}else{p.setScale(.42).setTint(foe.definition.tint).setDepth(17);p.body?.setCircle(9)}p.setVelocity(Math.cos(angle)*(foe.definition.pattern==="beam"?245:175),Math.sin(angle)*(foe.definition.pattern==="beam"?245:175));this.projectiles.push(p)}
  }
  private updateProjectiles(time:number):void{
    for(const p of this.projectiles){if(!p.active)continue;if(time-p.bornAt>3300||p.x<18||p.x>622||p.y<45||p.y>334){p.destroy();continue}if(Phaser.Math.Distance.Between(p.x,p.y,this.hero.x,this.hero.y)<22){this.receiveDamage(p.damage,p.x,p.y);p.destroy()}}
  }
  private swordAttack():void{
    if(this.overlay||this.paused||this.shieldHeld||this.abilityTransforming||this.time.now<this.attackReadyAt)return;this.attackReadyAt=this.time.now+(this.isDemon()?520:310);const id=this.isDemon()?DEMON_ID:HERO_ID;this.hero.play(`${id}:attack`,true);const radius=this.isDemon()?112:58,angle=Math.atan2(this.aim.y,this.aim.x),spread=this.isDemon()?2.35:1.05,slash=this.add.graphics().setPosition(this.hero.x,this.hero.y).setRotation(angle).setDepth(25),color=this.isDemon()?0xff493e:0x8ee8ff;
    slash.lineStyle(this.isDemon()?15:10,color,.13).beginPath().arc(0,0,radius,-spread,spread).strokePath();slash.lineStyle(this.isDemon()?7:4,this.isDemon()?0xff784f:0xf1cf72,.92).beginPath().arc(0,0,radius-2,-spread,spread).strokePath();slash.lineStyle(2,0xffffff,.95).beginPath().arc(0,0,radius-4,-spread*.9,spread*.9).strokePath();for(let i=0;i<6;i++){const a=-spread+i*spread*2/5;slash.fillStyle(i%2?color:0xffffff,.85).fillTriangle(Math.cos(a)*radius,Math.sin(a)*radius,Math.cos(a-.08)*(radius+10),Math.sin(a-.08)*(radius+10),Math.cos(a+.08)*(radius+5),Math.sin(a+.08)*(radius+5))}
    this.tweens.add({targets:slash,alpha:0,scale:1.16,rotation:angle+.12,duration:210,ease:"Cubic.easeOut",onComplete:()=>slash.destroy()});const damage=20*(1+this.count("sword")*.07*this.upgradePotency())*(this.isDemon()?1.55:1);
    this.time.delayedCall(80,()=>{for(const foe of this.foes)if(foe.active){const d=Phaser.Math.Distance.Between(this.hero.x,this.hero.y,foe.x,foe.y),a=Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(this.hero.x,this.hero.y,foe.x,foe.y)-angle);if(d<radius&&(this.isDemon()||Math.abs(a)<1.25))this.damageFoe(foe,damage)}audioService.tone("hit")});
  }
  private ability():void{
    if(this.overlay||this.isDemon()||this.abilityTransforming||this.time.now<this.abilityReadyAt)return;this.abilityReadyAt=this.time.now+14000;this.abilityTransforming=true;this.invulnerableUntil=this.time.now+760;this.hero.setVelocity(0);this.shieldHeld=false;this.setDemonHero("cast");this.hero.setScale(.58).setAlpha(.45);this.tweens.add({targets:this.hero,scaleX:.82,scaleY:.82,alpha:1,duration:180,ease:"Back.easeOut"});
    const radius=128,rune=this.add.graphics().setPosition(this.hero.x,this.hero.y).setDepth(24);rune.fillStyle(0x7d1018,.18).fillCircle(0,0,radius);rune.lineStyle(6,0xff4a3d,.9).strokeCircle(0,0,radius*.72);rune.lineStyle(2,0xffd08a,.72).strokeCircle(0,0,radius*.43);for(let i=0;i<12;i++){const a=i*Math.PI/6,x1=Math.cos(a)*35,y1=Math.sin(a)*35,x2=Math.cos(a)*120,y2=Math.sin(a)*120;rune.lineStyle(i%3===0?5:2,i%2?0xff493d:0xd39bff,.78).lineBetween(x1,y1,x2,y2);rune.fillStyle(i%2?0x9d254d:0xffb057,.9).fillTriangle(x2,y2,Math.cos(a-.11)*98,Math.sin(a-.11)*98,Math.cos(a+.11)*98,Math.sin(a+.11)*98)}this.tweens.add({targets:rune,scale:1.2,rotation:.24,alpha:0,duration:520,ease:"Cubic.easeOut",onComplete:()=>rune.destroy()});
    this.time.delayedCall(150,()=>{if(!this.hero.active)return;this.hero.play(`${DEMON_ID}:attack`,true);const cleave=this.add.graphics().setPosition(this.hero.x,this.hero.y).setDepth(27);for(let ring=0;ring<3;ring++)cleave.lineStyle(12-ring*4,ring===1?0xffa04d:ring===2?0xffffff:0x8f1627,ring===2?.9:.34).beginPath().arc(0,0,82+ring*14,-2.8,2.65).strokePath();for(let i=0;i<14;i++){const a=i*Math.PI/7;cleave.fillStyle(i%2?0xff5b3d:0xc08cff,.85).fillTriangle(Math.cos(a)*74,Math.sin(a)*74,Math.cos(a-.09)*132,Math.sin(a-.09)*132,Math.cos(a+.09)*112,Math.sin(a+.09)*112)}this.tweens.add({targets:cleave,scale:1.16,rotation:.35,alpha:0,duration:420,onComplete:()=>cleave.destroy()});const damage=34*(1+this.count("magic")*.08*this.upgradePotency());for(const foe of this.foes)if(foe.active&&Phaser.Math.Distance.Between(this.hero.x,this.hero.y,foe.x,foe.y)<radius){this.damageFoe(foe,damage);foe.stunnedUntil=this.time.now+3000}if(!fantasySave.loadSettings().reducedFlashes)this.cameras.main.flash(180,130,20,24,false);this.cameras.main.shake(260,.006);audioService.tone("power")});
    this.time.delayedCall(700,()=>{this.abilityTransforming=false;if(!this.isDemon()&&this.hero.active)this.setNormalHero()});
  }
  private dodge():void{
    const cooldown=Math.max(3.8,5-this.count("dodge")*.15*this.upgradePotency());if(this.overlay||this.abilityTransforming||this.time.now<this.dodgeReadyAt)return;this.dodgeReadyAt=this.time.now+cooldown*1000;this.invulnerableUntil=this.time.now+520;this.dodgeMotionUntil=this.time.now+480;const dir=this.move.lengthSq()?this.move.clone():this.aim.clone();if(!dir.lengthSq())dir.set(1,0);dir.normalize();
    this.hero.play(`${this.isDemon()?DEMON_ID:HERO_ID}:dodge`,true).setAlpha(.45).setVelocity(dir.x*390,dir.y*390);for(let i=0;i<7;i++){const bat=this.add.triangle(this.hero.x+(Math.random()-.5)*35,this.hero.y+(Math.random()-.5)*28,0,6,5,0,10,6,0x19101f,.8).setDepth(23);this.tweens.add({targets:bat,x:bat.x-dir.x*38+(Math.random()-.5)*30,y:bat.y-dir.y*38+(Math.random()-.5)*20,alpha:0,duration:420,onComplete:()=>bat.destroy()})}this.time.delayedCall(480,()=>this.hero.setAlpha(1));audioService.tone("dodge");
  }
  private useUltimate():void{
    if(this.overlay||this.isDemon()||this.abilityTransforming||this.ultimate<ULTIMATE_CHARGE_SECONDS)return;this.ultimate=0;this.ultimateUntil=this.time.now+ULTIMATE_DURATION_SECONDS*1000;this.hp=this.maxHp;this.setDemonHero("cast");this.invulnerableUntil=this.time.now+1200;
    if(!fantasySave.loadSettings().reducedFlashes)this.cameras.main.flash(360,190,20,22,false);this.cameras.main.shake(480,.008);for(let i=0;i<3;i++)this.time.delayedCall(i*160,()=>{const r=this.add.circle(this.hero.x,this.hero.y,28+i*18,0xa51f2a,.22).setStrokeStyle(5,0xff5947).setDepth(24);this.tweens.add({targets:r,scale:4,alpha:0,duration:520,onComplete:()=>r.destroy()})});audioService.tone("power");
  }
  private setDemonHero(animation="idle"):void{this.hero.setTexture(`fantasy:${DEMON_ID}`,0).setScale(.82);this.hero.body?.setSize(60,78).setOffset(42,31);this.hero.play(`${DEMON_ID}:${animation}`,true)}
  private setNormalHero():void{this.hero.setTexture(`fantasy:${HERO_ID}`,0).setScale(.68).setAlpha(1);this.hero.body?.setSize(50,70).setOffset(47,35);this.hero.play(`${HERO_ID}:idle`,true)}
  private setShieldVisual(active:boolean):void{
    if(active===this.shieldVisualActive)return;this.shieldVisualActive=active;
    if(active){this.hero.setTexture("fantasy:aether-warden-shield",0).setScale(.74).play(`${HERO_ID}:shield`,true);const aura=this.add.graphics().setDepth(24);aura.fillStyle(0x58dfff,.1).fillTriangle(-37,-38,32,-30,39,35).fillTriangle(-37,-38,39,35,-30,43);aura.lineStyle(3,0x8cecff,.82).beginPath().moveTo(-37,-38).lineTo(32,-30).lineTo(39,35).lineTo(-30,43).closePath().strokePath();aura.lineStyle(1,0xffffff,.65).beginPath().moveTo(-29,-29).lineTo(24,-23).lineTo(30,27).lineTo(-23,34).closePath().strokePath();this.shieldAura=aura;this.tweens.add({targets:aura,alpha:.62,duration:360,yoyo:true,repeat:-1})}
    else {this.shieldAura?.destroy();this.shieldAura=undefined;if(!this.isDemon()&&!this.abilityTransforming&&this.hero.active)this.setNormalHero()}
  }
  private endUltimate():void{this.ultimateUntil=0;this.setNormalHero()}
  private receiveDamage(amount:number,x:number,y:number):void{
    if(this.roomCleared||this.time.now<this.invulnerableUntil)return;if(this.isDemon())amount*=.14;else if(this.shieldHeld&&this.time.now>=this.shieldBrokenUntil&&this.shield>0){const absorbed=Math.min(this.shield,amount*1.2);this.shield-=absorbed;amount*=.1;if(this.shield<=0){this.shield=0;this.shieldBrokenUntil=this.time.now+Math.max(5200,8000-this.count("shieldRegen")*450*this.upgradePotency());audioService.tone("hurt")}else audioService.tone("dodge")}
    this.hp=Math.max(0,this.hp-amount);this.hero.setTintFill(0xff5a67);this.time.delayedCall(80,()=>this.hero.clearTint());const dx=this.hero.x-x,dy=this.hero.y-y,d=Math.max(1,Math.hypot(dx,dy));this.hero.setVelocity(dx/d*90,dy/d*90);audioService.tone("hurt");if(this.hp<=0)this.die();
  }
  private damageFoe(foe:Foe,damage:number):void{
    if(!foe.active)return;const result=playerDamageRoll(damage,Math.random()),dealt=result.damage;this.lastDamage={amount:Math.round(dealt),critical:result.critical};foe.hp-=dealt;this.showDamageNumber(foe,dealt,result.critical);foe.play(`${foe.definition.id}:hit`,true);foe.setTintFill(result.critical?0xffd36a:0xffffff);this.time.delayedCall(result.critical?110:65,()=>{if(foe.active)foe.clearTint()});const fx=this.add.sprite(foe.x,foe.y,"fantasy:impact",0).setScale(result.critical?1.45:.9).setTint(result.critical?0xff9d31:0xffffff).setDepth(28).play("fantasy:impact");fx.once("animationcomplete",()=>fx.destroy());if(result.critical){this.cameras.main.shake(90,.003);audioService.tone("power")}
    if(foe.hp<=0){if(this.stage===10&&this.room===7&&!foe.phaseTwo){this.beginFinalPhaseTwo(foe);return}this.defeatFoe(foe)}
  }
  private showDamageNumber(foe:Foe,damage:number,critical:boolean):void{
    const value=Math.round(damage),x=Phaser.Math.Clamp(foe.x,42,598),y=Phaser.Math.Clamp(foe.y-(foe.definition.rank==="boss"||foe.definition.rank==="final"?52:40),92,305),text=label(this,x,y,critical?`✦ CRIT ${value}`:`-${value}`,critical?18:14,critical?"#ffc34d":"#ffffff",.5).setDepth(195).setStroke("#240307",critical?6:4);text.setScale(critical?1.25:1);this.tweens.add({targets:text,y:text.y-(critical?42:31),scale:critical?1.04:.88,alpha:0,duration:critical?1250:950,ease:"Cubic.easeOut",onComplete:()=>text.destroy()});
    if(critical){const burst=this.add.graphics().setPosition(foe.x,foe.y).setDepth(29);for(let i=0;i<10;i++){const a=i*Math.PI/5;burst.lineStyle(i%2?3:5,i%2?0xffffff:0xff8b28,.9).lineBetween(Math.cos(a)*12,Math.sin(a)*12,Math.cos(a)*38,Math.sin(a)*38)}this.tweens.add({targets:burst,scale:1.45,alpha:0,duration:300,onComplete:()=>burst.destroy()})}
  }
  private beginFinalPhaseTwo(old:Foe):void{
    old.phaseTwo=true;old.definition=FINAL_PHASE_TWO;old.setTexture(`fantasy:${FINAL_PHASE_TWO.id}`,0).setScale(.78).play(`${FINAL_PHASE_TWO.id}:cast`);old.maxHp=FINAL_PHASE_TWO.hp*stageScale(this.stage,this.room).hp;old.hp=old.maxHp;old.damage=FINAL_PHASE_TWO.damage*stageScale(this.stage,this.room).damage;old.nextAttack=this.time.now+2400;
    this.bossUi?.destroy();this.bossUi=undefined;this.overlay=true;this.showAnnouncement(FINAL_PHASE_TWO,()=>{this.makeBossBar(old);old.phaseTwo=true});
  }
  private defeatFoe(foe:Foe):void{
    foe.play(`${foe.definition.id}:death`,true);foe.disableBody(true,false);this.tweens.add({targets:[foe,foe.shadow],alpha:0,duration:420,onComplete:()=>{foe.shadow.destroy();foe.destroy()}});if(Math.random()<.02)this.dropHealth(foe.x,foe.y);if(this.foes.every(x=>!x.active))this.clearRoom();
  }
  private dropHealth(x:number,y:number):void{
    const pickup=this.physics.add.image(x,y,"fantasy:impact",2).setTint(0x70ff9c).setScale(.72).setDepth(16) as Phaser.Physics.Arcade.Image;this.pickups.push(pickup);const cross=this.add.graphics().setDepth(17);cross.fillStyle(0xcaffd4).fillRect(x-3,y-10,6,20).fillRect(x-10,y-3,20,6);this.tweens.add({targets:[pickup,cross],alpha:.55,y:"-=4",duration:520,yoyo:true,repeat:-1});this.physics.add.overlap(this.hero,pickup,()=>{this.hp=this.maxHp;pickup.destroy();cross.destroy();audioService.tone("power")});
  }
  private clearRoom():void{
    if(this.roomCleared)return;this.roomCleared=true;this.sdk?.gameplayStop();this.invulnerableUntil=this.time.now+5000;const recovery=Math.max(.03,.22-this.stage*.02);this.hp=Math.min(this.maxHp,this.hp+this.maxHp*recovery);this.projectiles.forEach(projectile=>projectile.destroy());this.projectiles=[];audioService.tone("power");this.door=this.physics.add.sprite(574,188,"fantasy:impact",3).setScale(2.2,3.4).setTint(this.stage>5?0xe04437:0x82e7ff).setDepth(12);this.door.body?.setSize(18,24);this.doorLabel=label(this,574,119,"GATE OPEN\nENTER",8,"#f5d77e",.5).setAlign("center").setDepth(70);this.tweens.add({targets:[this.door,this.doorLabel],alpha:.55,duration:500,yoyo:true,repeat:-1});
  }
  private enterDoor():void{
    if(!this.roomCleared)return;this.roomCleared=false;this.sdk?.gameplayStop();this.hero.setVelocity(0);this.cameras.main.fadeOut(260,8,8,12);this.time.delayedCall(300,()=>{this.cameras.main.fadeIn(260,8,8,12);if(this.room===7)this.showUpgrades();else{this.room+=1;this.hero.setPosition(86,190);this.startRoom()}});
  }
  private showUpgrades():void{
    this.overlay=true;document.body.dataset.scene="upgrade";const options=offerUpgrades(this.seed,this.stage);const root=this.add.layer().setDepth(200);root.add(this.add.rectangle(0,0,640,360,0x060810,.96).setOrigin(0));root.add(label(this,320,24,`STAGE ${this.stage} PURIFIED`,19,"#f2cf70",.5));root.add(label(this,320,52,`CHOOSE ONE BLESSING · POTENCY x${this.upgradePotency().toFixed(2)}`,8,"#aebdc8",.5));
    let chosen=false;
    const keyHandler=(event:KeyboardEvent)=>{const value=event.code.startsWith("Digit")?event.code.slice(5):event.key,index=Number(value)-1;if(index>=0&&index<options.length)select(index)};
    const pointerHandler=(event:PointerEvent)=>{const bounds=this.game.canvas.getBoundingClientRect(),x=(event.clientX-bounds.left)*640/bounds.width,y=(event.clientY-bounds.top)*360/bounds.height;if(y<92||y>268)return;const index=[115,320,525].findIndex(center=>Math.abs(x-center)<=82);if(index>=0)select(index)};
    const select=(index:number)=>{if(chosen)return;chosen=true;window.removeEventListener("keydown",keyHandler);this.game.canvas.removeEventListener("pointerup",pointerHandler);this.takeUpgrade(options[index].id,root)};
    window.addEventListener("keydown",keyHandler);this.game.canvas.addEventListener("pointerup",pointerHandler);
    options.forEach((up,index)=>{
      const x=115+index*205;
      const card=panel(this,x-82,92,164,176,0x111724).setInteractive({useHandCursor:true}).on("pointerdown",()=>select(index));root.add(card);
      root.add(label(this,x,111,up.name.toUpperCase(),10,`#${up.color.toString(16).padStart(6,"0")}`,.5).setWordWrapWidth(145).setAlign("center"));
      root.add(label(this,x,158,up.description,9,"#e5edf1",.5).setWordWrapWidth(136).setAlign("center"));
      root.add(label(this,x,205,`${index+1}`,19,"#70dcff",.5));
      root.add(button(this,x,244,126,"TAKE",()=>select(index)));
    });
  }
  private takeUpgrade(id:UpgradeId,root:Phaser.GameObjects.Layer):void{
    this.upgrades.push(id);if(id==="health"){this.maxHp=this.maxHealth();this.hp=Math.min(this.maxHp,this.hp+10)}root.destroy();if(this.stage===10){fantasySave.clearCheckpoint();this.showVictory();return}this.stage+=1;this.room=1;document.body.dataset.scene="run";document.body.dataset.stage=String(this.stage);fantasySave.saveCheckpoint({version:1,seed:this.seed,stage:this.stage,upgrades:[...this.upgrades],savedAt:Date.now()});this.rooms=generateStage(this.seed,this.stage);this.maxHp=this.maxHealth();this.hp=Math.min(this.maxHp,this.hp+Math.round(this.maxHp*.25));this.shield=this.maxShield=this.maxShieldValue();this.drawSanctuary();this.hero.setPosition(104,190).setTexture(`fantasy:${HERO_ID}`,0).setScale(.68);this.hero.body?.setSize(50,70).setOffset(47,35);this.startRoom();
  }
  private showVictory():void{document.body.dataset.scene="victory";const root=this.add.container(0,0).setDepth(220);root.add(this.add.rectangle(0,0,640,360,0x05060a,.94).setOrigin(0));root.add(label(this,320,50,"THE TENTH GATE IS SILENT",25,"#f2cf70",.5));root.add(label(this,320,105,"THE HOLLOW SAINT AND ITS TRUE FORM HAVE FALLEN.\nNO CHECKPOINT REMAINS. THE OATH IS COMPLETE.",9,"#dce7eb",.5).setAlign("center"));root.add(this.add.sprite(320,205,`fantasy:${HERO_ID}`,0).setScale(.95).play(`${HERO_ID}:idle`));root.add(button(this,320,307,170,"MAIN MENU",()=>this.scene.start("fantasy-title")));this.sdk?.happyTime()}
  private die():void{
    if(this.overlay)return;this.overlay=true;fantasySave.clearCheckpoint();this.sdk?.gameplayStop();this.hero.play(`${this.isDemon()||this.abilityTransforming?DEMON_ID:HERO_ID}:death`,true);this.cameras.main.shake(280,.008);audioService.tone("hurt");
    this.time.delayedCall(850,()=>{
      document.body.dataset.scene="death";
      const root=this.add.container(0,0).setDepth(230);
      root.add(this.add.rectangle(0,0,640,360,0x05060a,.94).setOrigin(0));
      root.add(label(this,320,62,"OATH BROKEN",28,"#d94a50",.5));
      root.add(label(this,320,116,`FELL AT STAGE ${this.stage} · CHAMBER ${this.room}\nDEATH HAS ERASED THE OATH. THE DESCENT BEGINS ANEW.`,9,"#d8e2e7",.5).setAlign("center"));
      root.add(button(this,320,224,190,"BEGIN FROM STAGE 1",()=>this.scene.restart({})));
      root.add(button(this,320,273,190,"MAIN MENU",()=>this.scene.start("fantasy-title")));
    });
  }
  private togglePause():void{
    if(this.overlay)return;if(this.paused){this.paused=false;this.physics.resume();this.children.getByName("fantasy-pause")?.destroy();this.sdk?.gameplayStart();return}
    this.paused=true;this.physics.pause();this.sdk?.gameplayStop();const root=this.add.container(0,0).setName("fantasy-pause").setDepth(240);
    root.add(this.add.rectangle(0,0,640,360,0x05060a,.92).setOrigin(0));root.add(label(this,320,70,"PAUSED",25,"#f1d078",.5));
    root.add(button(this,320,154,170,"RESUME",()=>this.togglePause()));
    root.add(button(this,320,205,170,"MAIN MENU",()=>this.scene.start("fantasy-title")));
    root.add(label(this,320,264,"ROOM PROGRESS IS NOT SAVED",8,"#d86567",.5));
  }
  private externalPause():void{if(!this.paused&&!this.overlay)this.togglePause()}
  private createTouchControls():void{
    if(!matchMedia("(pointer: coarse)").matches)return;
    const root=this.add.container(0,0).setDepth(110);const base=this.add.circle(72,285,38,0x0a111a,.7).setStrokeStyle(2,0x75dcff).setInteractive();const nub=this.add.circle(72,285,15,0x5eacc5,.75);root.add([base,nub]);let pointer=-1;
    base.on("pointerdown",(p:Phaser.Input.Pointer)=>{pointer=p.id});base.on("pointermove",(p:Phaser.Input.Pointer)=>{if(p.id!==pointer)return;this.touchMove.set(p.x-72,p.y-285);if(this.touchMove.length()>30)this.touchMove.setLength(30);nub.setPosition(72+this.touchMove.x,285+this.touchMove.y);if(this.touchMove.length()>6)this.touchMove.normalize();else this.touchMove.set(0)});const release=()=>{pointer=-1;this.touchMove.set(0);nub.setPosition(72,285)};base.on("pointerup",release);base.on("pointerout",release);
    const action=(x:number,y:number,text:string,down:()=>void,up?:()=>void)=>{const c=this.add.circle(x,y,20,0x111b28,.78).setStrokeStyle(2,0xe1c46f).setInteractive();root.add(c);root.add(label(this,x,y-4,text,7,"#f1f5f6",.5));c.on("pointerdown",down);if(up){c.on("pointerup",up);c.on("pointerout",up)}};
    action(566,286,"ATK",()=>{this.aim.set(1,0);this.swordAttack()});action(516,305,"BLOCK",()=>this.shieldHeld=true,()=>this.shieldHeld=false);action(604,242,"BAT",()=>this.dodge());action(552,239,"E",()=>this.ability());action(503,252,"Q",()=>this.useUltimate());
  }
  private updateHud(time:number):void{
    this.hpFill?.setSize(128*Math.max(0,this.hp/this.maxHp),6);this.shieldFill?.setSize(100*Math.max(0,this.shield/this.maxShield),5);this.ultFill?.setSize(142*Math.min(1,this.isDemon()?(this.ultimateUntil-time)/(ULTIMATE_DURATION_SECONDS*1000):this.ultimate/ULTIMATE_CHARGE_SECONDS),4);
    const shieldState=time<this.shieldBrokenUntil?`SHIELD ${((this.shieldBrokenUntil-time)/1000).toFixed(1)}s`:`SHIELD ${Math.ceil(this.shield)}`;const e=time<this.abilityReadyAt?`${Math.ceil((this.abilityReadyAt-time)/1000)}s`:"READY",d=time<this.dodgeReadyAt?`${((this.dodgeReadyAt-time)/1000).toFixed(1)}s`:"READY",q=this.isDemon()?`${Math.ceil((this.ultimateUntil-time)/1000)}s`:this.ultimate>=ULTIMATE_CHARGE_SECONDS?"READY":`${Math.floor(this.ultimate)}/${ULTIMATE_CHARGE_SECONDS}`;this.cooldownLabel?.setText(`${shieldState}\nE ${e} · SHIFT ${d} · Q ${q}`);
  }
  private count(id:UpgradeId):number{return this.upgrades.filter(x=>x===id).length}
  private upgradePotency():number{return 1+Math.min(.27,(this.stage-1)*.03)}
  private maxHealth():number{return 120+this.count("health")*10*this.upgradePotency()}
  private maxShieldValue():number{return 100*(1+this.count("shield")*.09*this.upgradePotency())}
  private isDemon():boolean{return this.ultimateUntil>this.time.now}
}
