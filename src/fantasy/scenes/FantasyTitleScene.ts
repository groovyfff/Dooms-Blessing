import Phaser from "phaser";
import { audioService } from "../../game/audio/AudioService";
import { button, label, panel } from "../../game/ui/PixelUi";
import { fantasySave } from "../FantasySave";

export class FantasyTitleScene extends Phaser.Scene {
  constructor(){super("fantasy-title")}
  create():void{
    document.body.dataset.scene="title";
    this.cameras.main.setBackgroundColor("#080a10");
    this.add.image(320,180,"fantasy:title").setDisplaySize(640,360).setAlpha(.72);
    this.add.rectangle(0,0,300,360,0x070a11,.86).setOrigin(0);
    this.add.rectangle(298,0,3,360,0x6bd9ff,.55).setOrigin(0);
    label(this,28,35,"FALLEN GATE",27,"#eef7ff");
    label(this,30,69,"HEAVEN'S RUIN",13,"#e4bd66");
    label(this,30,94,"SEVEN ROOMS. TEN DESCENTS.\nONE SOUL LEFT TO BREAK.",8,"#9db2c6");
    panel(this,25,141,245,142,0x0b111c);
    const checkpoint=fantasySave.loadCheckpoint();
    button(this,147,180,190,checkpoint?"CONTINUE DESCENT":"PLAY",()=>{
      audioService.unlock();
      this.scene.start("fantasy-run",checkpoint?{checkpoint}:{});
    });
    button(this,147,224,190,"SETTINGS",()=>this.scene.start("fantasy-settings"));
    label(this,31,260,checkpoint?`SANCTUARY SAVED · STAGE ${checkpoint.stage}`:"NO OATH HAS BEEN SAVED",7,checkpoint?"#76e1ff":"#81909d");
    label(this,28,329,"WASD · MOUSE · SHIFT · E · Q",7,"#c9d7df");
    label(this,612,342,"ORIGINAL FANTASY",7,"#e4bd66",1);
    audioService.setTheme("fallen-gate",0);audioService.startMusic(.72);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>audioService.stopMusic());
  }
}
