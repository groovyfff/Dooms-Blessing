import Phaser from "phaser";
import "./style.css";
import { FantasyBootScene } from "./fantasy/scenes/FantasyBootScene";
import { FantasyTitleScene } from "./fantasy/scenes/FantasyTitleScene";
import { FantasySettingsScene } from "./fantasy/scenes/FantasySettingsScene";
import { FantasyRunScene } from "./fantasy/scenes/FantasyRunScene";

const game=new Phaser.Game({
  type:Phaser.AUTO,parent:"game-root",width:640,height:360,backgroundColor:"#080a10",
  render:{antialias:true,pixelArt:false,roundPixels:false},
  physics:{default:"arcade",arcade:{gravity:{x:0,y:0},debug:false}},
  scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH,width:640,height:360},
  input:{activePointers:4},
  scene:[FantasyBootScene,FantasyTitleScene,FantasySettingsScene,FantasyRunScene],
});

window.addEventListener("contextmenu",event=>event.preventDefault());
window.addEventListener("blur",()=>game.events.emit("external-pause"));
document.addEventListener("visibilitychange",()=>{if(document.hidden)game.events.emit("external-pause")});
const orientation=window.matchMedia("(orientation: portrait)");
const syncOrientation=()=>{const blocked=orientation.matches&&matchMedia("(pointer: coarse)").matches;document.body.classList.toggle("portrait-blocked",blocked);if(blocked){game.events.emit("external-pause");game.loop.sleep()}else game.loop.wake()};
orientation.addEventListener?.("change",syncOrientation);syncOrientation();

declare global {
  interface Window {
    __FALLEN_GATE_GAME__?:Phaser.Game;
    __FALLEN_GATE_TELEMETRY__?:Record<string,unknown>;
  }
}
window.__FALLEN_GATE_GAME__=game;game.canvas.dataset.testid="game-canvas";
