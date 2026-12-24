const {chromium}=require('playwright');
const R=process.argv[3]?process.argv[3].split(',').map(Number):[27,8,7,9,13,22,28,31,33,34,36,38,40,41,43,48];
(async()=>{const b=await chromium.launch();const errs=[];
const mode=process.argv[2]||'phone';
const ctx=await b.newContext({viewport:mode==='phone'?{width:360,height:740}:{width:1200,height:900},colorScheme:mode==='phone'?'light':'dark',hasTouch:mode==='phone'});
const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_|Failed to load/.test(m.text()))errs.push(m.text())});
await p.goto('http://localhost:8123/index.html',{waitUntil:'domcontentloaded'});await p.waitForTimeout(600);
await p.screenshot({path:`/tmp/shots/${mode}-start.png`});
for(const n of R){await p.evaluate(n=>{location.hash='chapter-'+n},n);await p.waitForSelector('#play-'+n);const B=p.locator('#play-'+n);
 await B.locator('.opts button').first().click();await p.waitForTimeout(150);
 await B.screenshot({path:`/tmp/shots/${mode}-${n}.png`});
 const o=await p.evaluate(n=>{const w=document.documentElement.scrollWidth-innerWidth;const bad=[];const b=document.getElementById('play-'+n);
  const T=[...b.querySelectorAll('svg text')].filter(e=>e.textContent.trim()&&e.getBoundingClientRect().width>0).map(e=>[e.textContent,e.getBoundingClientRect()]);
  const s=b.querySelector('.stage svg');if(s){const r=s.getBoundingClientRect();T.forEach(([t,q])=>{if(q.left<r.left-2||q.right>r.right+2||q.top<r.top-2||q.bottom>r.bottom+3)bad.push('out:'+t)});}
  for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const a=T[i][1],c=T[j][1];if(Math.min(a.right,c.right)-Math.max(a.left,c.left)>2&&Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top)>4)bad.push(T[i][0]+'|'+T[j][0]);}
  const small=[...b.querySelectorAll('button')].filter(e=>e.offsetHeight&&e.offsetHeight<44).length;return {w,bad:[...new Set(bad)],small};},n);
 console.log(n,JSON.stringify(o));}
console.log('errors',errs);await b.close();})();
