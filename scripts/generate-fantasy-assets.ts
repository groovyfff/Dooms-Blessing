import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { PNG } from "pngjs";
import { DEMON_ID, FINAL_PHASE_ONE, FINAL_PHASE_TWO, HERO_ID, MINIBOSSES, MOBS, STAGE_BOSSES } from "../src/fantasy/content";

const ROOT = resolve("public/assets/fantasy");
const FRAME = 96;
const FRAMES = 10;
type RGBA = [number, number, number, number];

function rgba(hex: string, alpha = 255): RGBA {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16), alpha];
}
function image(w: number, h: number): PNG { return new PNG({ width:w, height:h, colorType:6 }); }
function px(out: PNG, x:number, y:number, color:string, alpha=255): void {
  x=Math.floor(x); y=Math.floor(y); if(x<0||y<0||x>=out.width||y>=out.height)return;
  const i=(y*out.width+x)*4, c=rgba(color,alpha); out.data[i]=c[0];out.data[i+1]=c[1];out.data[i+2]=c[2];out.data[i+3]=c[3];
}
function rect(out:PNG,x:number,y:number,w:number,h:number,c:string,a=255):void { for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)px(out,xx,yy,c,a); }
function line(out:PNG,x0:number,y0:number,x1:number,y1:number,c:string,t=1):void{
  x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
  const dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1;let e=dx+dy;
  while(true){rect(out,x0-Math.floor(t/2),y0-Math.floor(t/2),t,t,c);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}
}
function circle(out:PNG,cx:number,cy:number,r:number,c:string,a=255):void{for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if(x*x+y*y<=r*r)px(out,cx+x,cy+y,c,a)}
function polyWing(out:PNG,cx:number,cy:number,side:number,c:string):void{
  for(let i=0;i<6;i++){line(out,cx,cy+i*2,cx+side*(18+i*3),cy-15+i*5,c,3);line(out,cx+side*7,cy+3+i*2,cx+side*(20+i*3),cy-11+i*5,"#fff4c4",1)}
}
function write(path:string,out:PNG):void{const target=join(ROOT,path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,PNG.sync.write(out,{colorType:6}));}

function heroFrame(out:PNG,ox:number,frame:number,demon:boolean):void{
  const bob=frame===1?-2:frame===2?1:0, dodge=frame===5, attack=frame===3, cast=frame===6;
  const cx=ox+48+(dodge?10:0), top=16+bob, outline="#090b13", steel=demon?"#401b23":"#243647", edge=demon?"#f13d32":"#74d9ff", dark=demon?"#190b11":"#101b29";
  if(demon){polyWing(out,cx-15,top+28,-1,"#6e2029");polyWing(out,cx+15,top+28,1,"#6e2029");line(out,cx-7,top+4,cx-20,top-7,"#1a080c",5);line(out,cx+7,top+4,cx+20,top-7,"#1a080c",5);}
  if(dodge){for(let i=0;i<8;i++)circle(out,ox+12+i*7,top+28+(i%3)*3,3,i%2?"#15101e":"#32213b",180);return;}
  // Asymmetric oath-cloak and layered pauldrons keep the hero readable at gameplay scale.
  line(out,cx-8,top+18,cx-22,top+59,demon?"#4f151e":"#162c44",12);
  line(out,cx-8,top+20,cx-24,top+60,demon?"#9b2730":"#326d91",3);
  rect(out,cx-11,top,22,18,outline);rect(out,cx-9,top+2,18,15,steel);rect(out,cx-7,top+8,14,3,edge);
  rect(out,cx-14,top+18,28,31,outline);rect(out,cx-11,top+20,22,27,steel);line(out,cx,top+21,cx,top+45,edge,2);
  circle(out,cx-13,top+22,7,outline);circle(out,cx+13,top+22,7,outline);circle(out,cx-13,top+22,4,demon?"#682029":"#395b76");circle(out,cx+13,top+22,4,demon?"#682029":"#395b76");
  line(out,cx-7,top+29,cx,top+24,edge,2);line(out,cx,top+24,cx+7,top+29,edge,2);line(out,cx-7,top+29,cx,top+39,edge,2);line(out,cx,top+39,cx+7,top+29,edge,2);
  const armY=top+24, reach=attack?27:18;
  line(out,cx-10,armY,cx-reach,top+(attack?16:38),outline,7);line(out,cx-10,armY,cx-reach,top+(attack?16:38),steel,4);
  line(out,cx+10,armY,cx+reach,top+(attack?13:38),outline,7);line(out,cx+10,armY,cx+reach,top+(attack?13:38),steel,4);
  if(attack){line(out,cx+reach,top+13,cx+39,top-10,edge,4);line(out,cx+39,top-10,cx+42,top-6,"#ffffff",2)}
  else {rect(out,cx+13,top+20,13,24,outline);rect(out,cx+15,top+22,9,20,demon?"#4b151b":"#1b526b");line(out,cx+18,top+24,cx+18,top+39,edge,2);line(out,cx-17,top+36,cx-25,top+64,"#c6d9e5",3);line(out,cx-25,top+64,cx-27,top+58,edge,2)}
  line(out,cx-7,top+47,cx-12+(frame===1?-4:0),top+68,outline,8);line(out,cx+7,top+47,cx+12+(frame===2?4:0),top+68,outline,8);
  line(out,cx-7,top+47,cx-12+(frame===1?-4:0),top+68,dark,5);line(out,cx+7,top+47,cx+12+(frame===2?4:0),top+68,dark,5);
  if(cast){for(let i=0;i<16;i++){const a=i*Math.PI/8;circle(out,cx+Math.cos(a)*34,top+33+Math.sin(a)*25,2,edge,210)}}
  if(frame===7)rect(out,cx-13,top+6,26,52,"#ffffff",110);
  if(frame===8){for(let i=0;i<12;i++)circle(out,cx-25+(i*13)%50,top+10+(i*17)%55,2,edge,180)}
  if(frame===9){line(out,cx-25,top+64,cx+24,top+64,outline,10);line(out,cx-22,top+61,cx+20,top+61,steel,6)}
}

function angelFrame(out:PNG,ox:number,frame:number,id:string,rank:string):void{
  const cx=ox+48, bob=frame===1?-2:frame===2?2:0, top=17+bob;
  const dark=id.includes("ashen")||id.includes("null")||id.includes("hollow"), gold=dark?"#7d3341":"#e7c66e", cloth=dark?"#251724":"#e7e3d4", glow=dark?"#ff3d51":"#fff4a9";
  const winged=!id.includes("wisp")&&!id.includes("throne");
  if(winged){polyWing(out,cx-10,top+25,-1,dark?"#4e2830":"#d8e7e5");polyWing(out,cx+10,top+25,1,dark?"#4e2830":"#d8e7e5");}
  if(id.includes("wisp")){circle(out,cx,top+25,14,"#dffcff",210);circle(out,cx,top+25,8,"#7de8ff");line(out,cx-15,top+3,cx+15,top+3,"#ffe890",3);return;}
  if(id.includes("throne")){for(let r=14;r<34;r+=9){for(let i=0;i<16;i++){const a=i*Math.PI/8;circle(out,cx+Math.cos(a+frame*.08)*r,top+32+Math.sin(a+frame*.08)*r,2,glow)}}circle(out,cx,top+32,10,"#ffffff");return;}
  if(id.includes("null")){for(let i=0;i<6;i++){const a=-1.2+i*.48;line(out,cx,top+30,cx+Math.cos(a)*37,top+30+Math.sin(a)*37,"#8b2636",5)}}
  circle(out,cx,top+8,8,"#f1d1b0");line(out,cx-10,top-3,cx+10,top-3,glow,2);
  rect(out,cx-13,top+16,26,35,"#0b0c12");rect(out,cx-10,top+18,20,31,cloth);line(out,cx,top+20,cx,top+45,gold,3);
  line(out,cx-8,top+49,cx-12,top+67,"#13131a",6);line(out,cx+8,top+49,cx+12,top+67,"#13131a",6);
  const ranged=id.includes("archer")||id.includes("herald")||id.includes("seraph")||id.includes("regent")||id.includes("saint");
  if(ranged){line(out,cx+11,top+23,cx+27,top+11,gold,3);line(out,cx+27,top+11,cx+32,top+38,gold,2);line(out,cx+32,top+38,cx+27,top+11,"#ffffff",1)}
  else {line(out,cx+10,top+24,cx+27,top+9,gold,5);rect(out,cx+24,top+4,7,14,glow)}
  if(frame===3||frame===6){for(let i=0;i<12;i++){const a=i*Math.PI/6;circle(out,cx+Math.cos(a)*34,top+30+Math.sin(a)*26,2,glow)}}
  if(frame===5){for(let i=0;i<7;i++)circle(out,cx-25+i*8,top+32+(i%2)*3,3,dark?"#7e1e2c":"#fff0ae",170)}
  if(frame===7)rect(out,cx-15,top+5,30,57,"#ffffff",120);
  if(frame===9){line(out,cx-24,top+64,cx+24,top+64,"#11131a",9);line(out,cx-20,top+61,cx+20,top+61,cloth,5)}
  if(rank==="boss"||rank==="final"){line(out,cx-18,top+70,cx+18,top+70,glow,2)}
}

const defs=[...MOBS,...MINIBOSSES,...STAGE_BOSSES,FINAL_PHASE_ONE,FINAL_PHASE_TWO];
function main():void{
  for(const [id,demon] of [[HERO_ID,false],[DEMON_ID,true]] as const){const out=image(FRAME*FRAMES,FRAME);for(let f=0;f<FRAMES;f++)heroFrame(out,f*FRAME,f,demon);write(`actors/${id}.png`,out)}
  for(const def of defs){const out=image(FRAME*FRAMES,FRAME);for(let f=0;f<FRAMES;f++)angelFrame(out,f*FRAME,f,def.id,def.rank);write(`actors/${def.id}.png`,out)}
  const fx=image(32*6,32);for(let f=0;f<6;f++){for(let i=0;i<14;i++){const a=i*Math.PI/7;circle(fx,f*32+16+Math.cos(a)*(3+f*2),16+Math.sin(a)*(3+f*2),2,f%2?"#ffcf70":"#8defff",220-f*25)}}write("effects/divine-impact.png",fx);
  console.log(JSON.stringify({actors:defs.length+2,frames:FRAMES,effects:1}));
}
main();
