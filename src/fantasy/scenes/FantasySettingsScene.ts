import Phaser from "phaser";
import { audioService } from "../../game/audio/AudioService";
import { button, label, panel } from "../../game/ui/PixelUi";
import { fantasySave, type FantasySettings } from "../FantasySave";

export class FantasySettingsScene extends Phaser.Scene{
  private settings!:FantasySettings;
  constructor(){super("fantasy-settings")}
  create():void{
    document.body.dataset.scene="settings";this.settings=fantasySave.loadSettings();this.cameras.main.setBackgroundColor("#080b12");
    label(this,320,28,"SETTINGS",25,"#e4bd66",.5);panel(this,120,75,400,220,0x101722);
    const slider=(name:string,y:number,key:"master"|"music"|"effects")=>{
      label(this,154,y,name,9,"#e9f2f6");const value=label(this,455,y,`${Math.round(this.settings[key]*100)}%`,9,"#70dcff");
      button(this,350,y+9,32,"−",()=>{this.settings[key]=Math.max(0,this.settings[key]-.1);value.setText(`${Math.round(this.settings[key]*100)}%`);this.saveAudio()});
      button(this,397,y+9,32,"+",()=>{this.settings[key]=Math.min(1,this.settings[key]+.1);value.setText(`${Math.round(this.settings[key]*100)}%`);this.saveAudio()});
    };
    slider("MASTER VOLUME",96,"master");slider("MUSIC VOLUME",135,"music");slider("EFFECTS VOLUME",174,"effects");
    const flash=button(this,285,229,260,this.settings.reducedFlashes?"REDUCED FLASHES: ON":"REDUCED FLASHES: OFF",()=>{this.settings.reducedFlashes=!this.settings.reducedFlashes;fantasySave.saveSettings(this.settings);this.scene.restart()});
    const controls=button(this,285,265,260,this.settings.showControls?"CONTROL GUIDE: SHOWN":"CONTROL GUIDE: HIDDEN",()=>{this.settings.showControls=!this.settings.showControls;fantasySave.saveSettings(this.settings);this.scene.restart()});void flash;void controls;
    button(this,320,326,150,"BACK",()=>this.scene.start("fantasy-title"));
  }
  private saveAudio():void{fantasySave.saveSettings(this.settings);audioService.setVolumes(this.settings.master,this.settings.music,this.settings.effects);audioService.tone("ui")}
}
