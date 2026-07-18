import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { PNG } from "pngjs";

const FRAME=144,FRAMES=10;
type Bounds={x:number;y:number;w:number;h:number};
type Pose={angle:number;scale:number;x:number;y:number;flash?:number;alpha?:number};
const poses:Pose[]=[
  {angle:0,scale:1,x:0,y:1},{angle:-.025,scale:1,x:0,y:-1},{angle:.025,scale:1,x:0,y:2},
  {angle:-.12,scale:1.03,x:5,y:0},{angle:.02,scale:.98,x:0,y:1},{angle:-.2,scale:.94,x:8,y:2},
  {angle:0,scale:1.08,x:0,y:-2},{angle:.08,scale:1,x:-2,y:1,flash:.42},
  {angle:1.08,scale:.92,x:4,y:10,alpha:.82},{angle:1.5,scale:.86,x:5,y:15,alpha:.48},
];

function alphaAt(image:PNG,x:number,y:number):number{return x<0||y<0||x>=image.width||y>=image.height?0:image.data[(y*image.width+x)*4+3]}
function boundsFor(image:PNG,startX:number,endX:number):Bounds{
  let minX=endX,minY=image.height,maxX=startX,maxY=0;
  for(let y=0;y<image.height;y+=2)for(let x=startX;x<endX;x+=2)if(alphaAt(image,x,y)>18){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
  return{x:Math.max(startX,minX-4),y:Math.max(0,minY-4),w:Math.min(endX-1,maxX+4)-Math.max(startX,minX-4)+1,h:Math.min(image.height-1,maxY+4)-Math.max(0,minY-4)+1};
}
function sample(image:PNG,x:number,y:number,channel:number):number{
  const x0=Math.floor(x),y0=Math.floor(y),tx=x-x0,ty=y-y0;
  const value=(xx:number,yy:number)=>xx<0||yy<0||xx>=image.width||yy>=image.height?0:image.data[(yy*image.width+xx)*4+channel];
  return value(x0,y0)*(1-tx)*(1-ty)+value(x0+1,y0)*tx*(1-ty)+value(x0,y0+1)*(1-tx)*ty+value(x0+1,y0+1)*tx*ty;
}
function sheet(image:PNG,bounds:Bounds,target:string,maxW=132,maxH=136):void{
  const out=new PNG({width:FRAME*FRAMES,height:FRAME,colorType:6}),centerX=bounds.x+bounds.w/2,centerY=bounds.y+bounds.h/2,base=Math.min(maxW/bounds.w,maxH/bounds.h);
  poses.forEach((pose,frame)=>{const scale=base*pose.scale,c=Math.cos(pose.angle),s=Math.sin(pose.angle);
    for(let y=0;y<FRAME;y++)for(let x=0;x<FRAME;x++){const dx=x-FRAME/2-pose.x,dy=y-FRAME/2-pose.y,sx=centerX+(c*dx+s*dy)/scale,sy=centerY+(-s*dx+c*dy)/scale;if(sx<bounds.x||sy<bounds.y||sx>=bounds.x+bounds.w||sy>=bounds.y+bounds.h)continue;const di=(y*out.width+frame*FRAME+x)*4,a=sample(image,sx,sy,3)*(pose.alpha??1);if(a<1)continue;for(let channel=0;channel<3;channel++){const raw=sample(image,sx,sy,channel),flash=pose.flash??0;out.data[di+channel]=Math.round(raw*(1-flash)+255*flash)}out.data[di+3]=Math.round(a)}
  });mkdirSync(dirname(target),{recursive:true});writeFileSync(target,PNG.sync.write(out,{colorType:6}));
}

const hero=PNG.sync.read(readFileSync(resolve("assets/source/fantasy/aether-warden-painted.png"))),mobs=PNG.sync.read(readFileSync(resolve("assets/source/fantasy/celestial-mobs-painted.png"))),third=mobs.width/3;
sheet(hero,boundsFor(hero,0,hero.width),resolve("public/assets/fantasy/actors/aether-warden.png"),136,140);
const shieldHero=PNG.sync.read(readFileSync(resolve("assets/source/fantasy/aether-warden-shield-painted.png")));
sheet(shieldHero,boundsFor(shieldHero,0,shieldHero.width),resolve("public/assets/fantasy/actors/aether-warden-shield.png"),140,142);
sheet(mobs,boundsFor(mobs,0,Math.floor(third)),resolve("public/assets/fantasy/actors/halo-wisp.png"),124,118);
sheet(mobs,boundsFor(mobs,Math.floor(third),Math.floor(third*2)),resolve("public/assets/fantasy/actors/seraph-archer.png"),137,140);
sheet(mobs,boundsFor(mobs,Math.floor(third*2),mobs.width),resolve("public/assets/fantasy/actors/dominion-guard.png"),140,142);
function buildRow(source:string,ids:string[]):void{const image=PNG.sync.read(readFileSync(resolve(source))),cell=image.width/ids.length;ids.forEach((id,index)=>sheet(image,boundsFor(image,Math.floor(cell*index),index===ids.length-1?image.width:Math.floor(cell*(index+1))),resolve(`public/assets/fantasy/actors/${id}.png`),140,142))}
buildRow("assets/source/fantasy/demon-minibosses-painted.png",["abyssal-aegis","pyre-marshal","brass-herald","ashen-justicar"]);
buildRow("assets/source/fantasy/stage-bosses-painted.png",["solar-exarch","choir-seraph","throne-engine","ivory-regent"]);
buildRow("assets/source/fantasy/final-bosses-painted.png",["hollow-saint","null-apostate"]);
console.log("Built 15 painted animation sheets including the hero's raised-shield stance");
