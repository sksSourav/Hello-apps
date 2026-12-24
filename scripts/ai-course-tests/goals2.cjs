const {chromium}=require('playwright');const errs=[];
const sq=(B,i)=>B.locator('g.tap').nth(i).click({force:true});
const say=B=>B.locator('.say').textContent();
const S={
1:async(B,c)=>{for(const i of [0,1,3])await sq(B,i);const a=await say(B);for(let i=0;i<4;i++)await c('Add one');return a+' | '+await B.locator('svg').first().textContent()},
3:async(B,c)=>{await sq(B,0);await sq(B,1);let a=await say(B);await c('OR');await sq(B,1);a+=await say(B);await c('NOT');a+=await say(B);await sq(B,0);a+=' / '+await say(B);await c('Add 6 + 7');for(let i=0;i<4;i++)await c('Next column');return a},
5:async(B,c,k,p)=>{await c('Race');await p.waitForTimeout(2800);let a=await say(B)+(await B.locator('svg text').allTextContents());for(const v of [2,3,20]){await k(0,v);await c('Race');await p.waitForTimeout(2800);a+=' /'+v+' '+await say(B)}await B.getByRole('button',{name:'Team up: off'}).click();await c('Race');await p.waitForTimeout(2800);return a},
11:async(B,c,k,p)=>{const h=B.locator('.h');await h.first().focus();await h.first().press('ArrowRight');await h.first().press('ArrowRight');let a=await say(B);await c('Turn');await p.waitForTimeout(900);a+=' /turn '+await say(B);await c('Start square');await p.waitForTimeout(900);await h.nth(1).focus();for(let i=0;i<2;i++)await h.nth(1).press('ArrowRight');for(let i=0;i<2;i++)await h.nth(1).press('ArrowDown');return a},
14:async(B,c,k,p)=>{await c('Nudge by 0.001');await p.waitForTimeout(700);let a=await say(B)+(await B.locator('svg text').allTextContents());await k(0,3);await c('Nudge by 0.1');await p.waitForTimeout(1100);return a},
16:async(B,c,k)=>{await B.locator('.stage button').first().click();let a=await say(B);await k(0,9);a+=await say(B);await k(0,10);return a},
17:async(B,c,k,p)=>{let a='';for(const n of [1,2,5]){await k(0,n);await c('Throw 300 times');await p.waitForTimeout(2100);a+=await say(B)+await B.locator('svg .e.sm').textContent()+' '}return a},
29:async(B,c,k)=>{let a=(await B.locator('svg text.a, svg text.o').allTextContents()).join();for(const v of [30,10,65,70]){await k(0,v);a+=' /'+v+await say(B)}return a},
30:async(B,c,k,p)=>{let a='';for(let r=0;r<4;r++){for(let i=0;i<40;i++){const b=B.getByRole('button',{name:'Next step'});if(await b.isDisabled()){if(/Finished/.test(await say(B)))break;await p.waitForTimeout(120);continue}await b.click()}a+=await say(B);await B.screenshot({path:`/tmp/shots/km${r}.png`});if(r<3)await c('New random start')}return a},
35:async(B,c,k,p)=>{let a=await B.locator('svg .big').textContent();for(const v of [.9,1.1,1,1.01]){await k(0,v);a+=' /'+v+await B.locator('svg .big').textContent()}await B.getByRole('button',{name:'Shortcut: off'}).click();await p.waitForTimeout(1100);return a+await B.locator('svg .big').textContent()},
39:async(B,c,k,p)=>{for(let r=0;r<2;r++){for(let i=0;i<6;i++){await c('Next part');await p.waitForTimeout(150);if(r&&(i==2||i==4||i==5)){await p.waitForTimeout(900);await B.screenshot({path:`/tmp/shots/tr${i}.png`})}}if(!r)await B.getByRole('button',{name:/Go round/}).click()}return ''},
42:async(B,c,k,p)=>{let a='';for(const v of [1,.5,2]){await k(0,v);a+=v+':'+(await B.locator('svg text.a').allTextContents()).join()+' ';await c('Write 20 words');await p.waitForTimeout(1300);a+=await say(B)}await B.screenshot({path:'/tmp/shots/temp.png'});return a},
44:async(B,c,k,p)=>{await k(0,100);await c('Word: cat');for(let i=0;i<9;i++){await c('Clean one step');await p.waitForTimeout(300)}await B.screenshot({path:'/tmp/shots/dif.png'});await c('Clean all the way');await p.waitForTimeout(2600);await B.screenshot({path:'/tmp/shots/cat.png'});const a=await say(B);await c('Word: house');await c('Clean all the way');await p.waitForTimeout(2600);await B.screenshot({path:'/tmp/shots/house.png'});return a},
45:async(B,c,k,p)=>{await c('Send the robot');await p.waitForTimeout(4900);let a=await say(B);const learn=async()=>{for(let i=0;i<9;i++){await c('One round');if(/Nothing/.test(await say(B)))break}a+=' / '+await say(B)};await learn();a+=(await B.locator('svg text.big').allTextContents()).join();await c('Send the robot');await p.waitForTimeout(2100);a+=await say(B);await sq(B,2);await sq(B,6);await learn();await c('Send the robot');a+=' /sealed '+await say(B);await sq(B,6);await sq(B,4);await learn();await c('Send the robot');await p.waitForTimeout(3200);await B.screenshot({path:'/tmp/shots/wall.png'});return a}};
(async()=>{const b=await chromium.launch(),rm=process.argv[2],R=process.argv[3]?process.argv[3].split(','):Object.keys(S).map(Number),ctx=await b.newContext({viewport:{width:360,height:740},reducedMotion:rm});
async function one(n){const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(n+e.message));try{
 await p.goto('http://localhost:8123/index.html#chapter-'+n,{waitUntil:'domcontentloaded'});const B=p.locator('#play-'+n);await B.waitFor();
 const c=t=>B.getByRole('button',{name:t,exact:true}).click();
 const k=(i,v)=>B.locator('input[type=range]').nth(i).evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))},v);
 const bar=await p.locator('article:not([hidden]) .routebar').innerText();
 await B.locator('.opts button').nth(1).click();const r=await S[n](B,c,k,p);
 const goal=await B.locator('.nav button.go').count();const sy=await say(B);
 await B.locator('.nav button').last().click();await c('Next: recall');const hid=await B.locator('.stage').isHidden();await B.locator('.opts button').first().click();
 const end=await B.innerText();
 console.log(n,goal?'GOAL':'** NO GOAL',hid,/Next on the route/i.test(end)?'** NEXTROUTE':'',rm==='reduce'?'':JSON.stringify(bar)+' | '+r+' | '+sy);}catch(e){console.log(n,'** FAIL',e.message.split('\n').slice(0,3).join(' '))}await p.close();}
await Promise.all([0,1,2].map(async w=>{for(let i=w;i<R.length;i+=3)await one(R[i])}));
console.log(rm,'errors',errs);await b.close()})();
