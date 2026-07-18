import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ retries: 1 });

type Telemetry={stage:number;room:number;hp:number;shield:number;ultimate:number;abilityTransforming?:boolean;shielding?:boolean;lastDamage?:{amount:number;critical:boolean};roomCleared:boolean;hero:{x:number;y:number};door?:{x:number;y:number}|null;foes:Array<{id:string;x:number;y:number;hp:number}>;projectiles:Array<{x:number;y:number}>};

async function logicalClick(page:Page,x:number,y:number,button:"left"|"right"="left"){
  const box=await page.locator("canvas").boundingBox();if(!box)throw new Error("canvas missing");await page.mouse.click(box.x+x/640*box.width,box.y+y/360*box.height,{button});
}
async function telemetry(page:Page){return await page.evaluate(()=>window.__FALLEN_GATE_TELEMETRY__) as Telemetry|undefined}

async function fightAndEnterGate(page:Page,room:number):Promise<void>{
  const canvas=page.locator("canvas");await canvas.focus();const box=await canvas.boundingBox();if(!box)throw new Error("canvas missing");
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down({button:"right"});const deadline=Date.now()+150_000;let step=0;
  while(Date.now()<deadline){
    const t=await telemetry(page);if(!t||t.room!==room){await page.waitForTimeout(150);continue}if(t.hp<=0)break;if(t.roomCleared)break;
    const foe=t.foes[0];
    if(!foe){await page.waitForTimeout(220);continue}
    const dx=foe.x-t.hero.x,dy=foe.y-t.hero.y,d=Math.hypot(dx,dy),keys:string[]=[];
    if(t.hp<65&&t.ultimate>80){if(t.ultimate>=100){await page.keyboard.press("q");await page.waitForTimeout(900);continue}if(Math.abs(dx)>Math.abs(dy))keys.push(dx>0?"a":"d");else keys.push(dy>0?"w":"s");for(const key of keys)await page.keyboard.down(key);if(step%12===0)await page.keyboard.press("Shift");await page.waitForTimeout(260);for(const key of keys)await page.keyboard.up(key);step+=1;continue}
    if(d>47){if(dx>8)keys.push("d");if(dx<-8)keys.push("a");if(dy>8)keys.push("s");if(dy<-8)keys.push("w");for(const key of keys)await page.keyboard.down(key);await page.waitForTimeout(180);for(const key of keys)await page.keyboard.up(key)}
    await logicalClick(page,foe.x,foe.y);step+=1;if(step===1||step%38===0)await page.keyboard.press("e");if(step%11===0)await page.keyboard.press("Shift");if(t.ultimate>=100)await page.keyboard.press("q");await page.waitForTimeout(330);
  }
  await page.mouse.up({button:"right"});expect((await telemetry(page))?.roomCleared,`chamber ${room} must clear through combat`).toBe(true);
  await expect.poll(async()=>Math.round((await telemetry(page))?.shield??0),{timeout:15_000}).toBeGreaterThan(90);
  const gateDeadline=Date.now()+12_000;
  while(Date.now()<gateDeadline&&(await telemetry(page))?.room===room){const t=await telemetry(page);if(!t?.door)break;const dx=t.door.x-t.hero.x,dy=t.door.y-t.hero.y,keys:string[]=[];if(dx>5)keys.push("d");if(dx<-5)keys.push("a");if(dy>5)keys.push("s");if(dy<-5)keys.push("w");for(const key of keys)await page.keyboard.down(key);await page.waitForTimeout(130);for(const key of keys)await page.keyboard.up(key)}
}

test("visible fantasy flow clears chamber and enters gate",async({page},testInfo)=>{
  test.setTimeout(120_000);
  const errors:string[]=[];page.on("pageerror",e=>errors.push(String(e)));page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
  await page.goto("/");await expect(page.locator("body")).toHaveAttribute("data-scene","title");
  await page.screenshot({path:testInfo.outputPath("01-title.png")});await logicalClick(page,147,180);
  await expect(page.locator("body")).toHaveAttribute("data-scene","run");await page.waitForFunction(()=>Boolean(window.__FALLEN_GATE_TELEMETRY__));
  await page.screenshot({path:testInfo.outputPath("02-room-one.png")});
  const canvas=page.locator("canvas");await canvas.focus();
  const canvasBox=await canvas.boundingBox();if(!canvasBox)throw new Error("canvas missing");
  await page.mouse.move(canvasBox.x+canvasBox.width/2,canvasBox.y+canvasBox.height/2);await page.mouse.down({button:"right"});
  const deadline=Date.now()+65_000;let step=0;
  while(Date.now()<deadline){const t=await telemetry(page);if(!t)continue;if(t.roomCleared)break;const foe=t.foes[0];if(!foe){await page.waitForTimeout(250);continue}const dx=foe.x-t.hero.x,dy=foe.y-t.hero.y,d=Math.hypot(dx,dy);
    if(d>47){const keys:string[]=[];if(dx>8)keys.push("d");if(dx<-8)keys.push("a");if(dy>8)keys.push("s");if(dy<-8)keys.push("w");for(const k of keys)await page.keyboard.down(k);await page.waitForTimeout(180);for(const k of keys)await page.keyboard.up(k)}
    await logicalClick(page,foe.x,foe.y);step+=1;if(step===1||step%38===0)await page.keyboard.press("e");if(step%11===0)await page.keyboard.press("Shift");await page.waitForTimeout(330);
  }
  await page.mouse.up({button:"right"});
  const cleared=await telemetry(page);expect(cleared?.roomCleared).toBe(true);await page.screenshot({path:testInfo.outputPath("03-open-gate.png")});
  while((await telemetry(page))?.room===1){
    const t=await telemetry(page);if(!t?.door)break;const dx=t.door.x-t.hero.x,dy=t.door.y-t.hero.y;const keys:string[]=[];
    if(dx>5)keys.push("d");if(dx<-5)keys.push("a");if(dy>5)keys.push("s");if(dy<-5)keys.push("w");
    for(const k of keys)await page.keyboard.down(k);await page.waitForTimeout(150);for(const k of keys)await page.keyboard.up(k);
  }
  await expect.poll(async()=>(await telemetry(page))?.room).toBe(2);await page.screenshot({path:testInfo.outputPath("04-room-two.png")});expect(errors).toEqual([]);
});

test("menu only exposes play and settings",async({page})=>{
  await page.goto("/");await expect(page.locator("body")).toHaveAttribute("data-scene","title");
  const canvasText=await page.locator("canvas").count();expect(canvasText).toBe(1);
  const html=await page.content();expect(html).not.toContain("SuitSelectScene");expect(html).not.toContain("mission");
});

test("E visibly becomes the demon for its cleave and returns",async({page},testInfo)=>{
  test.skip(testInfo.project.name!=="chromium","visual demon-cleave assertion runs once on desktop Chromium");
  await page.goto("/");await expect(page.locator("body")).toHaveAttribute("data-scene","title");await logicalClick(page,147,180);await expect(page.locator("body")).toHaveAttribute("data-scene","run");await page.keyboard.press("e");await page.waitForTimeout(180);expect((await telemetry(page))?.abilityTransforming).toBe(true);await page.screenshot({path:testInfo.outputPath("e-demon-cleave.png")});await expect.poll(async()=>Boolean((await telemetry(page))?.abilityTransforming),{timeout:3000}).toBe(false);
});

test("raised shield pose and critical damage number are visible",async({page},testInfo)=>{
  test.skip(testInfo.project.name!=="chromium","combat feedback visual assertion runs once on desktop Chromium");test.setTimeout(60_000);
  await page.goto("/");await expect(page.locator("body")).toHaveAttribute("data-scene","title");await logicalClick(page,147,180);await expect(page.locator("body")).toHaveAttribute("data-scene","run");await page.evaluate(()=>{Math.random=()=>.01});
  const canvas=page.locator("canvas"),box=await canvas.boundingBox();if(!box)throw new Error("canvas missing");await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down({button:"right"});await expect.poll(async()=>Boolean((await telemetry(page))?.shielding)).toBe(true);await page.screenshot({path:testInfo.outputPath("raised-shield.png")});await page.mouse.up({button:"right"});await expect.poll(async()=>Boolean((await telemetry(page))?.shielding)).toBe(false);
  const deadline=Date.now()+20_000;while(Date.now()<deadline){const t=await telemetry(page),foe=t?.foes[0];if(!t||!foe){await page.waitForTimeout(100);continue}const dx=foe.x-t.hero.x,dy=foe.y-t.hero.y,d=Math.hypot(dx,dy);if(d>46){const keys:string[]=[];if(dx>8)keys.push("d");if(dx<-8)keys.push("a");if(dy>8)keys.push("s");if(dy<-8)keys.push("w");for(const key of keys)await page.keyboard.down(key);await page.waitForTimeout(160);for(const key of keys)await page.keyboard.up(key)}await logicalClick(page,foe.x,foe.y);await page.waitForTimeout(100);if((await telemetry(page))?.lastDamage)break}
  const hit=(await telemetry(page))?.lastDamage;expect(hit?.critical).toBe(true);expect(hit?.amount).toBeGreaterThan(20);await page.screenshot({path:testInfo.outputPath("critical-damage-number.png")});
});

test("death erases a saved stage and only allows a new descent",async({page},testInfo)=>{
  test.skip(testInfo.project.name!=="chromium","storage death rule is covered once on desktop Chromium");test.setTimeout(90_000);
  await page.addInitScript(()=>localStorage.setItem("fallen-gate-checkpoint-v1",JSON.stringify({version:1,seed:91273,stage:2,upgrades:["sword"],savedAt:Date.now()})));
  await page.goto("/");await expect(page.locator("body")).toHaveAttribute("data-scene","title");await logicalClick(page,147,180);await expect(page.locator("body")).toHaveAttribute("data-scene","run");
  await expect(page.locator("body")).toHaveAttribute("data-scene","death",{timeout:70_000});expect(await page.evaluate(()=>localStorage.getItem("fallen-gate-checkpoint-v1"))).toBeNull();await page.screenshot({path:testInfo.outputPath("death-erases-checkpoint.png")});
  await logicalClick(page,320,224);await expect(page.locator("body")).toHaveAttribute("data-scene","run");await expect.poll(async()=>(await telemetry(page))?.stage).toBe(1);
});

test("one complete stage saves only after its real boss and upgrade",async({page},testInfo)=>{
  test.skip(testInfo.project.name!=="chromium"||process.env.RUN_LONG_ACCEPTANCE!=="1","run explicitly with RUN_LONG_ACCEPTANCE=1 on desktop Chromium");test.setTimeout(600_000);
  const errors:string[]=[];page.on("pageerror",error=>errors.push(String(error)));page.on("console",message=>{if(message.type()==="error")errors.push(message.text())});
  await page.goto("/");await expect(page.locator("body")).toHaveAttribute("data-scene","title");await page.evaluate(()=>{Date.now=()=>1_700_000_002_000});await logicalClick(page,147,180);await expect(page.locator("body")).toHaveAttribute("data-scene","run");
  for(let room=1;room<=7;room++){await fightAndEnterGate(page,room);if(room<7)await expect.poll(async()=>(await telemetry(page))?.room,{timeout:15_000}).toBe(room+1)}
  await expect(page.locator("body")).toHaveAttribute("data-scene","upgrade",{timeout:15_000});await page.screenshot({path:testInfo.outputPath("05-stage-upgrade.png")});await logicalClick(page,115,180);
  await expect(page.locator("body")).toHaveAttribute("data-scene","run");await expect.poll(async()=>(await telemetry(page))?.stage).toBe(2);
  const checkpoint=await page.evaluate(()=>localStorage.getItem("fallen-gate-checkpoint-v1"));expect(checkpoint).toContain('"stage":2');expect(errors).toEqual([]);
});
