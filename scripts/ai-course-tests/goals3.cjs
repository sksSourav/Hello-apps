const {chromium}=require('playwright');const errs=[];
const sq=(B,i)=>B.locator('g.tap').nth(i).click({force:true});
const say=B=>B.locator('.say').textContent();
const S={
2:async(B,c,k,p)=>{await c('Gate to 1');await p.waitForTimeout(900);await B.screenshot({path:'/tmp/shots/s2.png'});let a=await say(B);await c('Mirror-image type');a+=await say(B);await c('Gate to 0');a+=await say(B);return a},
4:async(B,c,k,p)=>{await c('Read row by row');await p.waitForTimeout(3400);let a=(await B.locator('svg text').allTextContents()).join();await c('Read column by column');await p.waitForTimeout(3400);await B.screenshot({path:'/tmp/shots/s4.png'});return a+' // '+(await B.locator('svg text').allTextContents()).join()},
6:async(B,c,k)=>{let a='';for(const v of [5,4,3,2]){await k(0,v);a+=v+':'+(await B.locator('svg .sm').allTextContents()).join()+' '}await k(0,4);await B.screenshot({path:'/tmp/shots/s6.png'});await k(0,2);return a},
10:async(B,c,k,p)=>{await c('Flip once');let a=await say(B);await c('Flip up to 1,000');await p.waitForTimeout(2800);await B.screenshot({path:'/tmp/shots/s10.png'});return a},
12:async(B,c,k,p)=>{for(let i=0;i<4;i++){await c('Next step');await p.waitForTimeout(800)}await B.screenshot({path:'/tmp/shots/s12.png'});return (await B.locator('svg text').allTextContents()).join()},
15:async(B,c,k)=>{let a='';for(let i=0;i<9;i++){await k(0,i);a+=await B.locator('svg .big').textContent()+'; ';if(i==4)await B.screenshot({path:'/tmp/shots/s15.png'})}return a},
18:async(B,c,k)=>{await k(0,150);let a=await say(B);await k(0,390);await B.screenshot({path:'/tmp/shots/s18.png'});return a},
19:async(B,c,k)=>{let a='';for(const v of [.1,.3,.5,.6,.7,.8,.9,1]){await k(0,v);a+=v+' '+await B.locator('svg text.a').textContent()+'; '}await B.screenshot({path:'/tmp/shots/s19.png'});return a},
20:async(B,c,k)=>{await sq(B,0);await sq(B,1);let a=await say(B);await B.screenshot({path:'/tmp/shots/s20.png'});for(let r=0;r<2;r++){await c('Hide a new prize');for(let i=0;i<3;i++)await c('Is it in the left half?');a+=await say(B)}return a},
21:async(B,c,k,p)=>{let a='';for(let i=0;i<8;i++){await c('Apply the matrix');await p.waitForTimeout(600);a+=await B.locator('svg .a').textContent()+' '}await B.screenshot({path:'/tmp/shots/s21.png'});await k(0,135);for(let i=0;i<3;i++){await c('Apply the matrix');await p.waitForTimeout(600)}return a},
23:async(B,c,k,p)=>{let a='';for(let i=0;i<6;i++){await c('Next step');await p.waitForTimeout(900);a+=i+1+':'+await B.evaluate(b=>[...b.querySelectorAll('svg .o')].filter(e=>e.parentNode.style.display!='none').map(e=>e.textContent).join()+' '+b.querySelector('svg .sm').textContent)+'; ';await B.screenshot({path:'/tmp/shots/s23-'+(i+1)+'.png'})}return a},
24:async(B,c,k,p)=>{for(let i=0;i<6;i++){await c('Next step');await p.waitForTimeout(800);if(i==3)await B.screenshot({path:'/tmp/shots/s24.png'})}return (await B.locator('svg text').allTextContents()).join()},
25:async(B,c,k)=>{let a='';for(const v of [10,30,50,60,80,90,100]){await k(0,v);a+=v+' '+(await B.locator('svg .e').allTextContents()).join()+'; '}await B.getByRole('button',{name:/1,000 times/}).click();await B.screenshot({path:'/tmp/shots/s25.png'});return a+await B.locator('svg .e.o').textContent()},
32:async(B,c)=>{let a='';for(const i of [0,1,0,2,0,1,0]){await sq(B,i);a+=(await B.locator('svg line.blue').isVisible())+' '}await B.screenshot({path:'/tmp/shots/s32.png'});a+=await say(B);await c('Four dots');await sq(B,0);a+=await say(B);await B.screenshot({path:'/tmp/shots/s32b.png'});await sq(B,2);return a},
37:async(B,c,k,p)=>{await c('Read the sentence');await p.waitForTimeout(3600);let a=await B.locator('svg .a').textContent();await B.screenshot({path:'/tmp/shots/s37.png'});a+=await say(B);await c('Memory belt: off');await c('Read the sentence');await p.waitForTimeout(2800);return a},
47:async(B,c)=>{await c('cat');let a=await say(B);await c('tax');a+=await say(B);await c('tax');await c('jazz');await B.screenshot({path:'/tmp/shots/s47.png'});return a+(await B.locator('svg .e').allTextContents()).join('|')}};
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
