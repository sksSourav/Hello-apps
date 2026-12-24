const {chromium}=require('playwright');const errs=[];
const R=[27,8,7,9,13,22,28,31,33,34,36,38,40,41,43,48];
const S={ // each returns after reaching the goal by the person's own controls
27:async(B,c)=>{await c('Label them for me');await c('Sort the new fruit');const a=await B.locator('.say').textContent();await B.locator('g.tap').nth(1).click({force:true});return a},
8:async(B,c,k)=>{const h=B.locator('.h');await h.focus();for(let i=0;i<10;i++)await h.press('ArrowLeft');for(let i=0;i<8;i++)await h.press('ArrowUp');const a=await B.locator('.say').textContent();for(let i=0;i<20;i++)await h.press('ArrowRight');for(let i=0;i<18;i++)await h.press('ArrowDown');return a},
7:async(B,c,k)=>{await k(0,5);await k(2,-4)},
9:async(B)=>{const h=B.locator('.h');await h.focus();for(let i=0;i<35;i++)await h.press('ArrowRight');const a=await B.locator('.say').textContent();for(let i=0;i<20;i++)await h.press('ArrowLeft');return a},
13:async(B,c,k,p)=>{let a='';for(let i=0;i<3;i++){await c('One gradient step');await p.waitForTimeout(750);a+=await B.locator('.say').textContent()+' '}return a},
22:async(B,c,k,p)=>{await c('Eight steps');await p.waitForTimeout(3200);const a=await B.locator('.say').textContent();await c('Back to the start');await k(0,1.1);await c('Eight steps');await p.waitForTimeout(3200);return a},
28:async(B,c,k,p)=>{const h=B.locator('.h');await h.nth(0).focus();for(let i=0;i<38;i++)await h.nth(0).press('ArrowDown');await h.nth(1).focus();for(let i=0;i<43;i++)await h.nth(1).press('ArrowUp');const a=await B.locator('svg .o.e').textContent();await c('Let it train');await p.waitForTimeout(2100);return a},
31:async(B,c,k)=>{await k(0,8);await c('Show the new points');let a='';for(let i=0;i<9;i++){await k(0,i);a+=await B.locator('svg .a').textContent()+' / '+await B.locator('svg .o').textContent()+'; '}for(let i=0;i<9;i++){await k(0,i);if(/lowest/.test(await B.locator('.say').textContent()))break}return a},
33:async(B,c,k)=>{await k(0,1);await k(1,1);const a=await B.locator('.say').textContent();await c('Exactly one on');for(const v of [.5,.8,1,.7])await k(0,v);const b=await B.locator('.say').textContent();await c('Add a second layer');await k(3,-.5);await k(4,-1.5);return a+b},
34:async(B,c)=>{let a='';for(let i=0;i<11;i++){await c('Next step')}return a},
36:async(B,c,k,p)=>{await c('Slide over everything');await p.waitForTimeout(2900);const a=await B.locator('svg text.m').allTextContents();await B.locator('g[role=application] rect').nth(24).click();return a.join(',')},
38:async(B,c,k,p)=>{await B.locator('g.tap').nth(6).click();await p.waitForTimeout(450);await c('Change “fast” to “bored”');await p.waitForTimeout(1000);return (await B.locator('svg .e.a').allTextContents()).join()},
40:async(B,c)=>{for(let i=0;i<3;i++){await B.locator('.stage .ctl button').first().click();if(i<2)await c('Next word')}await c('Let the model write one');return await B.locator('.sent').textContent()},
41:async(B,c)=>{await c('Next school');await c('Next school');await B.locator('.stage button').nth(1).click();await c('Next school');await c('Ask something hard')},
43:async(B,c,k,p)=>{await k(0,20);await c('Send 100 agents');await p.waitForTimeout(2300);const a=await B.locator('.say').textContent();await B.getByRole('button',{name:/Check each/}).click();await c('Send 100 agents');await p.waitForTimeout(2300);return a},
48:async(B,c,k)=>{await k(0,60);const a=await B.locator('.say').textContent();await k(0,45);return a}};
(async()=>{const b=await chromium.launch();const t0=Date.now();
async function one(n,ctx){const p=await ctx.newPage();p.on('pageerror',e=>errs.push(n+e.message));
 await p.goto('http://localhost:8123/index.html#chapter-'+n,{waitUntil:'domcontentloaded'});const B=p.locator('#play-'+n);await B.waitFor();
 const c=t=>B.getByRole('button',{name:t,exact:true}).click();
 const k=(i,v)=>B.locator('input[type=range]').nth(i).evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))},v);
 await B.locator('.opts button').nth(1).click();const r=await S[n](B,c,k,p);
 const goal=await B.locator('.nav button.go').count();const say=await B.locator('.say').textContent();
 await B.locator('.nav button').last().click();await B.screenshot({path:`/tmp/shots/why-${n}.png`});await c('Next: recall');
 const hid=await B.locator('.stage').isHidden();await B.locator('.opts button').first().click();
 const pl=await p.evaluate(()=>localStorage.getItem('ai-course-play-v1'));
 console.log(n,goal?'GOAL':'** NO GOAL',hid,JSON.stringify(pl),'|',r,'|',say);await p.close();}
const run=async rm=>{const ctx=await b.newContext({viewport:{width:360,height:740},reducedMotion:rm});await Promise.all([0,1,2,3].map(async w=>{for(let i=w;i<16;i+=4)await one(R[i],ctx)}));return ctx};
const c1=await run('no-preference');console.log('--- reduced');const log=console.log;console.log=(...a)=>/NO GOAL/.test(a.join())&&log(...a);await run('reduce');console.log=log;
// Today's five, questions, order game, folding
const p=await c1.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:8123/index.html',{waitUntil:'domcontentloaded'});
console.log(await p.locator('#todayFive').innerText());
await p.locator('#todayFive input').fill('something');await p.locator('#todayFive').getByRole('button',{name:'Check'}).click();await p.locator('#todayFive').screenshot({path:'/tmp/shots/five.png'});
for(let i=0;i<5;i++){if(i)await p.locator('#todayFive').getByRole('button',{name:'I don’t know yet'}).click();await p.locator('#todayFive').getByRole('button',{name:i%2?'Not yet':'Got it'}).click();await p.locator('#todayFive button.go').click()}
console.log(await p.locator('#todayFive').innerText(),await p.evaluate(()=>localStorage.getItem('ai-course-review-v1')));
await p.locator('#routeSort summary').click();const names=await p.evaluate(()=>[...document.querySelectorAll('.sort .tiles button')].length);
for(let s=0;s<16;s++){const before=await p.locator('.sort .tiles button:disabled').count();for(let i=0;i<16;i++){const q=p.locator('.sort .tiles button').nth(i);if(await q.isDisabled())continue;await q.click();if(await p.locator('.sort .tiles button:disabled').count()>before)break}}
console.log('sort',names,await p.locator('.sort p').textContent());await p.locator('#routeSort').screenshot({path:'/tmp/shots/sort.png'});
await p.evaluate(()=>scrollTo(0,0));await p.locator('#routeGo').click();await p.waitForTimeout(200);console.log('go',await p.evaluate(()=>[location.hash,document.querySelector('article:not([hidden]) .routebar').innerText,[...document.querySelectorAll('article:not([hidden]) details.fold')].map(d=>d.open),scrollY]));
await p.screenshot({path:'/tmp/shots/chap.png'});
const q=p.locator('article:not([hidden]) details.q').first();await q.locator('summary').click();console.log('open early?',await q.evaluate(d=>d.open));await p.locator('.try button').first().click();console.log('open after',await q.evaluate(d=>d.open));await q.screenshot({path:'/tmp/shots/q.png'});
const nojs=await b.newContext({javaScriptEnabled:false,viewport:{width:360,height:740}});const z=await nojs.newPage();await z.goto('http://localhost:8123/index.html');console.log('nojs route list',await z.locator('.routebox li').count());
console.log('errors',errs,(Date.now()-t0)/1000|0,'s');await b.close();})();
