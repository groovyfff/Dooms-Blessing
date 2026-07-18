import type Phaser from "phaser";

export const FONT='"Trebuchet MS", "Segoe UI", sans-serif';
export const UI={ink:0x080d18,panel:0x121b2a,line:0x31556c,cyan:0x65e3e6,gold:0xe6bd55,white:0xeef7ee,red:0xd54555,muted:0x91a4ad};
export function label(scene:Phaser.Scene,x:number,y:number,text:string,size=10,color="#eef7ee",originX=0):Phaser.GameObjects.Text{return scene.add.text(x,y,text,{fontFamily:FONT,fontSize:`${size}px`,color,stroke:"#080d18",strokeThickness:2}).setOrigin(originX,0).setResolution(1);}
export function panel(scene:Phaser.Scene,x:number,y:number,w:number,h:number,fill=UI.panel):Phaser.GameObjects.Rectangle{return scene.add.rectangle(x,y,w,h,fill,0.96).setStrokeStyle(2,UI.line).setOrigin(0);}
export function button(scene:Phaser.Scene,x:number,y:number,w:number,text:string,onClick:()=>void,enabled=true):Phaser.GameObjects.Container{
  const bg=scene.add.rectangle(0,0,w,28,enabled?UI.panel:0x202631).setStrokeStyle(2,enabled?UI.cyan:UI.line);
  const caption=label(scene,0,0,text,10,enabled?"#eef7ee":"#63727a",0.5).setOrigin(0.5);
  const container=scene.add.container(x,y,[bg,caption]);if(enabled){bg.setInteractive({useHandCursor:true}).on("pointerover",()=>bg.setFillStyle(0x1b3440)).on("pointerout",()=>bg.setFillStyle(UI.panel)).on("pointerdown",onClick);}
  return container;
}
export function bar(scene:Phaser.Scene,x:number,y:number,w:number,value:number,max:number,color:number):Phaser.GameObjects.Container{
  const back=scene.add.rectangle(0,0,w,6,UI.ink).setOrigin(0).setStrokeStyle(1,UI.line);const fill=scene.add.rectangle(1,1,Math.max(0,(w-2)*(value/max)),4,color).setOrigin(0);return scene.add.container(x,y,[back,fill]);
}
