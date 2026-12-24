/* Teen route for "AI from the ground up": 30 animations, answer-first questions, Today's five.
   Plain script, no libraries. Shared parts first, then one entry per animation in PLAYS. */
(function(){
"use strict";
var NS="http://www.w3.org/2000/svg", W=360;
var ROUTE=[27,8,7,9,13,22,28,31,33,34,36,38,40,41,43,48];
var still=window.matchMedia("(prefers-reduced-motion:reduce)");

/* ---------- small helpers ---------- */
function load(k,d){ try{ return JSON.parse(localStorage.getItem(k))||d; }catch(e){ return d; } }
function store(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }
function h(tag,cls,text){ var e=document.createElement(tag); if(cls) e.className=cls; if(text!=null) e.textContent=text; return e; }
function s(parent,tag,at,text){ var e=document.createElementNS(NS,tag); for(var k in at) e.setAttribute(k,at[k]); if(text!=null) e.textContent=text; if(parent) parent.appendChild(e); return e; }
function set(e,at){ for(var k in at) e.setAttribute(k,at[k]); }
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
function f(v,d){ var t=(Math.abs(v)<1e-9?0:v).toFixed(d==null?2:d); if(d==null) t=t.replace(/\.?0+$/,""); return t.replace("-","−"); }
function button(text,on,cls){ var b=h("button",cls,text); b.type="button"; b.addEventListener("click",on); return b; }
/* whole percentages that always add up to 100 */
function shares(p){ var r=p.map(function(x){return Math.floor(x*100+1e-9);}), left=100-r.reduce(function(a,b){return a+b;},0);
  p.map(function(x,i){return [x*100-r[i],i];}).sort(function(a,b){return b[0]-a[0];}).slice(0,left).forEach(function(q){r[q[1]]++;}); return r; }

/* ---------- the frame every animation sits in: guess, do, see why, recall ---------- */
function Play(def,host){
  var me=this, box=h("section","play"); me.box=box; me.def=def; box.id="play-"+def.ch;
  box.setAttribute("aria-label","Try it: "+def.title);
  box.appendChild(h("h3","",def.title));
  var beats=h("ol","beats"); ["Guess","Do","See why","Recall"].forEach(function(t){ beats.appendChild(h("li","",t)); }); box.appendChild(beats);
  var top=h("div"), stage=h("div","stage"), say=h("p","say"), low=h("div"), nav=h("div","nav");
  top.tabIndex=-1; top.style.outline="none"; say.setAttribute("role","status");
  [top,stage,say,low,nav].forEach(function(e){box.appendChild(e);});
  host.parentNode.insertBefore(box,host);
  var beat=0, guess=null, raf=0, met=false, whyBtn;
  var api={
    stage:stage,
    say:function(t){ if(say.textContent!==t) say.textContent=t; },
    met:function(){ if(met) return; met=true; if(whyBtn){ whyBtn.classList.add("go"); whyBtn.textContent="Goal reached. See why"; } },
    svg:function(hh,label){ var e=s(null,"svg",{viewBox:"0 0 "+W+" "+hh,role:"group","aria-label":label}); stage.appendChild(e); return e; },
    row:function(){ var r=h("div","ctl"); for(var i=0;i<arguments.length;i++) r.appendChild(arguments[i]); stage.appendChild(r); return r; },
    slider:function(o){
      var l=h("label","sl"), i=h("input"), out=h("output"); l.appendChild(h("span","",o.label));
      i.type="range"; i.min=o.min; i.max=o.max; i.step=o.step; i.value=o.value; l.appendChild(i); l.appendChild(out); stage.appendChild(l);
      var fmt=o.fmt||function(v){return f(v);};
      function show(){ var t=fmt(+i.value); out.textContent=t; i.setAttribute("aria-valuetext",t); }
      i.addEventListener("input",function(){ api.stop(); show(); o.on(+i.value); }); show();
      return {get:function(){return +i.value;},set:function(v){ i.value=v; show(); },el:l,input:i};
    },
    /* a round handle to drag, or to move with the arrow keys */
    handle:function(svg,o){
      var g=s(svg,"g",{"class":"h",tabindex:0,role:"slider","aria-label":o.label}), on=false;
      s(g,"circle",{r:22,fill:"transparent"}); s(g,"circle",{r:10,"class":"ring"});
      function at(e){ var p=svg.createSVGPoint(); p.x=e.clientX; p.y=e.clientY; p=p.matrixTransform(svg.getScreenCTM().inverse()); o.drag(p.x,p.y); }
      g.addEventListener("pointerdown",function(e){ on=true; api.stop(); try{g.setPointerCapture(e.pointerId);}catch(x){} e.preventDefault(); g.focus({preventScroll:true}); });
      g.addEventListener("pointermove",function(e){ if(on) at(e); });
      ["pointerup","pointercancel"].forEach(function(n){ g.addEventListener(n,function(){ on=false; }); });
      g.addEventListener("keydown",function(e){ var d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]; if(!d) return; e.preventDefault(); api.stop(); o.key(d[0],d[1]); });
      return function(x,y,now,text){ set(g,{transform:"translate("+x+" "+y+")","aria-valuenow":now,"aria-valuetext":text}); };
    },
    /* a drawn thing that can be tapped */
    tap:function(g,label,on){ set(g,{"class":((g.getAttribute("class")||"")+" tap").trim(),tabindex:0,role:"button","aria-label":label}); g.addEventListener("click",on);
      g.addEventListener("keydown",function(e){ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); on(e); } }); },
    tween:function(ms,step,end){ api.stop(); if(still.matches||box.offsetParent===null){ step(1); if(end) end(); return; }
      var t0=null; (function tick(t){ if(t0===null) t0=t; var u=clamp((t-t0)/ms,0,1); step(u*u*(3-2*u)); if(u<1) raf=requestAnimationFrame(tick); else { raf=0; if(end) end(); } })(performance.now()); },
    stop:function(){ if(raf) cancelAnimationFrame(raf); raf=0; }
  };
  function build(){ api.stop(); stage.textContent=""; say.textContent=""; met=false; def.build(api); }
  function choices(o,then){
    var w=h("div","opts"); o.options.forEach(function(t,i){ w.appendChild(button(t,function(){ then(i,w); })); }); return w;
  }
  function go(n,focus){
    beat=n; api.stop(); top.textContent=""; low.textContent=""; nav.textContent=""; whyBtn=null;
    [].forEach.call(beats.children,function(l,i){ l.className=i===n?"on":i<n?"past":""; if(i===n) l.setAttribute("aria-current","step"); else l.removeAttribute("aria-current"); });
    stage.hidden=n===3; say.hidden=n!==1&&n!==2; stage.classList.toggle("idle",n===0); stage.inert=n===0;
    if(n===0){
      build(); say.hidden=true;
      top.appendChild(h("p","q",def.guess.q));
      top.appendChild(choices(def.guess,function(i){ guess=i; go(1,true); }));
      if(guess!=null) nav.appendChild(button("Next",function(){ go(1,true); }));
      else nav.appendChild(h("span","left","Pick one. A wrong guess helps you remember too."));
    }else if(n===1){
      var g=h("p","goal"); g.appendChild(h("b","","Your goal: ")); g.appendChild(document.createTextNode(def.goal)); top.appendChild(g);
      nav.appendChild(button("Back",function(){ go(0,true); })); nav.appendChild(button("Reset",function(){ build(); })); nav.appendChild(h("span","sp"));
      whyBtn=button(met?"Goal reached. See why":"See why",function(){ go(2,true); },met?"go":""); nav.appendChild(whyBtn);
    }else if(n===2){
      var y=h("div","why2"); y.appendChild(h("b","",def.why)); y.appendChild(document.createTextNode(def.more)); top.appendChild(y);
      if(guess!=null) top.appendChild(h("p",guess===def.guess.right?"done":"",guess===def.guess.right?"Your guess was right: "+def.guess.options[guess]+".":"You guessed “"+def.guess.options[guess]+"”. The answer is “"+def.guess.options[def.guess.right]+"”."));
      top.lastChild.style.marginTop="10px";
      low.appendChild(h("p","left","What this leaves out: "+def.leaves));
      nav.appendChild(button("Back",function(){ go(1,true); })); nav.appendChild(button("Reset",function(){ build(); go(1,true); })); nav.appendChild(h("span","sp")); nav.appendChild(button("Next: recall",function(){ go(3,true); },"go"));
    }else{
      top.appendChild(h("p","q",def.recall.q));
      top.appendChild(choices(def.recall,function(i,w){
        [].forEach.call(w.children,function(b,k){ b.disabled=true; if(k===def.recall.right) b.className="right"; else if(k===i) b.className="wrong"; });
        var ok=i===def.recall.right, r=h("p",ok?"done":""); r.textContent=(ok?"Right. ":"Not quite. ")+def.recall.say; low.appendChild(r); r.setAttribute("role","status");
        played[def.ch]=1; store("ai-course-play-v1",played); decorate();
        var ri=ROUTE.indexOf(def.ch), next=ri<0?0:ROUTE[ri+1];
        if(onRoute&&next){ var a=h("a","btn primary","Next on the route: Chapter "+next); a.href="#chapter-"+next; nav.appendChild(a); }
      }));
      nav.appendChild(button("Back",function(){ go(2,true); })); nav.appendChild(button("Start again",function(){ guess=null; go(0,true); })); nav.appendChild(h("span","sp"));
    }
    if(focus){ top.focus({preventScroll:true}); var y0=box.getBoundingClientRect().top, hd=document.querySelector("header.top"); if(y0<(hd?hd.offsetHeight:0)) box.scrollIntoView({block:"start"}); }
  }
  me.stop=api.stop; go(0);
}

/* ---------- shared drawings ---------- */
function fruit(g,type,x,y){
  if(type==="a"){ s(g,"circle",{cx:x,cy:y+1,r:10,style:"fill:#c8322b"}); s(g,"path",{d:"M"+x+" "+(y-9)+"q1 -5 4 -6",style:"stroke:#5b3a1e;stroke-width:2;fill:none"}); s(g,"path",{d:"M"+(x+2)+" "+(y-10)+"q6 -4 9 0q-5 3 -9 0",style:"fill:#3d8b3d"}); }
  else s(g,"path",{d:"M"+(x-12)+" "+(y-6)+"q4 15 23 9q3 -1 1 -4q-13 1 -20 -8q-3 -1 -4 3z",style:"fill:#f2c321;stroke:#8a6a00;stroke-width:1"});
}
function arrow(svg,cls){ var g=s(svg,"g",{}), l=s(g,"line",{"class":cls}), p=s(g,"path",{"class":cls==="blue"?"fblue":"foran"});
  return function(x1,y1,x2,y2){ var a=Math.atan2(y2-y1,x2-x1), n=Math.hypot(x2-x1,y2-y1); g.style.display=n<3?"none":""; var k=Math.min(10,n);
    set(l,{x1:x1,y1:y1,x2:x2-Math.cos(a)*k*.7,y2:y2-Math.sin(a)*k*.7});
    set(p,{d:"M"+x2+" "+y2+"L"+(x2-k*Math.cos(a-.45))+" "+(y2-k*Math.sin(a-.45))+"L"+(x2-k*Math.cos(a+.45))+" "+(y2-k*Math.sin(a+.45))+"z"}); }; }
function path(fn,a,b,n){ var d=""; for(var i=0;i<=n;i++){ var p=fn(a+(b-a)*i/n); d+=(i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1); } return d; }

/* ---------- the 16 animations ---------- */
var PLAYS={};

PLAYS[27]={title:"Teach a machine to sort fruit",at:"c27-1",
  guess:{q:"Can a machine sort apples from bananas if nobody gives it a rule?",options:["No, it needs a rule","Yes, from labelled examples","Only if it has a camera"],right:1},
  goal:"Tap the six fruits in the picture until each has the right label. Then sort the new fruit. After that, give one fruit a wrong label and watch.",
  why:"The rules come from the examples.",more:" Nobody told the machine what an apple is. It copies the label of the most similar example. So one wrong label gives wrong answers.",
  leaves:"real systems learn from thousands of examples and many more than two measurements. The fruit here is made up.",
  recall:{q:"A sorting machine keeps calling some bananas apples. Its method is fine. What do you check first?",options:["The labels on its examples","The speed of the computer","The colour of the screen"],right:0,say:"Bad examples give bad rules, however good the method is."},
  build:function(k){
    var ex=[[60,40,"a"],[140,62,"a"],[70,122,"a"],[222,108,"b"],[318,134,"b"],[306,48,"b"]], nw=[[96,30,"a"],[176,48,"a"],[112,118,"a"],[256,88,"b"],[282,120,"b"],[342,38,"b"]];
    var v=k.svg(216,"Fruits placed by length and by weight"), lab=[null,null,null,null,null,null], sorted=false, best=false;
    s(v,"path",{d:"M24 8V180H352","class":"axis"}); s(v,"text",{x:188,y:210,"class":"sm m"},"longer →"); s(v,"text",{x:12,y:96,"class":"sm m",transform:"rotate(-90 12 96)"},"heavier →");
    var links=s(v,"g",{}), later=s(v,"g",{}), rings=[], tags=[];
    ex.forEach(function(p,i){ var g=s(v,"g",{}); rings[i]=s(g,"circle",{cx:p[0],cy:p[1],r:18,"class":"plain"}); fruit(g,p[2],p[0],p[1]); tags[i]=s(g,"text",{x:p[0],y:p[1]+32,"class":"m"},"?");
      k.tap(g,"Example fruit "+(i+1)+", tap to label",function(){ lab[i]=lab[i]==="a"?"b":"a"; draw(); }); });
    var go=button("Sort the new fruit",function(){ sorted=true; draw(); },"go"); k.row(go,button("Label them for me",function(){ lab=ex.map(function(p){return p[2];}); draw(); }));
    function draw(){
      ex.forEach(function(p,i){ rings[i].setAttribute("class",lab[i]==="a"?"sblue":lab[i]?"soran":"plain"); tags[i].textContent=lab[i]==="a"?"apple":lab[i]?"banana":"?"; tags[i].setAttribute("class","m "+(lab[i]==="a"?"a":lab[i]?"o":"")); });
      var n=lab.filter(Boolean).length; go.disabled=n<6; links.textContent=""; later.textContent="";
      if(n<6){ k.say(n+" of 6 labelled. Tap a fruit to switch between apple and banana."); return; }
      if(!sorted){ k.say("All six have a label. Now sort the new fruit."); return; }
      var ok=0; nw.forEach(function(p){ var b=0,bd=1e9; ex.forEach(function(e,i){ var d=Math.hypot(e[0]-p[0],e[1]-p[1]); if(d<bd){bd=d;b=i;} });
        s(links,"line",{x1:p[0],y1:p[1],x2:ex[b][0],y2:ex[b][1],"class":"axis","stroke-dasharray":"3 3"}); s(later,"rect",{x:p[0]-15,y:p[1]-15,width:30,height:30,rx:6,"class":lab[b]==="a"?"sblue":"soran"}); fruit(later,p[2],p[0],p[1]);
        if(lab[b]===p[2]) ok++; else s(later,"text",{x:p[0]+13,y:p[1]-9,"class":"o big"},"✗"); });
      if(ok===6){ best=true; k.say("6 of 6 new fruits right (square boxes). Each copies its nearest example. Now tap one round fruit to give it a wrong label."); }
      else { k.say(ok+" of 6 new fruits right. ✗ marks a mistake. "+(best?"One bad label did that.":"Check your labels.")); if(best) k.met(); }
    }
    draw();
  }};

PLAYS[8]={title:"Which films are alike?",at:"c8-1",
  guess:{q:"Film A has action 9 and romance 1. Which film is most like it?",options:["Film B: action 8, romance 2","Film C: action 1, romance 9","Both are equally close"],right:0},
  goal:"Drag the round handle to make your own film. Make it as different from A as you can, then as similar as you can.",
  why:"Similar things point the same way.",more:" Each film is a list of two numbers, so it is an arrow. The smaller the angle between two arrows, the more alike the films are.",
  leaves:"real systems use hundreds of numbers for each film or word, and they learn the numbers instead of being told.",
  recall:{q:"Two arrows point in nearly the same direction, but one is much longer. How similar are they by angle?",options:["Not similar at all","Very similar","You cannot tell"],right:1,say:"This score looks only at direction, not at length."},
  build:function(k){
    var v=k.svg(250,"Films as arrows. Across is action, up is romance."), ox=36, oy=214, u=20, p=[5,6], lo=false, hi=false;
    for(var i=0;i<=10;i+=2){ s(v,"path",{d:"M"+(ox+i*u)+" "+oy+"V"+(oy-200)+"M"+ox+" "+(oy-i*u)+"H"+(ox+200),"class":"faint"}); s(v,"text",{x:ox+i*u,y:oy+16,"class":"sm m"},i); s(v,"text",{x:ox-8,y:oy-i*u+4,"class":"sm e"},i); }
    s(v,"text",{x:ox+100,y:oy+32,"class":"sm m"},"action →"); s(v,"text",{x:12,y:oy-100,"class":"sm m",transform:"rotate(-90 12 "+(oy-100)+")"},"romance →");
    var A=[9,1]; [["B",8,2],["C",1,9]].forEach(function(q){ s(v,"circle",{cx:ox+q[1]*u,cy:oy-q[2]*u,r:4,"class":"axis"}); s(v,"text",{x:ox+q[1]*u+7,y:oy-q[2]*u-5,"class":"sm"},"Film "+q[0]); });
    var wedge=s(v,"path",{"class":"soran"}); arrow(v,"blue")(ox,oy,ox+A[0]*u,oy-A[1]*u); s(v,"text",{x:ox+A[0]*u-6,y:oy-A[1]*u+18,"class":"a e"},"Film A");
    var mine=arrow(v,"oran"); s(v,"text",{x:250,y:30,"class":"sm"},"Similarity"); var sc=s(v,"text",{x:250,y:54,"class":"big"}); s(v,"rect",{x:250,y:64,width:96,height:12,rx:4,"class":"plain"}); var bar=s(v,"rect",{x:250,y:64,height:12,rx:4,"class":"fblue"}); var nm=s(v,"text",{x:250,y:104,"class":"o"},"Your film"), t1=s(v,"text",{x:250,y:122,"class":"sm"}), t2=s(v,"text",{x:250,y:138,"class":"sm"});
    var move=k.handle(v,{label:"Your film",drag:function(x,y){ put(Math.round((x-ox)/u*2)/2,Math.round((oy-y)/u*2)/2); },key:function(a,b){ put(p[0]+a*.5,p[1]+b*.5); }});
    function put(x,y){ x=clamp(x,0,10); y=clamp(y,0,10); if(x+y<1) return; p=[x,y]; draw(); }
    function draw(){
      var c=(A[0]*p[0]+A[1]*p[1])/(Math.hypot(A[0],A[1])*Math.hypot(p[0],p[1])), x=ox+p[0]*u, y=oy-p[1]*u, a1=Math.atan2(A[1],A[0]), a2=Math.atan2(p[1],p[0]), r=44;
      set(wedge,{d:"M"+ox+" "+oy+"L"+(ox+r*Math.cos(a1))+" "+(oy-r*Math.sin(a1))+"A"+r+" "+r+" 0 0 "+(a2>a1?0:1)+" "+(ox+r*Math.cos(a2))+" "+(oy-r*Math.sin(a2))+"z"});
      mine(ox,oy,x,y); move(x,y,p[0],"action "+p[0]+", romance "+p[1]); sc.textContent=c.toFixed(2); set(bar,{width:96*clamp(c,0,1)}); t1.textContent="action "+p[0]; t2.textContent="romance "+p[1];
      if(c<.25) lo=true; if(c>.98) hi=true; if(lo&&hi) k.met();
      k.say(c>.98?"Almost the same direction as film A. Very alike.":c<.25?"Nearly a right angle. Hardly anything in common.":"The orange wedge is the angle. "+(lo?"Now close the angle.":"Open it wider for a more different film."));
    }
    draw();
  }};

PLAYS[7]={title:"Turn scores into chances",at:"c7-7",
  guess:{q:"A model scores a photo: cat 2.0, dog 1.0, car 0.1. If only the cat score goes up, what happens to the chance of dog?",options:["It stays the same","It goes down","It goes up too"],right:1},
  goal:"Push “cat” above 90%. Then try to get “car” down to exactly zero.",
  why:"The chances share one pie of 100%.",more:" If one slice grows, the others must shrink. But no slice ever becomes exactly zero, so the model never fully rules anything out.",
  leaves:"a real language model does this with about 100,000 options at once, not three.",
  recall:{q:"A model raises its score for “Paris” and changes nothing else. What happens to the chances of all other words?",options:["They all go down","They stay the same","Some go up"],right:0,say:"The total is always 100%, so a bigger share for one means less for the rest."},
  build:function(k){
    var v=k.svg(150,"Three bars showing chances that add up to 100 percent"), names=["cat","dog","car"], z=[2,1,.1], bars=[], pct=[], high=false;
    names.forEach(function(n,i){ var y=14+i*42; s(v,"text",{x:4,y:y+20},n); s(v,"rect",{x:44,y:y,width:250,height:28,rx:5,"class":"plain"}); bars[i]=s(v,"rect",{x:44,y:y,height:28,rx:5,"class":"fblue"}); pct[i]=s(v,"text",{x:304,y:y+20,"class":"a"}); });
    s(v,"text",{x:44,y:146,"class":"sm"},"The three always add up to 100%");
    var sl=names.map(function(n,i){ return k.slider({label:n+" score",min:-6,max:6,step:.1,value:z[i],fmt:function(x){return f(x,1);},on:function(x){ z[i]=x; draw(); }}); });
    function draw(){
      var e=z.map(Math.exp), t=e[0]+e[1]+e[2], p=e.map(function(x){return x/t;}), r=shares(p);
      p.forEach(function(x,i){ set(bars[i],{width:Math.max(1,250*x)}); pct[i].textContent=x<.005?"<1%":x>.995?">99%":r[i]+"%"; });
      if(p[0]>=.9) high=true;
      if(p[2]<.01&&high) k.met();
      k.say(p[2]<.01?"Car is at "+(p[2]*100).toPrecision(2)+"%. Tiny, but never zero.":p[0]>=.9?"Cat is over 90%. See how dog and car gave up their share. Now shrink car.":"Cat "+r[0]+"%, dog "+r[1]+"%, car "+r[2]+"%. Move one score and watch the other two.");
    }
    draw();
  }};

PLAYS[9]={title:"Slide along the slope",at:"c9-1",
  guess:{q:"This curve is y = x². Where is the slope exactly zero?",options:["At the very bottom","Halfway up the side","Nowhere"],right:0},
  goal:"Drag the point. Find a place where the slope is 4, then the place where it is 0.",
  why:"The slope tells you which way is down, and how steep it is.",more:" On the right it is positive, on the left negative, and at the lowest point it is zero. That is how a machine finds the bottom without seeing the whole curve.",
  leaves:"a slope of zero can also be a hilltop or a flat ledge, not only a lowest point.",
  recall:{q:"You stand on a curve and the slope under you is −3. Which way is downhill?",options:["To the left","To the right","You are at the bottom"],right:1,say:"A negative slope falls as you go right."},
  build:function(k){
    var v=k.svg(250,"The curve y = x squared with a line touching it"), X=function(x){return 180+x*52;}, Y=function(y){return 218-y*20;}, x=-1.5, four=false, zero=false;
    s(v,"path",{d:"M10 218H350M180 10V222","class":"axis"}); [-3,-2,-1,0,1,2,3].forEach(function(i){ s(v,"text",{x:X(i),y:234,"class":"sm m"},f(i)); });
    s(v,"path",{"class":"blue",d:path(function(t){return [X(t),Y(t*t)];},-3.15,3.15,60)});
    var tan=s(v,"line",{"class":"oran"}), move=k.handle(v,{label:"Point on the curve",drag:function(px){ put((px-180)/52); },key:function(a,b){ put(x+(a||b)*.1); }}), t=s(v,"text",{x:190,y:24,"class":"o big"});
    function put(n){ x=clamp(Math.round(n*10)/10,-3,3); draw(); }
    function draw(){ var m=2*x, dx=.9/Math.sqrt(1+Math.pow(m*20/52,2))*1.5; set(tan,{x1:X(x-dx),y1:Y(x*x-m*dx),x2:X(x+dx),y2:Y(x*x+m*dx)}); move(X(x),Y(x*x),x,"x is "+f(x)+", slope "+f(m)); t.textContent="slope "+f(m,1);
      if(Math.abs(m-4)<.01) four=true; if(Math.abs(m)<.01) zero=true; if(four&&zero) k.met();
      k.say(m===4?"At x = 2 the slope is 4: one step right goes up about four."+(zero?"":" Now find slope 0."):Math.abs(m)<.01?"Flat. This is the lowest point."+(four?"":" Now find slope 4."):m>0?"Positive slope: uphill to the right, so down is to the left.":"Negative slope: downhill to the right."); }
    draw();
  }};

PLAYS[13]={title:"Two knobs, one error",at:"c13-5",
  guess:{q:"The machine computes 2 × w + b and should get 7. Which knob changes the answer most when you turn it a little?",options:["Knob w","Knob b","Both the same"],right:0},
  goal:"Turn the knobs by hand until the error is below 1. Then reset, and let the gradient turn them.",
  why:"The gradient turns every knob the right way at once.",more:" It says that w matters twice as much as b, because w is multiplied by 2. So w gets a push of 20 and b a push of 10. One step cuts the error from 25 to 6.25.",
  leaves:"a real model has billions of knobs, and it must fit many examples, not one.",
  recall:{q:"What does the gradient tell you about each knob?",options:["Which way to turn it, and how strongly","Its final best value","Nothing, unless there are only two knobs"],right:0,say:"It gives a direction and a strength for every knob. You still have to take many small steps."},
  build:function(k){
    var v=k.svg(168,"A machine: 2 times w plus b, compared with the target 7"), w=1, b=0, n=0;
    [[6,48,"2","in"],[84,74,"× w",""],[188,74,"+ b",""]].forEach(function(q){ s(v,"rect",{x:q[0],y:12,width:q[1],height:46,rx:10,"class":q[3]?"sblue":"plain"}); s(v,"text",{x:q[0]+q[1]/2,y:41,"class":"m big"},q[2]); });
    s(v,"path",{d:"M54 35H84M158 35H188M262 35H288","class":"axis"}); var out=s(v,"text",{x:320,y:42,"class":"m big a"}), wv=s(v,"text",{x:121,y:76,"class":"m sm"}), bv=s(v,"text",{x:225,y:76,"class":"m sm"});
    var X=function(y){return 20+clamp(y,0,12)*27;}; s(v,"path",{d:"M20 122H344","class":"axis"}); [0,2,4,6,8,10,12].forEach(function(i){ s(v,"text",{x:X(i),y:140,"class":"sm m"},i); });
    var gap=s(v,"line",{y1:122,y2:122,"class":"oran","stroke-width":8,style:"stroke-width:8"}); s(v,"path",{d:"M"+X(7)+" 112V130","class":"axis",style:"stroke-width:3"}); s(v,"text",{x:X(7),y:106,"class":"m"},"should be 7"); var dot=s(v,"circle",{cy:122,r:8,"class":"fblue"}), er=s(v,"text",{x:20,y:164,"class":"o"});
    var sw=k.slider({label:"Knob w",min:0,max:4,step:.005,value:w,fmt:function(x){return f(x);},on:function(x){ w=x; draw(); }}), sb=k.slider({label:"Knob b",min:0,max:4,step:.005,value:b,fmt:function(x){return f(x);},on:function(x){ b=x; draw(); }});
    k.row(button("One gradient step",function(){ var e=2*w+b-7, w0=w, b0=b, w1=clamp(w-.05*2*e*2,0,4), b1=clamp(b-.05*2*e,0,4), before=e*e; n++;
      k.tween(600,function(t){ w=w0+(w1-w0)*t; b=b0+(b1-b0)*t; sw.set(w); sb.set(b); draw(true); },function(){ w=w1; b=b1; draw(true); var a=Math.pow(2*w+b-7,2); k.say("Push on w: "+f(Math.abs(4*e))+". Push on b: "+f(Math.abs(2*e))+". Error went from "+f(before)+" to "+f(a)+"."); if(a<1) k.met(); }); },"go"));
    function draw(q){ var y=2*w+b, e=y-7; out.textContent=f(y); wv.textContent="w = "+f(w); bv.textContent="b = "+f(b); set(gap,{x1:X(y),x2:X(7)}); set(dot,{cx:X(y)}); er.textContent="Error: ("+f(y)+" − 7)² = "+f(e*e);
      if(!q){ k.say(e*e<1?"Under 1 by hand. Now press Reset and let the gradient do it.":y<7?"Too low. Turn a knob up.":"Too high. Turn a knob down."); if(e*e<1&&n) k.met(); } }
    draw();
  }};

PLAYS[22]={title:"Walk down the foggy hill",at:"c22-2",
  guess:{q:"You walk downhill in fog, one step at a time. What happens if your steps are far too big?",options:["You get down faster","You jump over the valley and climb out","You stand still"],right:1},
  goal:"Get the walker to the bottom. Then find a step size that makes it climb out of the valley.",
  why:"Learning is many small steps downhill.",more:" With a step size of 0.25 the walker goes 4, 2, 1, 0.5. Too small and it crawls. At 1 it jumps from side to side for ever, and above 1 it climbs out.",
  leaves:"a real loss has billions of directions and many valleys, and each step uses only a sample of the data.",
  recall:{q:"During training, the error jumps up and down and keeps growing. What do you change?",options:["Take bigger steps","Take smaller steps","Add more knobs"],right:1,say:"The steps are too big, so each one jumps past the bottom."},
  build:function(k){
    var v=k.svg(246,"A valley in fog with a walker"), X=function(x){return 180+x*26;}, Y=function(x){return 222-x*x*4.6;}, x=4, eta=.25, n=0, bottom=false, out=false, id="fog"+Math.random().toString(36).slice(2,7);
    var m=s(s(v,"defs",{}),"mask",{id:id}); s(m,"rect",{x:0,y:0,width:W,height:246,fill:"#fff"}); var hole=s(m,"circle",{r:46,fill:"#000"}); hole.style.filter="blur(8px)";
    s(v,"path",{"class":"blue",d:path(function(t){return [X(t),Y(t)];},-6.2,6.2,80)}); s(v,"text",{x:180,y:240,"class":"sm m"},"bottom, x = 0");
    var trail=s(v,"g",{}), fog=s(v,"rect",{x:0,y:0,width:W,height:226,rx:10,mask:"url(#"+id+")",style:"fill:var(--line)",opacity:.93}), hop=s(v,"path",{"class":"oran","stroke-dasharray":"4 5"}), man=s(v,"g",{});
    s(man,"circle",{cx:0,cy:-24,r:6,"class":"foran"}); s(man,"path",{d:"M0 -18V-8M0 -8L-5 0M0 -8L5 0M-7 -12H7","class":"oran"}); var info=s(v,"text",{x:180,y:16,"class":"m"});
    var sl=k.slider({label:"Step size",min:.05,max:1.2,step:.05,value:eta,fmt:function(t){return f(t,2);},on:function(t){ eta=t; }});
    var fogOn=true, fb=button("Lift the fog",function(){ fogOn=!fogOn; fog.style.display=fogOn?"":"none"; fb.textContent=fogOn?"Lift the fog":"Bring back the fog"; });
    k.row(button("One step",function(){ step(1); },"go"),button("Eight steps",function(){ step(8); }),button("Back to the start",function(){ k.stop(); x=4; n=0; trail.textContent=""; set(hop,{d:""}); place(4); k.say("Back at x = 4. Try another step size."); }),fb);
    function place(p){ set(man,{transform:"translate("+X(p)+" "+Y(p)+")"}); set(hole,{cx:X(p),cy:Y(p)-6}); info.textContent="step "+n+", x = "+f(p); }
    function step(left){
      if(Math.abs(x)>6){ k.say("The walker is out of the valley. Go back to the start."); return; }
      var a=x, b=a-eta*2*a; n++; s(trail,"circle",{cx:X(a),cy:Y(a),r:4,"class":"foran",opacity:.5});
      var tb=clamp(b,-6.3,6.3), arc=function(t){ return [X(a+(tb-a)*t),Y(a)+(Y(tb)-Y(a))*t-Math.sin(Math.PI*t)*Math.min(22,Math.abs(tb-a)*6)]; };
      set(hop,{d:path(arc,0,1,16)}); info.textContent="step "+n+", x = "+f(b);
      k.tween(left>1?330:600,function(t){ var p=arc(t); set(man,{transform:"translate("+p[0]+" "+p[1]+")"}); set(hole,{cx:p[0],cy:p[1]-6}); },function(){
        x=b; if(Math.abs(b)<=6) place(b);
        if(Math.abs(b)>6){ out=true; k.say("Out of the valley after "+n+" steps, with step size "+f(eta,2)+". Each jump landed higher on the other side."+(bottom?"":" Now go back and reach the bottom.")); if(bottom) k.met(); return; }
        if(Math.abs(b)<.1){ bottom=true; k.say("At the bottom in "+n+(n===1?" step":" steps")+", with step size "+f(eta,2)+"."+(out?"":" Now go back and find a step size that climbs out.")); if(out) k.met(); return; }
        k.say("Slope was "+f(2*a)+". Moved "+f(eta,2)+" × "+f(2*a)+": from "+f(a)+" to "+f(b)+"."+(Math.abs(Math.abs(b)-Math.abs(a))<1e-9?" Same height as before!":Math.abs(b)>Math.abs(a)?" Higher than before!":""));
        if(left>1) step(left-1);
      });
    }
    place(4); k.say("The walker feels only the slope under its feet.");
  }};

var HOUSES=[[50,150],[60,200],[80,230],[100,310],[120,350]];
PLAYS[28]={title:"Find the best line",at:"c28-1",
  guess:{q:"Five houses were sold. Which line is “best” for guessing the price of the next one?",options:["The line through the first and last house","The line with the smallest total error","The line that touches the most houses"],right:1},
  goal:"Drag the two handles until the average squared error is below 200. Then let the machine train.",
  why:"“Best” means the smallest total error.",more:" Each orange square is one house’s mistake, squared. The best line makes the squares as small as they can be together. The machine finds it with the same downhill steps as the foggy hill.",
  leaves:"these prices are made up and tidy. Real prices also depend on place, age and many other things.",
  recall:{q:"Why does one house that is very far from the line pull on it so strongly?",options:["Its error is squared, so it counts extra","It was sold last","The line must touch it"],right:0,say:"Twice as far away means four times the penalty."},
  build:function(k){
    var v=k.svg(256,"House prices against size, with a line you can move"), X=function(x){return 44+(x-40)*3.2;}, Y=function(p){return 220-(p-50)*.52;}, a=330, b=170, hand=false, trained=false;
    s(v,"path",{d:"M44 6V220H354","class":"axis"}); [50,75,100,125].forEach(function(t){ s(v,"text",{x:X(t),y:236,"class":"sm m"},t); }); [100,200,300,400].forEach(function(t){ s(v,"text",{x:38,y:Y(t)+4,"class":"sm e"},t); }); s(v,"text",{x:200,y:252,"class":"sm m"},"size in m²"); s(v,"text",{x:50,y:14,"class":"sm"},"price, thousands of euros");
    var sq=HOUSES.map(function(){ return s(v,"rect",{"class":"soran",opacity:.7}); }), line=s(v,"line",{"class":"blue"}); HOUSES.forEach(function(q){ s(v,"circle",{cx:X(q[0]),cy:Y(q[1]),r:5,"class":"foran"}); }); var er=s(v,"text",{x:350,y:208,"class":"o e"});
    var m1=k.handle(v,{label:"Left end of the line",drag:function(x,y){ a=lim(y); draw(); },key:function(p,q){ a=clamp(a+(q||p)*5,60,440); draw(); }}), m2=k.handle(v,{label:"Right end of the line",drag:function(x,y){ b=lim(y); draw(); },key:function(p,q){ b=clamp(b+(q||p)*5,60,440); draw(); }});
    function lim(y){ return clamp(Math.round(50+(220-y)/.52),60,440); }
    var x1=45,x2=130;
    k.row(button("Let it train",function(){ /* real gradient descent on the squared error, with size measured from its mean */
      var w=(b-a)/(x2-x1), c=a+w*(82-x1), i=0, W0=[w,c], pts=[[w,c]]; for(i=0;i<40;i++){ var gw=0,gc=0; HOUSES.forEach(function(q){ var e=c+w*(q[0]-82)-q[1]; gw+=2*e*(q[0]-82)/5; gc+=2*e/5; }); w-=.00012*gw; c-=.09*gc; pts.push([w,c]); }
      k.tween(1800,function(t){ var j=t*40, i0=Math.min(39,Math.floor(j)), r=j-i0, ww=pts[i0][0]+(pts[i0+1][0]-pts[i0][0])*r, cc=pts[i0][1]+(pts[i0+1][1]-pts[i0][1])*r; a=cc+ww*(x1-82); b=cc+ww*(x2-82); draw(true); },function(){ trained=true; var m=mse(); k.say("Trained: price = "+f((b-a)/(x2-x1),2)+" × size + "+f(a-(b-a)/(x2-x1)*x1,1)+". Error "+Math.round(m)+", the lowest a straight line can get."+(hand?"":" Can you get below 200 by hand? Press Reset.")); if(hand) k.met(); }); },"go"));
    function mse(){ var w=(b-a)/(x2-x1), t=0; HOUSES.forEach(function(q){ t+=Math.pow(a+w*(q[0]-x1)-q[1],2); }); return t/5; }
    function draw(q){ var w=(b-a)/(x2-x1), m=mse(); set(line,{x1:X(x1),y1:Y(a),x2:X(x2),y2:Y(b)}); m1(X(x1),Y(a),Math.round(a),"price "+Math.round(a)); m2(X(x2),Y(b),Math.round(b),"price "+Math.round(b));
      HOUSES.forEach(function(p,i){ var yy=Y(a+w*(p[0]-x1)), y=Y(p[1]), d=Math.abs(yy-y); set(sq[i],{x:X(p[0])-(i>2?d:0),y:Math.min(yy,y),width:d,height:d}); }); er.textContent="average squared error "+Math.round(m).toLocaleString("en-US");
      if(!q){ if(m<200){ hand=true; if(trained) k.met(); } k.say(m<200?"Below 200 by hand. Now let the machine train and compare.":"Every orange square is one mistake. Make them small together."); } }
    draw();
  }};

/* least-squares curve of any bendiness, for Chapter 31 */
function fit(pts,deg){ var n=deg+1, T=function(x){ var t=[1,x]; for(var i=2;i<n;i++) t[i]=2*x*t[i-1]-t[i-2]; return t.slice(0,n); }, A=[], i, j, r;
  for(i=0;i<n;i++) A.push(new Array(n+1).fill(0)); pts.forEach(function(p){ var t=T(p[0]); for(i=0;i<n;i++){ for(j=0;j<n;j++) A[i][j]+=t[i]*t[j]; A[i][n]+=t[i]*p[1]; } });
  for(i=0;i<n;i++){ var m=i; for(r=i+1;r<n;r++) if(Math.abs(A[r][i])>Math.abs(A[m][i])) m=r; var q=A[i]; A[i]=A[m]; A[m]=q; for(r=0;r<n;r++) if(r!==i){ var z=A[r][i]/A[i][i]; for(j=i;j<=n;j++) A[r][j]-=z*A[i][j]; } }
  var c=A.map(function(q,i){return q[n]/q[i];}); return function(x){ var t=T(x), y=0; for(var i=0;i<n;i++) y+=c[i]*t[i]; return y; }; }
PLAYS[31]={title:"Learn it, or learn it by heart?",at:"c31-1",
  guess:{q:"A bendy curve can hit all nine points exactly. Will it also be best on points it has never seen?",options:["Yes, it knows the data perfectly","No, a smoother curve will do better","It makes no difference"],right:1},
  goal:"Bend the curve until it hits all nine points. Then show the new points, and find the bend that does best on them.",
  why:"Perfect on old data can mean poor on new data.",more:" The wild curve learned the accidents of these nine points by heart. The smooth curve learned the pattern. That is why models are tested on data they have never seen.",
  leaves:"huge networks can break this simple picture. Chapter 32 tells how.",
  recall:{q:"A model scores 100% on its training examples and 60% on new ones. What happened?",options:["It learned the examples by heart","It is too simple","The new examples are broken"],right:0,say:"This is overfitting: great on old data, poor on new."},
  build:function(k){
    var old=[[-1,.318],[-.75,.482],[-.5,.739],[-.25,.910],[0,1.018],[.25,.916],[.5,.773],[.75,.606],[1,.536]], neu=[[-.9,.41],[-.62,.6],[-.37,.86],[-.12,.99],[.13,.97],[.38,.82],[.62,.7],[.9,.5]];
    var v=k.svg(214,"Points with a curve that can bend"), X=function(x){return 180+x*158;}, Y=function(y){return 200-y*150;}, d=1, shown=false, hit=false, clip="cl"+Math.random().toString(36).slice(2,7);
    var c=s(s(v,"defs",{}),"clipPath",{id:clip}); s(c,"rect",{x:8,y:2,width:344,height:204}); s(v,"path",{d:"M12 6V206H352","class":"axis"}); var cur=s(v,"path",{"class":"blue","clip-path":"url(#"+clip+")"});
    old.forEach(function(p){ s(v,"circle",{cx:X(p[0]),cy:Y(p[1]),r:5.5,"class":"fblue"}); }); var ng=s(v,"g",{}); neu.forEach(function(p){ var x=X(p[0]),y=Y(p[1]); s(ng,"path",{d:"M"+x+" "+(y-7)+"L"+(x+7)+" "+y+"L"+x+" "+(y+7)+"L"+(x-7)+" "+y+"z","class":"foran"}); }); ng.style.display="none";
    var t1=s(v,"text",{x:22,y:18,"class":"a"}), t2=s(v,"text",{x:22,y:36,"class":"o"});
    var fits=[]; for(var i=0;i<9;i++) fits.push(fit(old,i)); function err(fn,p){ var t=0; p.forEach(function(q){ t+=Math.pow(fn(q[0])-q[1],2); }); return Math.sqrt(t/p.length)*100; }
    var best=0; fits.forEach(function(fn,i){ if(err(fn,neu)<err(fits[best],neu)) best=i; });
    k.slider({label:"Bends",min:0,max:8,step:1,value:d,fmt:function(x){return String(x);},on:function(x){ d=x; draw(); }});
    k.row(button("Show the new points",function(){ shown=true; ng.style.display=""; this.disabled=true; draw(); },"go"));
    function draw(){ var fn=fits[d], e1=err(fn,old), e2=err(fn,neu); set(cur,{d:path(function(x){return [X(x),clamp(Y(fn(x)),-400,600)];},-1,1,160)}); t1.textContent="● error on old points: "+f(e1,1); t2.textContent=shown?"◆ error on new points: "+f(e2,1):"";
      if(d===8) hit=true; if(shown&&hit&&d===best) k.met();
      k.say(!shown?(d===8?"All nine points hit. Looks perfect! Now show the new points.":"Slide right to let the curve bend more."):d===best?"The lowest error on new points, with "+d+" bends. It misses some old points, and that is fine.":d>best?"More bends help the old points, but the orange error is higher than it could be. Try fewer.":"Too stiff. It misses old and new points alike. Try more bends."); }
    draw();
  }};

PLAYS[33]={title:"Build a neuron, then beat its limit",at:"c33-3",
  guess:{q:"Can one single neuron learn “one or the other, but not both”?",options:["Yes, with the right weights","No, whatever the weights","Only if it is very large"],right:1},
  goal:"First make the neuron do “at least one switch on”. Then try “exactly one on”. When you are stuck, add a second layer.",
  why:"A neuron weighs, adds and decides. Layers do what one neuron cannot.",more:" One neuron can only cut the picture with one straight line. “Exactly one” needs two cuts, so it needs two neurons, and a third to combine them.",
  leaves:"real neurons in a network give smooth values, not just on or off, and they find their weights by training.",
  recall:{q:"Why does a network need a hidden layer?",options:["To run faster","To combine several straight cuts into a harder shape","To store the training data"],right:1,say:"Each hidden neuron makes one cut. The next layer combines them."},
  build:function(k){
    var v=k.svg(224,"Four combinations of two switches, and the line where the neuron changes its mind"), X=function(x){return 60+x*120;}, Y=function(y){return 168-y*120;}, w1=.5, w2=-1, b=-.5, two=false, task=0, orDone=false, c1=-1.2, c2=-1.9, cid="nc"+Math.random().toString(36).slice(2,7), tried=0;
    var c=s(s(v,"defs",{}),"clipPath",{id:cid}); s(c,"rect",{x:14,y:4,width:212,height:210}); s(v,"rect",{x:14,y:4,width:212,height:210,rx:8,"class":"plain"});
    var zone=s(v,"path",{"class":"sblue",style:"stroke:none","clip-path":"url(#"+cid+")"}), l1=s(v,"line",{"class":"blue","clip-path":"url(#"+cid+")"}), l2=s(v,"line",{"class":"blue","clip-path":"url(#"+cid+")"});
    var P=[[0,0],[0,1],[1,0],[1,1]], dots=P.map(function(p){ var g=s(v,"g",{}); return {c:s(g,"circle",{cx:X(p[0]),cy:Y(p[1]),r:13}),t:s(g,"text",{x:X(p[0]),y:Y(p[1])+5,"class":"m"}),l:s(g,"text",{x:X(p[0]),y:Y(p[1])+30,"class":"m sm"},p[0]+", "+p[1])}; });
    var hd=s(v,"text",{x:236,y:22,"class":"sm"},"wanted / got"), rows=P.map(function(p,i){ return s(v,"text",{x:236,y:46+i*24}); }), sc=s(v,"text",{x:236,y:154,"class":"a big"});
    s(v,"text",{x:236,y:178,"class":"sm"},"Blue area: fires"); s(v,"text",{x:236,y:194,"class":"sm"},"● should fire"); s(v,"text",{x:236,y:210,"class":"sm"},"○ should not");
    var want=function(p){ return task?(p[0]!==p[1]?1:0):(p[0]||p[1]?1:0); };
    var bO=button("At least one on",function(){ pick(0); }), bX=button("Exactly one on",function(){ pick(1); }); k.row(bO,bX);
    var one=[k.slider({label:"Weight 1",min:-2,max:2,step:.1,value:w1,fmt:function(x){return f(x,1);},on:function(x){w1=x;tried++;draw();}}),k.slider({label:"Weight 2",min:-2,max:2,step:.1,value:w2,fmt:function(x){return f(x,1);},on:function(x){w2=x;tried++;draw();}}),k.slider({label:"Bias",min:-2,max:2,step:.1,value:b,fmt:function(x){return f(x,1);},on:function(x){b=x;tried++;draw();}})];
    var duo=[k.slider({label:"Cut 1 bias",min:-2.4,max:.4,step:.1,value:c1,fmt:function(x){return f(x,1);},on:function(x){c1=x;draw();}}),k.slider({label:"Cut 2 bias",min:-2.4,max:.4,step:.1,value:c2,fmt:function(x){return f(x,1);},on:function(x){c2=x;draw();}})];
    var add=button("Add a second layer",function(){ two=true; draw(); },"go"); k.row(add);
    function pick(t){ task=t; two=false; tried=0; draw(); }
    function fire(p){ if(two){ return (p[0]+p[1]+c1>0?1:0)-(p[0]+p[1]+c2>0?1:0)-.5>0?1:0; } return w1*p[0]+w2*p[1]+b>1e-9?1:0; }
    function edge(l,a,bb,c0){ var n=Math.hypot(a,bb); if(n<1e-9){ l.style.display="none"; return; } l.style.display=""; var x0=-a*c0/(n*n), y0=-bb*c0/(n*n), dx=-bb/n*4, dy=a/n*4; set(l,{x1:X(x0-dx),y1:Y(y0-dy),x2:X(x0+dx),y2:Y(y0+dy)}); }
    function area(fn){ var d="",q=8; for(var x=14;x<226;x+=q){ var run=null; for(var y=4;y<=214;y+=q){ var on=y<212&&fn([(x+q/2-60)/120,(168-y-q/2)/120]); if(on&&run===null) run=y; if(!on&&run!==null){ d+="M"+x+" "+run+"h"+(q+.5)+"V"+y+"h-"+(q+.5)+"z"; run=null; } } } return d; }
    function draw(){
      bO.setAttribute("aria-pressed",!task); bX.setAttribute("aria-pressed",!!task); one.forEach(function(q){q.el.style.display=two?"none":"";}); duo.forEach(function(q){q.el.style.display=two?"":"none";}); add.style.display=task&&!two?"":"none";
      set(zone,{d:area(fire)}); if(two){ edge(l1,1,1,c1); edge(l2,1,1,c2); } else { edge(l1,w1,w2,b); l2.style.display="none"; }
      var ok=0; P.forEach(function(p,i){ var w=want(p), g=fire(p); if(w===g) ok++; dots[i].c.setAttribute("class",w?"fblue":"plain"); dots[i].t.textContent=w===g?"✓":"✗"; dots[i].t.style.fill=w?"var(--panel)":"var(--ink)"; rows[i].textContent=p[0]+", "+p[1]+":  "+(w?"on":"off")+" / "+(g?"on":"off"); rows[i].setAttribute("class",w===g?"":"o"); });
      sc.textContent=ok+" of 4";
      if(!task){ if(ok===4) orDone=true; k.say(ok===4?"4 of 4. One straight cut is enough. Now choose “Exactly one on”.":"Move the weights and the bias until the blue area covers only the filled dots."); }
      else if(!two) k.say(tried<4?"Try it. How many of the four can you get right?":"The best anyone can do is 3 of 4. One straight line cannot separate these dots. Add a second layer.");
      else { k.say(ok===4?"4 of 4. Two cuts, and only the strip between them fires.":"Two neurons, two cuts. Slide them so that only the strip with the filled dots is blue."); if(ok===4) k.met(); }
    }
    draw();
  }};

PLAYS[34]={title:"Send the blame backward",at:"c34-2",
  guess:{q:"The machine computes 2 × w + b with w = 3 and b = 1. It says 7, but 5 was right. Which knob gets more of the blame?",options:["Knob b","Knob w","Exactly the same"],right:1},
  goal:"Step through to the end: first forward, then the blame backward, then the repair.",
  why:"Blame flows backward, and each part gets its share.",more:" Knob b gets 4. Knob w gets 8, because its effect was doubled by the input 2. After one small repair the error drops from 4 to 1.",
  leaves:"a real network does this for billions of knobs at once, and averages the blame over many examples.",
  recall:{q:"In which direction does the blame travel?",options:["From the error back to the knobs","From the input to the error","In both directions at once"],right:0,say:"First forward to find the error, then backward to share out the blame."},
  build:function(k){
    var v=k.svg(212,"A chain of four small steps from input to error"), xs=[74,146,218,290], names=["× w","+ b","− 5","square"], i=0;
    s(v,"rect",{x:4,y:84,width:36,height:36,rx:9,"class":"sblue"}); s(v,"text",{x:22,y:108,"class":"m big"},"2"); s(v,"text",{x:22,y:136,"class":"m sm"},"input");
    var bx=xs.map(function(x,j){ var r=s(v,"rect",{x:x-23,y:82,width:46,height:40,rx:9,"class":"plain"}); s(v,"text",{x:x,y:107,"class":"m",style:j===3?"font-size:12px":""},names[j]); return r; });
    s(v,"path",{d:"M40 102H51M97 102H123M169 102H195M241 102H267M313 102H326","class":"axis"});
    var kn=[[74,"w"],[146,"b"]].map(function(q){ s(v,"path",{d:"M"+q[0]+" 54V82","class":"axis"}); s(v,"circle",{cx:q[0],cy:36,r:19,"class":"ring",style:"fill:var(--panel);stroke:var(--accent);stroke-width:4"}); return s(v,"text",{x:q[0],y:41,"class":"m"}); }); s(v,"text",{x:50,y:26,"class":"sm e"},"knob w"); s(v,"text",{x:171,y:26,"class":"sm"},"knob b");
    var vals=xs.map(function(x,j){ return s(v,"text",{x:j===3?342:x+36,y:j===3?98:76,"class":"m a big"}); }); s(v,"text",{x:342,y:118,"class":"m sm"},"error");
    var bl=[[326,150],[254,150],[182,150],[146,174],[74,174]].map(function(q){ return s(v,"text",{x:q[0],y:q[1],"class":"m o big"}); }), lb=s(v,"text",{x:180,y:204,"class":"m sm"},"");
    var ball=s(v,"circle",{r:7,cy:102,"class":"fblue",opacity:0});
    /* one record per step: forward values, blame shown, knob values, where the ball runs, words */
    var F1=[6,7,2,4], F2=[5.2,6,1,1], B=[1,4,4,"b: 4","w: 8"], S=[
      {n:0,t:"Press Next. The input 2 goes into the chain."},
      {n:1,go:[22,74],t:"2 × 3 = 6."},{n:2,go:[74,146],t:"6 + 1 = 7. That is the machine’s answer."},{n:3,go:[146,218],t:"The right answer was 5, so it is 2 too high."},{n:4,go:[218,290],t:"Squared, the error is 4. Now turn around."},
      {n:4,b:1,go:[326,290],t:"Backward: start with a blame of 1 at the end."},{n:4,b:2,go:[290,254],t:"Through the square: 2 × 2 = 4."},{n:4,b:3,go:[254,182],t:"Through “minus 5”: nothing changes, still 4."},{n:4,b:4,go:[182,146],t:"Through “plus”: knob b gets the full 4."},{n:4,b:5,go:[146,74],t:"Through “times”: knob w gets 4 × the input 2 = 8. Double the blame."},
      {n:4,b:5,up:1,t:"Repair: turn each knob a little against its blame. w = 3 − 0.05 × 8 = 2.6 and b = 1 − 0.05 × 4 = 0.8."},{n:4,b:0,up:1,again:1,go:[22,290],t:"Forward again: 2 × 2.6 + 0.8 = 6. The error is now 1. It was 4."}];
    var bB=button("Previous step",function(){ if(i){ i--; draw(); } }), bN=button("Next step",function(){ if(i<S.length-1){ i++; draw(true); } },"go"); k.row(bB,bN);
    function draw(mv){ var q=S[i], fv=q.again?F2:F1; kn[0].textContent=q.up?"2.6":"3"; kn[1].textContent=q.up?"0.8":"1"; bB.disabled=!i; bN.disabled=i===S.length-1;
      vals.forEach(function(e,j){ e.textContent=j<q.n?f(fv[j]):""; }); bl.forEach(function(e,j){ e.textContent=j<(q.b||0)?B[j]:""; }); lb.textContent=q.b?"orange: the blame, flowing back":"";
      bx.forEach(function(e,j){ e.setAttribute("class",q.b?(j===[3,3,2,1,0][q.b-1]?"soran":"plain"):j===q.n-1?"sblue":"plain"); });
      k.say(q.t); set(ball,{opacity:0}); if(mv&&q.go&&!still.matches){ ball.setAttribute("class",q.b?"foran":"fblue"); k.tween(500,function(t){ set(ball,{cx:q.go[0]+(q.go[1]-q.go[0])*t,opacity:t<1?1:0}); }); }
      if(i===S.length-1) k.met(); }
    draw();
  }};

PLAYS[36]={title:"Slide a pattern finder over a picture",at:"c36-2",
  guess:{q:"This filter looks for “dark on the left, bright on the right”. Where will it light up?",options:["On all bright areas","Only where dark meets bright","Everywhere"],right:1},
  goal:"Slide the filter over the whole picture. Then tap squares to draw your own picture, and see what lights up.",
  why:"One small pattern finder is used everywhere.",more:" It stays silent on flat areas and answers strongly at an edge. The same nine numbers work in every corner of the picture, so the network needs very few weights.",
  leaves:"a real network has many filters in each layer and learns their numbers by itself.",
  recall:{q:"A filter for vertical edges slides over a completely white wall. What does it report?",options:["Strong signals everywhere","Nothing, because nothing changes","One signal in the middle"],right:1,say:"The filter answers to change, not to brightness."},
  build:function(k){
    var v=k.svg(212,"A picture of 7 by 7 squares, and the map the filter makes"), N=7, C=24, px=[], at=-1, F=0, drew=false, all=false, cur=[3,3], pr=[], mr=[], mt=[];
    var FL=[[-1,0,1,-1,0,1,-1,0,1],[-1,-1,-1,0,0,0,1,1,1]];
    s(v,"text",{x:8,y:14,"class":"sm"},"Your picture (tap to draw)"); s(v,"text",{x:216,y:14,"class":"sm"},"What the filter finds");
    var pg=s(v,"g",{tabindex:0,role:"application","aria-label":"Picture. Arrow keys move, space switches a square"});
    for(var i=0;i<49;i++) (function(i){ px[i]=i%7<3?0:9; pr[i]=s(pg,"rect",{x:8+i%7*C,y:22+(i/7|0)*C,width:C-1,height:C-1,rx:2,style:"cursor:pointer;stroke:var(--line)"}); pr[i].addEventListener("click",function(){ flip(i); }); })(i);
    var mark=s(v,"rect",{width:C-1,height:C-1,"class":"axis",style:"stroke-width:3;display:none;pointer-events:none"});
    pg.addEventListener("keydown",function(e){ var d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]; if(d){ e.preventDefault(); cur=[clamp(cur[0]+d[0],0,6),clamp(cur[1]+d[1],0,6)]; } else if(e.key===" "||e.key==="Enter"){ e.preventDefault(); flip(cur[1]*7+cur[0]); } else return; set(mark,{x:8+cur[0]*C,y:22+cur[1]*C}); mark.style.display=""; });
    pg.addEventListener("blur",function(){ mark.style.display="none"; });
    for(i=0;i<25;i++){ mr[i]=s(v,"rect",{x:216+i%5*27,y:40+(i/5|0)*27,width:26,height:26,rx:2,"class":"plain"}); mt[i]=s(v,"text",{x:229+i%5*27,y:58+(i/5|0)*27,"class":"m",style:"font-size:12px"}); }
    var win=s(v,"rect",{width:C*3-1,height:C*3-1,rx:3,"class":"oran",style:"pointer-events:none"}), sum=s(v,"text",{x:8,y:208,"class":"o"});
    function flip(i){ px[i]=px[i]?0:9; if(all) drew=true; draw(); if(drew&&at>=24) k.met(); }
    function val(j){ var t=0; for(var q=0;q<9;q++) t+=FL[F][q]*px[((j/5|0)+(q/3|0))*7+j%5+q%3]; return t; }
    var f1=button("Filter: left to right",function(){ F=0; draw(); }), f2=button("Filter: top to bottom",function(){ F=1; draw(); });
    k.row(button("Next square",function(){ k.stop(); at=at>=24?0:at+1; draw(); },"go"),button("Slide over everything",function(){ k.tween(2600,function(t){ at=Math.min(24,Math.floor(t*25)); draw(); }); })); k.row(f1,f2,button("Clear picture",function(){ px=px.map(function(){return 0;}); if(all) drew=true; draw(); }));
    function draw(){ px.forEach(function(p,i){ pr[i].style.fill=p?"#f7f3e6":"#26323d"; }); f1.setAttribute("aria-pressed",!F); f2.setAttribute("aria-pressed",!!F);
      for(var j=0;j<25;j++){ var on=j<=at, x=val(j); mt[j].textContent=on?f(x):""; mr[j].style.fill=!on?"":x===0?"var(--panel)":"color-mix(in srgb,"+(x>0?"var(--accent)":"var(--dutch)")+" "+Math.min(60,15+Math.abs(x)*1.7)+"%,var(--panel))"; }
      win.style.display=at<0?"none":""; if(at>=0){ set(win,{x:8+at%5*C,y:22+(at/5|0)*C}); var p=0,m=0; for(var q=0;q<9;q++){ var g=px[((at/5|0)+(q/3|0))*7+at%5+q%3]; if(FL[F][q]>0) p+=g; if(FL[F][q]<0) m+=g; } sum.textContent=(F?"bottom ":"right ")+p+" − "+(F?"top ":"left ")+m+" = "+f(p-m); } else sum.textContent="Dark = 0, bright = 9";
      if(at>=24) all=true;
      k.say(at<0?"Press “Next square” to place the filter.":at<24?"The filter compares the two sides of its 3 × 3 window.":drew?"The map updates as you draw. Blue: dark to bright. Orange: bright to dark.":"Done. Only the edge lit up. Now tap squares in the picture and watch the map."); }
    draw();
  }};

PLAYS[38]={title:"What does “it” look at?",at:"c38-1",
  guess:{q:"“The dog chased the ball because it was fast.” What does “it” mean here?",options:["The dog","The ball","You cannot say from one word alone"],right:1},
  goal:"Tap “it” on the left to see its links. Then change the last word to “bored” and watch the links move.",
  why:"Words get their meaning by looking at other words.",more:" With “fast”, most of the link goes to the ball. With “bored”, it jumps to the dog. The word “it” never changed. Its neighbours did.",
  leaves:"these numbers are made up. Real models have many sets of links side by side and learn them all. Chatbots look only at earlier words.",
  recall:{q:"Why can the same word get a different meaning in another sentence?",options:["The model picks at random","It mixes in information from the other words","It looks the word up in a dictionary"],right:1,say:"Attention mixes in the words around it, so the sentence decides."},
  build:function(k){
    var words=["The","dog","chased","the","ball","because","it","was","fast"], bored=false, sel=1, seen=[false,false];
    var R=[[60,30,2,1,2,1,2,1,1],[12,46,18,2,6,2,6,2,6],[3,32,30,4,24,3,2,1,1],[2,3,5,55,30,2,1,1,1],[2,8,20,14,40,3,5,2,6],[2,6,22,2,6,34,6,12,10],[2,24,6,2,42,5,10,4,5],[1,5,3,1,8,8,26,30,18],[1,6,10,1,24,6,16,16,20]], alt={6:[2,44,6,2,22,5,10,4,5],8:[1,24,8,1,6,6,18,16,20]};
    var v=k.svg(278,"Words on the left, and what each looks at on the right"), now=null, L=[], T=[], ls=[], ps=[]; s(v,"text",{x:92,y:12,"class":"e sm"},"this word"); s(v,"text",{x:232,y:12,"class":"sm"},"looks at");
    words.forEach(function(w,i){ ls[i]=s(v,"path",{"class":"blue"}); });
    words.forEach(function(w,i){ var y=32+i*28, g=s(v,"g",{}); s(g,"rect",{x:8,y:y-13,width:90,height:26,rx:8,"class":"plain"}); L[i]=s(g,"text",{x:90,y:y+5,"class":"e"},w); k.tap(g,"Show what “"+w+"” looks at",function(){ sel=i; to(row(),350); }); g._r=g.firstChild; L[i].g=g; T[i]=s(v,"text",{x:232,y:y+5},w); ps[i]=s(v,"text",{x:350,y:y+5,"class":"e a"}); });
    function row(){ return bored&&alt[sel]?alt[sel]:R[sel]; }
    var sw=button("Change “fast” to “bored”",function(){ bored=!bored; to(row(),900); },"go"); k.row(sw);
    function paint(r){ now=r; r.forEach(function(p,i){ var y1=32+sel*28, y2=32+i*28; set(ls[i],{d:"M100 "+y1+"C156 "+y1+" 164 "+y2+" 218 "+y2,style:"stroke-width:"+(p*.32).toFixed(1)+";opacity:"+(.25+p/80).toFixed(2)}); ps[i].textContent=Math.round(p)+"%"; }); }
    function to(r,ms){ var from=now||r; words.forEach(function(w,i){ L[i].g._r.setAttribute("class",i===sel?"sblue":"plain"); L[i].g.setAttribute("aria-pressed",i===sel); }); var last=bored?"bored":"fast"; L[8].textContent=T[8].textContent=last; sw.textContent=bored?"Change “bored” back to “fast”":"Change “fast” to “bored”";
      k.tween(ms,function(t){ paint(r.map(function(p,i){return from[i]+(p-from[i])*t;})); },function(){ paint(r); });
      if(sel===6){ seen[+bored]=true; if(seen[0]&&seen[1]) k.met(); }
      k.say(sel===6?(bored?"“it” now looks mostly at the dog (44%). Balls do not get bored.":"“it” looks mostly at the ball (42%). "+(seen[1]?"":"Now change the last word.")):"“"+(sel===8?last:words[sel])+"” shares its attention over all nine words. Now tap “it”."); }
    to(row(),0);
  }};

PLAYS[40]={title:"Play the chatbot",at:"c40-1",
  guess:{q:"What does a chatbot do when it writes you an answer?",options:["It looks up a ready-made answer","It guesses the next small piece, again and again","It plans the whole text and then types it"],right:1},
  goal:"You are the model. Pick the next word three times and compare your choice with the model’s chances.",
  why:"A chatbot guesses the next piece, again and again.",more:" Each chosen word is added to the text, and the longer text decides the next guess. That is how one simple game can produce a whole story.",
  leaves:"these chances are made up. Real models choose from about 100,000 pieces, often parts of words, and training teaches them a lot about the world on the way.",
  recall:{q:"A chatbot has just written a word. What does it do next?",options:["Reads the whole text again, with that word, and guesses the next","Checks a list of sentences","Waits for you"],right:0,say:"The new word becomes part of the text for the next guess."},
  build:function(k){
    var need=[" so I need a",[["charger",74],["socket",15],["nap",9],["giraffe",2]]], can=[" so I can watch a",[["film",58],["match",27],["video",13],["giraffe",2]]], bus=[" before the",[["bus",41],["lesson",33],["film",20],["moon",6]]], aft=[" after the",[["lesson",45],["party",30],["meeting",22],["moon",3]]];
    function next(i,w){ return i===0?["My phone battery is",[["dead",48],["low",39],["full",11],["purple",2]]]:i===1?(w==="dead"||w==="low"?need:can):(prev===need?bus:aft); }
    var prev=null, i=0, text=[], cur, hits=0, sent=h("p","sent"), body=h("div"); k.stage.appendChild(sent); k.stage.appendChild(body);
    var wr=button("Let the model write one",function(){ var a=[], p=null, w=null, save=prev; for(var j=0;j<3;j++){ prev=p; var q=next(j,w); var r=Math.random()*100, c=0; for(var m=0;m<4;m++){ c+=q[1][m][1]; if(r<c) break; } w=q[1][Math.min(m,3)][0]; a.push(q[0],w); p=q; } prev=save; k.say("The model wrote: “"+a.reduce(function(t,x,j){ return t+(j%2?" ":"")+x; },"")+".” Press again for another one."); }); 
    function line(end){ sent.textContent=""; text.forEach(function(t,j){ sent.appendChild(j%2?h("u","",t):document.createTextNode(t+" ")); }); sent.appendChild(document.createTextNode(end)); }
    function ask(){ cur=next(i,text[text.length-1]); text.push(cur[0]); line("___"); body.textContent=""; var c=h("div","ctl"); cur[1].slice().sort(function(a,b){return a[0]<b[0]?-1:1;}).forEach(function(o){ c.appendChild(button(o[0],function(){ show(o[0]); })); }); body.appendChild(c); k.say("Word "+(i+1)+" of 3. Which word would you pick?"); }
    function show(w){ text.push(w); line(i===2?".":""); body.textContent=""; if(cur[1][0][0]===w) hits++;
      cur[1].forEach(function(o){ var r=h("div","pbar"+(o[0]===w?" mine":"")), hold=h("span"), b=h("i"); b.style.width=o[1]+"%"; hold.appendChild(b); r.appendChild(h("span","",o[0])); r.appendChild(hold); r.appendChild(h("span","",o[1]+"%")); body.appendChild(r); });
      var c=h("div","ctl"); prev=cur; i++;
      if(i<3) c.appendChild(button("Next word",ask,"go")); else { c.appendChild(wr); k.met(); } body.appendChild(c);
      k.say((cur[1][0][0]===w?"You and the model agree. ":"The model’s favourite was “"+cur[1][0][0]+"”. ")+(i<3?"Orange is your pick. Your word is now part of the text.":"Sentence finished. You matched the model’s favourite "+hits+" of 3 times.")); }
    ask();
  }};

PLAYS[41]={title:"Send a chatbot to four schools",at:"c41-1",
  guess:{q:"A model has read much of the web, but nobody taught it to answer questions. You ask: “What is the capital of France?” What may it write?",options:["“Paris.”","“What is the capital of Spain?”","Nothing at all"],right:1},
  goal:"Ask the same question after each school and see how the answer changes.",
  why:"It reads first, and learns to be helpful later.",more:" After school 1 it only continues text, and on the web such questions come in lists. Answering, being pleasant and thinking in steps are taught afterwards. Making things up can survive all four.",
  leaves:"the answers here are examples written for this page. Real training mixes these schools and repeats them.",
  recall:{q:"A chatbot gives a smooth, confident answer that is completely false. Why can that happen?",options:["It learned to write likely text, not checked facts","It is lying on purpose","Its internet is slow"],right:0,say:"Likely and true are often the same, but not always. Check what matters."},
  build:function(k){
    var Q="What is the capital of France?", sc=h("div","schools"), chat=h("div"), i=0, chosen=false; ["1 Reading","2 Answering","3 Being pleasant","4 Thinking"].forEach(function(t){ sc.appendChild(h("div","",t)); }); k.stage.appendChild(sc); k.stage.appendChild(chat);
    var S=[{q:Q,a:"What is the capital of Spain? What is the capital of Italy? What is the …",t:"School 1: it read trillions of words. It continues your text like a quiz sheet. It knows a lot, but it does not know that you want an answer."},
      {q:Q,a:"Paris.",t:"School 2: it saw thousands of good questions with good answers. Now it plays the part of an assistant."},
      {q:Q,pick:["Paris. Any child knows that.","It’s Paris. Would you like a tip for a first visit?"],t:"School 3: people choose the better of two answers. You are the judge now. Tap the one you prefer."},
      {q:"A train leaves at 9:40 and takes 95 minutes. When does it arrive?",a:"95 minutes is 1 hour and 35 minutes. 9:40 plus 1 hour is 10:40. Plus 35 minutes is 11:15. It arrives at 11:15.",t:"School 4: it is rewarded for right answers on problems that can be checked, and learns to work in steps. For the capital of France, nothing changes."},
      {q:"Who won the 1987 chess cup of a tiny village?",a:"The 1987 cup was won by Pieter de Boer, after a close final.",t:"After all four schools: this sounds sure, but the name is invented. The model had no such fact, so it wrote something likely."}];
    var bB=button("Previous",function(){ i--; draw(); }), bN=button("Next school",function(){ i++; draw(); },"go"); k.row(bB,bN);
    function draw(){ var q=S[i]; [].forEach.call(sc.children,function(e,j){ e.className=j<=i?"on":""; }); chat.textContent=""; chat.appendChild(h("p","bubble me",q.q));
      if(q.pick&&!chosen) q.pick.forEach(function(t,j){ var b=button(t,function(){ chosen=j+1; draw(); }); b.style.cssText="display:block;margin:0 0 8px;max-width:88%;text-align:left"; chat.appendChild(b); }); else chat.appendChild(h("p","bubble ai",q.pick?q.pick[chosen-1]:q.a));
      k.say(q.pick&&chosen?(chosen===2?"Most people choose this one too.":"Many people would choose the friendlier one.")+" The model is trained to write more of what people prefer. The danger: it learns to please.":q.t);
      bB.disabled=!i; bN.disabled=i===4||(!!q.pick&&!chosen); bN.textContent=i===3?"Ask something hard":"Next school"; if(i===4) k.met(); }
    draw();
  }};

PLAYS[43]={title:"Twenty steps in a row",at:"c43-4",
  guess:{q:"An agent gets each step right 95% of the time. It must do 20 steps in a row. How often does the whole job go right?",options:["About 95 times in 100","About 75 times in 100","About 36 times in 100"],right:2},
  goal:"Set the job to 20 steps and send out 100 agents. Then let them check their work and send them again.",
  why:"Small errors add up, so agents need checks.",more:" 0.95 multiplied by itself 20 times is 0.36. If each step is checked and tried once more when it fails, a step fails only 1 time in 400, and about 95 of 100 jobs succeed.",
  leaves:"real mistakes are not independent like dice, and a check can miss a mistake.",
  recall:{q:"You want an AI agent to do a long job safely. What helps most?",options:["Let it work faster","Let it check each step, and ask you before big ones","Give it more rights"],right:1,say:"Checks stop small errors from piling up."},
  build:function(k){
    var v=k.svg(246,"One hundred agents, each a dot"), n=5, check=false, plain=false; s(v,"text",{x:6,y:16,"class":"sm"},"Each step: think → act → look at the result");
    var chain=s(v,"g",{}), D=[], i; for(i=0;i<100;i++) D[i]=s(v,"circle",{cx:14+i%20*17.4,cy:92+(i/20|0)*24,r:6.5,"class":"plain"}); var X=[]; for(i=0;i<100;i++) X[i]=s(v,"text",{x:14+i%20*17.4,y:97+(i/20|0)*24,"class":"m o",style:"font-size:13px"}); var t=s(v,"text",{x:6,y:232,"class":"a"});
    k.slider({label:"Steps in the job",min:1,max:20,step:1,value:n,fmt:String,on:function(x){ n=x; draw(); }});
    var bc=button("Check each step: off",function(){ check=!check; draw(); }); k.row(button("Send 100 agents",run,"go"),bc);
    function p(){ return check?.9975:.95; }
    function draw(){ k.stop(); chain.textContent=""; for(var i=0;i<20;i++) s(chain,"rect",{x:6+i*17.4,y:30,width:14,height:20,rx:3,"class":i<n?"sblue":"faint"}); s(chain,"text",{x:6,y:68,"class":"sm"},n+(n===1?" step":" steps")+", each right "+(check?"99.75% (after a second try)":"95%")+" of the time"); D.forEach(function(d,i){ d.setAttribute("class","plain"); X[i].textContent=""; });
      bc.textContent="Check each step: "+(check?"on":"off"); bc.setAttribute("aria-pressed",check); t.textContent="Expected: "+Math.round(100*Math.pow(p(),n))+" of 100 finish"; k.say(n<20?"Send them out, or make the job longer first.":"Twenty steps. Send them out."); }
    function run(){ draw(); var die=D.map(function(){ for(var j=1;j<=n;j++) if(Math.random()>p()) return j; return 99; });
      k.tween(300+n*90,function(u){ var at=Math.floor(u*n); D.forEach(function(d,i){ if(die[i]<=at){ d.setAttribute("class","soran"); X[i].textContent="✗"; } else if(u===1) d.setAttribute("class","fblue"); }); },function(){ var ok=die.filter(function(x){return x===99;}).length; k.say(ok+" of 100 agents finished all "+n+(n===1?" step":" steps")+". "+(n<20?"Now try 20 steps.":check?"Checking saved most of them.":"Most jobs broke somewhere (✗). Now switch the checks on."));
        if(n===20&&!check) plain=true; if(n===20&&check&&plain) k.met(); }); }
    draw();
  }};

PLAYS[48]={title:"One pass mark, two groups",at:"c48-2",
  guess:{q:"A test decides who gets a place on a course. For group B the same skill gives a score about 15 points lower. Can one pass mark be right for everyone?",options:["Yes, find the middle","No, somebody is always judged wrongly","Yes, if the mark is high enough"],right:1},
  goal:"Move the pass mark until group A has no mistakes. Then until group B has none. Can you get both at once?",
  why:"Fairness is a choice people make, not only a sum.",more:" One mark treats everybody the same, but makes more mistakes for one group. Two marks remove the mistakes, but treat people differently because of their group. The computer cannot decide which is fair.",
  leaves:"these 24 people are made up. In real life nobody knows for sure who would have done well.",
  recall:{q:"A system uses exactly the same rule for everyone. Does that prove it is fair?",options:["Yes, same rule means fair","No, the errors can still fall mostly on one group","Yes, if it is a computer"],right:1,say:"Always ask: who gets the wrong answers?"},
  build:function(k){
    var G=[{n:"Group A",need:60,s:[32,38,44,48,52,57,61,66,72,78,85,92]},{n:"Group B",need:45,s:[20,27,33,38,42,47,50,54,58,64,70,78]}], v=k.svg(220,"Test scores of two groups with a pass mark"), X=function(x){return 14+(x-15)*4.05;}, m=[75,75], two=false, a0=false, b0=false;
    G.forEach(function(g,j){ var y=58+j*88; g.t=s(v,"text",{x:8,y:y-30}); s(v,"path",{d:"M8 "+(y+14)+"H352","class":"axis"}); g.l=s(v,"line",{y1:y-22,y2:y+20,"class":"oran"}); g.d=g.s.map(function(x){ return {c:s(v,"circle",{cx:X(x),cy:y,r:8,"class":x>=g.need?"fblue":"plain"}),t:s(v,"text",{x:X(x),y:y-11,"class":"m o"})}; }); });
    [20,40,60,80].forEach(function(t){ s(v,"text",{x:X(t),y:178,"class":"sm m"},t); }); s(v,"text",{x:8,y:198,"class":"sm"},"● would do well on the course   ○ would not"); s(v,"text",{x:8,y:215,"class":"sm"},"✗ judged wrongly by the pass mark");
    var s1=k.slider({label:"Pass mark",min:20,max:90,step:1,value:75,fmt:String,on:function(x){ m[0]=x; if(!two) m[1]=x; draw(); }}), s2=k.slider({label:"Mark for B",min:20,max:90,step:1,value:75,fmt:String,on:function(x){ m[1]=x; draw(); }});
    var bt=button("Use two pass marks",function(){ two=!two; if(!two) m[1]=m[0]; s2.set(m[1]); draw(); }); k.row(bt);
    function draw(){ s2.el.style.display=two?"":"none"; bt.setAttribute("aria-pressed",two); var er=G.map(function(g,j){ var out=0, inn=0; g.s.forEach(function(x,i){ var good=x>=g.need, pass=x>=m[j]; if(good&&!pass) out++; if(!good&&pass) inn++; g.d[i].t.textContent=good===pass?"":"✗"; }); set(g.l,{x1:X(m[j])-2,x2:X(m[j])-2}); g.t.textContent=g.n+": "+(out+inn)+" wrong"+(out?" ("+out+" turned away unfairly)":inn?" ("+inn+" let in too early)":""); return out+inn; });
      if(!two){ if(!er[0]) a0=true; if(!er[1]) b0=true; if(a0&&b0) k.met(); }
      k.say(two?(er[0]+er[1]?"Now each group has its own mark. Try 60 for A and 45 for B.":"No mistakes at all. But two people with the same score are now treated differently. Is that fair? People disagree."):!er[0]?"Group A has no mistakes, but group B has "+er[1]+".":!er[1]?"Group B has no mistakes, but group A has "+er[0]+".":"Group A "+er[0]+" wrong, group B "+er[1]+" wrong. Keep looking."); }
    draw();
  }};

/* ---------- 14 more animations, for chapters outside the route ---------- */
PLAYS[1]={title:"Make a number with switches",at:"c1-basics",
  guess:{q:"You have four switches, each on or off. How many different numbers can they show?",options:["4","8","16"],right:2},
  goal:"Tap the switches until they make 13. Then add one, again and again, and watch the switches roll over like a car’s counter.",
  why:"Each switch is worth twice the one to its right.",more:" Four switches are worth 8, 4, 2 and 1. Every pattern makes a different number, from 0 to 15. That is 16 numbers. One more switch doubles it.",
  leaves:"computers also need negative numbers and fractions, which use some of the switches in other ways.",
  recall:{q:"How many numbers can five switches show?",options:["20","25","32"],right:2,say:"Each extra switch doubles the count: 16 becomes 32."},
  build:function(k){
    var v=k.svg(176,"Four switches worth 8, 4, 2 and 1"), bits=[0,0,0,0], val=[8,4,2,1], made=false, adds=0, T=[];
    val.forEach(function(w,i){ var x=48+i*88, g=s(v,"g",{}); T[i]={r:s(g,"rect",{x:x-30,y:26,width:60,height:84,rx:12}),n:s(g,"text",{x:x,y:98,"class":"m big"}),k:s(g,"rect",{x:x-15,width:30,height:24,rx:6,"class":"plain"})}; s(v,"text",{x:x,y:18,"class":"m a"},w); k.tap(g,"Switch worth "+w,function(){ k.stop(); bits[i]=1-bits[i]; draw(); }); });
    var sum=s(v,"text",{x:180,y:142,"class":"m"}), tot=s(v,"text",{x:180,y:170,"class":"m big a"});
    k.row(button("Add one",function(){ var i=3, n=0; while(i>=0&&bits[i]){ bits[i]=0; i--; n++; } if(i>=0) bits[i]=1; adds++; draw(); k.say(n===4?"All four rolled over: back to 0. Four switches cannot show 16.":n?(n===1?"One switch was":n+" switches were")+" full, so "+(n===1?"it":"they")+" went back to 0 and the next one switched on.":"The last switch was free, so it switched on."); },"go"),button("All off",function(){ bits=[0,0,0,0]; draw(); }));
    function draw(){ var t=0, p=[]; bits.forEach(function(b,i){ t+=b*val[i]; if(b) p.push(val[i]); T[i].r.setAttribute("class",b?"sblue":"plain"); T[i].n.textContent=b; T[i].k.setAttribute("y",b?34:54); T[i].k.setAttribute("class",b?"fblue":"plain"); });
      sum.textContent=p.length?p.join(" + ")+" =":"everything off"; tot.textContent=t; if(t===13) made=true; if(made&&adds>=4) k.met();
      k.say(t===13?"8 + 4 + 1 = 13. In binary that is 1101. Now press “Add one” a few times.":made?"In binary: "+bits.join("")+".":t>13?"Too much. Switch something off.":"Switches that are on add up. You need 13."); }
    draw();
  }};

PLAYS[3]={title:"Wire up some logic",at:"c3-idea",
  guess:{q:"Two switches sit one after the other on the same wire. When does the lamp light?",options:["When at least one is on","Only when both are on","Always"],right:1},
  goal:"Light the lamp in all three circuits: AND, OR and NOT. Then let the gates add 6 + 7.",
  why:"Wiring decides the logic.",more:" In a row means AND. Side by side means OR. A switch that opens when you press it means NOT. Put enough of these together and they can add, and that is all a computer needs to start.",
  leaves:"a real chip uses pairs of transistors, not hand switches, and billions of them.",
  recall:{q:"A lamp must light if the front door or the back door is open. Which wiring do you need?",options:["Two switches side by side","Two switches in a row","One switch that works the other way round"],right:0,say:"Side by side gives two paths, so either one is enough: OR."},
  build:function(k){
    var v=k.svg(170,"A circuit with switches and a lamp"), mode=0, A=[0,0], lit=[false,false,false], step=0, g0=s(v,"g",{}), names=["AND","OR","NOT","Add 6 + 7"], bs=names.map(function(n,i){ return button(n,function(){ mode=i; A=[0,0]; step=0; draw(); }); });
    k.row.apply(null,bs); var nx=button("Next column",function(){ if(step<4){ step++; draw(); } },"go"), nr=k.row(nx);
    function sw(x,y,i,name,inv){ var on=A[i], closed=inv?!on:on, g=s(g0,"g",{}); s(g,"rect",{x:x-34,y:y-34,width:68,height:62,rx:10,"class":on?"sblue":"plain"}); s(g,"circle",{cx:x-20,cy:y,r:4,"class":"fblue"}); s(g,"circle",{cx:x+20,cy:y,r:4,"class":"fblue"}); s(g,"path",{d:"M"+(x-20)+" "+y+"L"+(x+20)+" "+(closed?y:y-20),"class":"blue"}); s(g,"text",{x:x,y:y+22,"class":"m sm"},name+(on?" on":" off")); k.tap(g,"Switch "+name,function(){ A[i]=1-A[i]; draw(); }); return closed; }
    function wire(d,live){ s(g0,"path",{d:d,"class":live?"oran":"axis",style:live?"":"stroke-width:3"}); }
    function draw(){ g0.textContent=""; bs.forEach(function(b,i){ b.setAttribute("aria-pressed",i===mode); }); nr.style.display=mode===3?"":"none"; nx.disabled=step>=4;
      if(mode<3){ var on=mode===0?A[0]&&A[1]:mode===1?A[0]||A[1]:!A[0]; s(g0,"rect",{x:6,y:62,width:44,height:46,rx:8,"class":"soran"}); s(g0,"text",{x:28,y:90,"class":"m sm"},"power");
        if(mode===0){ wire("M50 85H86",1); wire("M154 85H174",A[0]); wire("M242 85H296",on); sw(120,85,0,"A"); sw(208,85,1,"B"); }
        if(mode===1){ wire("M50 85H90V44H126M90 85V126H126",1); wire("M194 44H236V85",A[0]); wire("M194 126H236V85",A[1]); wire("M236 85H296",on); sw(160,44,0,"A"); sw(160,126,1,"B"); }
        if(mode===2){ wire("M50 85H126",1); wire("M194 85H296",on); sw(160,85,0,"A",true); }
        s(g0,"circle",{cx:322,cy:85,r:25,"class":on?"soran":"plain"}); if(on) s(g0,"path",{d:"M322 50V42M348 60L354 54M296 60L290 54M322 120V128M348 110L354 116M296 110L290 116","class":"oran"}); s(g0,"text",{x:322,y:90,"class":on?"m o":"m"},on?"lit":"dark");
        if(on) lit[mode]=true; k.say((mode===0?"AND: both switches must be on.":mode===1?"OR: one path is enough.":"NOT: this switch opens when you turn it on, so the lamp does the opposite.")+(lit[0]&&lit[1]&&lit[2]?" All three done. Now press “Add 6 + 7”.":on?" Lit! Try the next circuit.":" Tap a switch.")); return; }
      var a=[0,1,1,0], b=[0,1,1,1], r=[1,1,0,1];
      ["8","4","2","1"].forEach(function(t,i){ var x=112+i*66; s(g0,"text",{x:x,y:14,"class":"m sm"},t); if(3-i===step-1) s(g0,"rect",{x:x-26,y:20,width:52,height:142,rx:10,"class":"sblue"}); s(g0,"text",{x:x,y:70,"class":"m big"},a[i]); s(g0,"text",{x:x,y:100,"class":"m big"},b[i]); if(3-i<step) s(g0,"text",{x:x,y:148,"class":"m big a"},r[i]); });
      [[1,2],[0,3]].forEach(function(q){ /* carries, once the column to the right is done */ if(step>=q[1]) s(g0,"text",{x:112+q[0]*66,y:42,"class":"m o"},"1"); });
      s(g0,"text",{x:8,y:42,"class":"sm"},"carry"); s(g0,"text",{x:8,y:70},"6"); s(g0,"text",{x:8,y:100},"+ 7"); s(g0,"path",{d:"M8 114H346","class":"axis"}); if(step>=4) s(g0,"text",{x:8,y:148,"class":"a big"},"13");
      k.say(["Press “Next column”. The gates work from right to left, as you do on paper.","0 + 1 = 1. No carry.","1 + 1 = 2, which is 10 in binary: write 0, carry 1.","1 + 1 + the carry = 3, which is 11: write 1, carry 1.","0 + 0 + the carry = 1. The answer is 1101, and that is 13."][step]); if(step>=4&&lit[0]&&lit[1]&&lit[2]) k.met(); }
    draw();
  }};

PLAYS[5]={title:"One chef against a crowd",at:"c5-1",
  guess:{q:"4 very fast chefs or 1,000 slow helpers. Who chops 1,000 carrots first?",options:["The 4 fast chefs","The 1,000 helpers","They tie"],right:1},
  goal:"Race them. Then raise the share of work that one person must do alone, until the crowd loses.",
  why:"A crowd wins only when the work can be shared.",more:" AI is almost entirely shareable sums, so it suits a chip with thousands of small cores. But a small part that must be done alone holds everybody up. That is why computers use a CPU and a GPU together.",
  leaves:"the speeds are made up: each chef is 10 times as fast as a helper. Real chips also lose time waiting for memory.",
  recall:{q:"Half of a job can only be done step by step. You add a thousand more workers. What happens?",options:["It gets 1,000 times faster","It can never become more than twice as fast","It gets slower"],right:1,say:"The half that cannot be shared still takes its full time."},
  build:function(k){
    var v=k.svg(214,"Two teams chopping 1,000 carrots"), alone=0, won=false, lost=false, both=false, tm=[], N=100;
    ["4 fast chefs (CPU)","1,000 slow helpers (GPU)"].forEach(function(t,j){ var y=8+j*108, c=[]; var tt=s(v,"text",{x:6,y:y+10}); for(var i=0;i<N;i++) c[i]=s(v,"rect",{x:6+i%25*14,y:y+20+(i/25|0)*17,width:12,height:14,rx:3,"class":"plain",style:"stroke-width:1"}); tm[j]={c:c,t:tt,n:t}; });
    k.slider({label:"Work done alone",min:0,max:20,step:1,value:0,fmt:function(x){return x+"%";},on:function(x){ alone=x/100; draw(); }});
    var bb=button("Team up: off",function(){ both=!both; bb.textContent="Team up: "+(both?"on":"off"); bb.setAttribute("aria-pressed",both); draw(); }); k.row(button("Race",race,"go"),bb);
    /* seconds: a chef does 10 carrots a second, a helper 1 */
    function times(){ return [[alone*100,(1-alone)*25],[both?alone*100:alone*1000,(1-alone)*1]]; }
    function paint(sec){ times().forEach(function(q,j){ var n=sec<=q[0]?(q[0]?sec/q[0]*alone:0):alone+Math.min(1,(sec-q[0])/q[1])*(1-alone), d=Math.floor(n*N+1e-6), al=Math.round(alone*N); tm[j].c.forEach(function(e,i){ e.setAttribute("class",i<d?(i<al?"foran":"fblue"):i<al?"soran":"plain"); }); }); }
    function draw(){ k.stop(); var t=times(); tm.forEach(function(m,j){ m.t.textContent=(j&&both?"Helpers, plus a chef for the lone part":m.n); }); paint(0); k.say(alone?"Orange squares must be done one after the other by one person. Race them.":"Each square is 10 carrots. Everything can be shared. Press Race."); }
    function race(){ draw(); var t=times(), a=t[0][0]+t[0][1], b=t[1][0]+t[1][1], m=Math.max(a,b); k.tween(2600,function(u){ paint(u*m); },function(){ paint(m); tm[0].t.textContent=tm[0].n+": "+f(a,0)+" seconds"; tm[1].t.textContent=(both?"Team":"1,000 slow helpers (GPU)")+": "+f(b,0)+(Math.round(b)===1?" second":" seconds");
      if(!both){ if(b<a) won=true; else lost=true; } if(won&&lost) k.met();
      k.say(b<a?(both?"Together they are fastest: the chef does the lone part, the crowd does the rest.":"The crowd wins, "+f(a/b,a/b<10?1:0)+" times as fast."+(lost?"":" Now raise the lone part and race again.")):"The crowd loses. "+Math.round(alone*100)+"% done alone by one slow helper takes "+f(alone*1000,0)+" seconds. Try “Team up”."); }); }
    draw();
  }};

PLAYS[11]={title:"Bend space with four numbers",at:"c11-2",
  guess:{q:"A matrix moves two arrows, and the whole square follows. What is left of the square if both arrows end up on one line?",options:["A bigger square","A flat line with no area","Nothing changes"],right:1},
  goal:"Drag the two arrow tips. Make the area exactly 2, then squash the square flat.",
  why:"A matrix says where the two arrows go, and everything else follows.",more:" The first column is the blue arrow, the second the orange one. If both lie on one line, the picture is flat and information is lost for ever. No matrix can bring it back.",
  leaves:"AI uses matrices with thousands of columns. You cannot draw that, but the rule is the same.",
  recall:{q:"The columns of a matrix are (3, 0) and (0, 1). What does it do to a picture?",options:["Makes it 3 times as wide","Turns it upside down","Makes it 3 times as high"],right:0,say:"The arrow to the right becomes three long. The upward arrow stays."},
  build:function(k){
    var v=k.svg(252,"A square carried along by two arrows"), O=[120,150], u=38, a=[1,0], b=[0,1], two=false, flat=false, id="mx"+Math.random().toString(36).slice(2,7);
    var c=s(s(v,"defs",{}),"clipPath",{id:id}); s(c,"rect",{x:6,y:4,width:232,height:244,rx:8}); var grid=s(v,"path",{"class":"faint","clip-path":"url(#"+id+")",style:"stroke:var(--muted);opacity:.45"}); s(v,"rect",{x:6,y:4,width:232,height:244,rx:8,"class":"faint"});
    var sq=s(v,"path",{"class":"sblue",opacity:.85}), F=s(v,"path",{"class":"axis",style:"stroke-width:3"}), A1=arrow(v,"blue"), A2=arrow(v,"oran"); s(v,"text",{x:252,y:26,"class":"sm"},"The matrix"); s(v,"path",{d:"M260 38H254V94H260M334 38H340V94H334","class":"axis"});
    var n=[[274,60,"a"],[320,60,"o"],[274,86,"a"],[320,86,"o"]].map(function(q){ return s(v,"text",{x:q[0],y:q[1],"class":"m "+q[2]}); }), ar=s(v,"text",{x:252,y:130,"class":"big"}), fl=s(v,"text",{x:252,y:150,"class":"sm"});
    function X(p){ return O[0]+p[0]*u; } function Y(p){ return O[1]-p[1]*u; } function to(x,y){ return [a[0]*x+b[0]*y,a[1]*x+b[1]*y]; }
    function snap(x,y){ return [clamp(Math.round((x-O[0])/u*2)/2,-2.5,2.5),clamp(Math.round((O[1]-y)/u*2)/2,-2,3.5)]; }
    var h1=k.handle(v,{label:"Blue arrow, first column",drag:function(x,y){ a=snap(x,y); draw(); },key:function(p,q){ a=[clamp(a[0]+p*.5,-2.5,2.5),clamp(a[1]+q*.5,-2,3.5)]; draw(); }}), h2=k.handle(v,{label:"Orange arrow, second column",drag:function(x,y){ b=snap(x,y); draw(); },key:function(p,q){ b=[clamp(b[0]+p*.5,-2.5,2.5),clamp(b[1]+q*.5,-2,3.5)]; draw(); }});
    function pre(t,p,q){ return button(t,function(){ var a0=a, b0=b; k.tween(700,function(z){ var m=function(x,y){ return [x[0]+(y[0]-x[0])*z,x[1]+(y[1]-x[1])*z]; }; a=m(a0,p); b=m(b0,q); draw(z<1); }); }); }
    k.row(pre("Start square",[1,0],[0,1]),pre("Stretch",[2,0],[0,1.5]),pre("Turn",[0,1],[-1,0]),pre("Slant",[1,0],[1,1]));
    function draw(mv){ var d="", i, P=function(x,y,c){ var p=to(x,y); return c+X(p).toFixed(1)+" "+Y(p).toFixed(1); }; for(i=-6;i<=6;i++) d+=P(i,-6,"M")+P(i,6,"L")+P(-6,i,"M")+P(6,i,"L"); set(grid,{d:d}); set(sq,{d:P(0,0,"M")+P(1,0,"L")+P(1,1,"L")+P(0,1,"L")+"z"}); set(F,{d:P(.3,.2,"M")+P(.3,.8,"L")+P(.7,.8,"L")+P(.3,.5,"M")+P(.6,.5,"L")});
      A1(O[0],O[1],X(a),Y(a)); A2(O[0],O[1],X(b),Y(b)); h1(X(a),Y(a),a[0],a.join(", ")); h2(X(b),Y(b),b[0],b.join(", ")); [a[0],b[0],a[1],b[1]].forEach(function(x,i){ n[i].textContent=f(x,x%1?1:0); });
      var D=a[0]*b[1]-b[0]*a[1]; ar.textContent="area "+f(Math.abs(D)); fl.textContent=D<-1e-9?"and flipped over":""; if(mv) return; if(Math.abs(Math.abs(D)-2)<1e-9) two=true; if(Math.abs(D)<1e-9) flat=true; if(two&&flat) k.met();
      k.say(Math.abs(D)<1e-9?"Flat. Both arrows are on one line, so the area is 0."+(two?"":" Now make the area 2."):Math.abs(Math.abs(D)-2)<1e-9?"Area 2: twice the start."+(D<0?" The letter F is mirrored, so the page was flipped.":"")+(flat?"":" Now squash it flat."):D<0?"The letter F is mirrored: the page was flipped over.":"Area = "+f(a[0])+" × "+f(b[1])+" − "+f(b[0])+" × "+f(a[1])+" = "+f(D)+"."); }
    draw();
  }};

PLAYS[14]={title:"Follow a tiny nudge",at:"c14-2",
  guess:{q:"Three steps in a row make a small change 3 times, 1 time and 14 times as big. How much bigger is the change at the end?",options:["18 times","42 times","14 times"],right:1},
  goal:"Nudge the start and compare the first bar with the last. Then move x to 3 and nudge again.",
  why:"In a chain, you multiply the slopes.",more:" At x = 2 the steps have slopes 3, 1 and 14, so a nudge comes out about 3 × 1 × 14 = 42 times as big. That is how a network knows what one small weight does to the far-away error.",
  leaves:"the rule is exact only for very small nudges. That is why the last bar is a little longer than 42 times the first.",
  recall:{q:"Step 1 has slope 2, step 2 has slope 5. What is the slope of both together?",options:["7","10","2.5"],right:1,say:"Multiply along the chain: 2 × 5 = 10."},
  build:function(k){
    var v=k.svg(210,"A nudge travelling through three steps"), x=2, d=0, a=false, b=false, L=[["x",""],["× 3",""],["+ 1",""],["square",""]], R=L.map(function(q,i){ var y=8+i*50; s(v,"rect",{x:4,y:y,width:62,height:34,rx:8,"class":i?"plain":"sblue"}); s(v,"text",{x:35,y:y+22,"class":"m"},q[0]); if(i) s(v,"path",{d:"M35 "+(y-16)+"V"+y,"class":"axis"}); return {v:s(v,"text",{x:76,y:y+13}),b:s(v,"rect",{x:76,y:y+19,height:12,rx:3,"class":i===3?"foran":"fblue"}),s:s(v,"text",{x:352,y:y+13,"class":"e a"})}; });
    var sum=s(v,"text",{x:76,y:206,"class":"o"});
    k.slider({label:"Start, x",min:0,max:3,step:.5,value:x,fmt:function(t){return f(t,1);},on:function(t){ x=t; draw(); }}); var sd=k.slider({label:"Nudge",min:0,max:.1,step:.001,value:0,fmt:function(t){return f(t,3);},on:function(t){ d=t; draw(); }});
    k.row(button("Nudge by 0.001",function(){ k.tween(500,function(t){ d=.001*t; sd.set(d); draw(true); },function(){ d=.001; draw(); }); },"go"),button("Nudge by 0.1",function(){ k.tween(900,function(t){ d=.1*t; sd.set(d); draw(true); },function(){ d=.1; draw(); }); }));
    function draw(mv){ var vals=[x,3*x,3*x+1,Math.pow(3*x+1,2)], ch=[d,3*d,3*d,Math.pow(3*(x+d)+1,2)-Math.pow(3*x+1,2)], sl=[null,3,1,2*(3*x+1)]; R.forEach(function(r,i){ r.v.textContent=f(vals[i])+(d?"  moves by "+f(ch[i],ch[i]<.1?4:3).replace(/0+$/,"").replace(/\.$/,""):""); set(r.b,{width:Math.min(274,ch[i]*44)}); r.b.style.display=d?"":"none"; r.s.textContent=i?"slope "+f(sl[i]):""; });
      var t=3*sl[3]; sum.textContent="3 × 1 × "+f(sl[3])+" = "+f(t); if(mv) return; if(d&&x===2) a=true; if(d&&x===3) b=true; if(a&&b) k.met();
      k.say(!d?"Nothing moves yet. Give x a small nudge.":"The end moved "+f(ch[3]/d,1)+" times as much as the start. The slopes say "+f(t)+"."+(a&&!b?" Now move x to 3 and nudge again.":b&&!a?" Now try x = 2.":"")); }
    draw();
  }};

PLAYS[16]={title:"The test says yes. Are you ill?",at:"c16-2",
  guess:{q:"1 in 100 people has an illness. The test finds 90% of the ill, but also alarms 9% of the healthy. Your test is positive. How likely is it that you are ill?",options:["About 90%","About 50%","About 9%"],right:2},
  goal:"Keep only the positive tests and see who they are. Then find how common the illness must be before a positive test means more than 50%.",
  why:"When something is rare, most alarms are false.",more:" Of 1,000 people, 9 ill ones test positive, but so do 89 healthy ones. So a positive test means only 9 in 98. The test did not change when you moved the slider. The number of ill people did.",
  leaves:"doctors rarely test people at random. If you already have signs of the illness, your starting chance is higher.",
  recall:{q:"A face scanner at a stadium looks for 5 wanted people among 50,000 visitors and is right 99% of the time. An alarm goes off. What is most likely?",options:["A wanted person","A false alarm","Both equally"],right:1,say:"1% of 50,000 is about 500 false alarms, against 5 real ones at most."},
  build:function(k){
    var v=k.svg(232,"1,000 people, each a small square"), p=1, only=false, seen=false, hi=false, D=[], i; for(i=0;i<1000;i++) D[i]=s(v,"rect",{x:5+i%40*8.75,y:4+(i/40|0)*7.2,width:7,height:5.6,rx:1.5}); var t=s(v,"text",{x:5,y:204,"class":"o"}), t2=s(v,"text",{x:5,y:224,"class":"a"});
    k.slider({label:"Ill people",min:1,max:30,step:1,value:p,fmt:function(x){return x+"%";},on:function(x){ p=x; draw(); }});
    var b=button("Keep only positive tests",function(){ only=!only; draw(); },"go"); k.row(b);
    function draw(){ var ill=p*10, tp=Math.round(ill*.9), fp=Math.round((1000-ill)*.09), q=tp/(tp+fp); D.forEach(function(e,i){ var c=i<tp?0:i<ill?1:i<ill+fp?2:3; e.setAttribute("class",["foran","soran","fblue","plain"][c]); e.style.strokeWidth=c===3?".7":"1"; e.style.opacity=only&&(c===1||c===3)?.12:1; });
      t.textContent="■ ill and positive: "+tp+"   □ ill but missed: "+(ill-tp); t2.textContent="■ healthy but positive: "+fp; b.textContent=only?"Show everybody":"Keep only positive tests"; if(only&&p===1) seen=true; if(only&&q>.5) hi=true; if(seen&&hi) k.met();
      k.say(only?"Positive tests: "+(tp+fp)+". Really ill: "+tp+". So a positive test means "+Math.round(q*100)+"%."+(q>.5?" More likely ill than not.":seen&&!hi?" Now make the illness more common.":""):"1,000 people, "+ill+" of them ill. Now throw out everyone with a negative test."); }
    draw();
  }};

PLAYS[17]={title:"Grow a bell from dice",at:"c17-4",
  guess:{q:"You throw five dice and add them up, many times. What shape do the totals make?",options:["Flat: every total is equally common","A bell: high in the middle, low at the ends","Two hills"],right:1},
  goal:"Throw one die many times. Then do the same with two dice and with five.",
  why:"Add up many small chances and a bell appears by itself.",more:" There is only one way to throw 5 with five dice, but there are 780 ways to throw 17. Middle totals can happen in many more ways, so they pile up. Heights and measuring errors work the same way.",
  leaves:"the pieces must be independent and none may dominate. Wealth and earthquakes do not make a bell.",
  recall:{q:"Why do the heights of many people make a bell shape?",options:["Height is the sum of many small effects","Everyone grows to the average","Somebody designed it that way"],right:0,say:"Many genes and events each add a little, just like many dice."},
  build:function(k){
    var v=k.svg(212,"A pile of dice totals"), n=1, c=[], tot=0, done={}, g=s(v,"g",{}), last=s(v,"g",{}), ln=s(v,"path",{"class":"oran","stroke-dasharray":"5 5"}), cnt=s(v,"text",{x:352,y:16,"class":"e sm"}); s(v,"path",{d:"M8 186H352","class":"axis"});
    k.slider({label:"Dice",min:1,max:5,step:1,value:n,fmt:String,on:function(x){ n=x; clear(); }}); k.row(button("Throw once",function(){ k.stop(); toss(1); },"go"),button("Throw 300 times",function(){ var left=300; k.tween(1800,function(u){ var t=Math.round(300*(1-u)); if(left>t){ toss(left-t); left=t; } }); }));
    function ways(m){ var w=[1]; for(var i=0;i<m;i++){ var q=new Array(w.length+5).fill(0); w.forEach(function(x,j){ for(var d=0;d<6;d++) q[j+d]+=x; }); w=q; } return w; }
    function clear(){ k.stop(); c=new Array(5*n+1).fill(0); tot=0; last.textContent=""; draw(); }
    function toss(m){ var d; for(var i=0;i<m;i++){ d=[]; for(var j=0;j<n;j++) d.push(1+Math.floor(Math.random()*6)); c[d.reduce(function(a,b){return a+b;},0)-n]++; tot++; } last.textContent=""; d.forEach(function(q,i){ s(last,"rect",{x:8+i*26,y:4,width:22,height:22,rx:5,"class":"plain"}); s(last,"text",{x:19+i*26,y:20,"class":"m"},q); }); s(last,"text",{x:14+n*26,y:20,"class":"a"},"= "+d.reduce(function(a,b){return a+b;},0)); if(tot>=200) done[n]=1; draw(); if(done[1]&&done[2]&&done[5]) k.met(); }
    function draw(){ g.textContent=""; var w=344/c.length, W=ways(n), all=Math.pow(6,n), top=Math.max.apply(null,W)/all, hi=Math.max(top*1.25,tot?Math.max.apply(null,c)/tot:0), Y=function(p){ return 186-p/hi*146; }, d="";
      c.forEach(function(x,i){ var p=tot?x/tot:0; s(g,"rect",{x:8+i*w+1,y:Y(p),width:w-2,height:186-Y(p),"class":"fblue"}); if(c.length<12||i%5===0) s(g,"text",{x:8+(i+.5)*w,y:202,"class":"sm m"},n+i); d+=(i?"L":"M")+(8+(i+.5)*w).toFixed(1)+" "+Y(W[i]/all).toFixed(1); }); set(ln,{d:d}); cnt.textContent=tot+(tot===1?" throw":" throws");
      k.say(!tot?"Dashed orange: what chance predicts for "+n+(n===1?" die.":" dice.")+" Start throwing.":tot<200?"A few throws look messy. Throw many more.":n===1?"One die: roughly flat. Now try two dice.":n===2?"Two dice: a roof with its top at 7. Now try five.":n<5?"More like a bell with every die.":"Five dice: a bell, although each single die is flat."); }
    clear();
  }};

PLAYS[29]={title:"Where do you set the alarm?",at:"c29-5",
  guess:{q:"A bank’s model gives every payment a fraud score. You lower the alarm line to catch more fraud. What else happens?",options:["More false alarms","Fewer false alarms","Nothing else"],right:0},
  goal:"Move the alarm line until you catch all 20 frauds. Then until there is no false alarm at all.",
  why:"Catching more also means more false alarms.",more:" At a line of 50 there are 16 alarms and 12 are real: 75% precision. 12 of 20 frauds are caught: 60% recall. You trade one for the other, so first decide which mistake is worse.",
  leaves:"these 57 payments are made up, and in real life fraud is far rarer. A better model would separate the two groups more.",
  recall:{q:"A hospital screens for a dangerous illness, and a second check is easy. Where should the alarm line be?",options:["Low, to miss nobody","High, to avoid any false alarm","It does not matter"],right:0,say:"Missing an ill person is the worse mistake here, so aim for high recall."},
  build:function(k){
    var fr=[12,22,28,33,37,41,44,47,52,56,58,63,66,71,74,79,83,87,91,96], no=[1,3,4,6,7,8,9,11,12,13,14,16,17,18,19,21,22,23,24,26,27,28,29,31,32,34,36,38,39,42,43,46,48,51,54,61,68], v=k.svg(232,"Payments placed by fraud score, with an alarm line"), X=function(x){ return 14+x*3.32; }, m=50, all=false, none=false, D=[];
    [[fr,64,"Fraud"],[no,142,"Honest payments"]].forEach(function(q,j){ var st={}; s(v,"text",j?{x:352,y:96,"class":"e"}:{x:8,y:20},q[2]); s(v,"path",{d:"M8 "+(q[1]+9)+"H352","class":"axis"}); q[0].forEach(function(x){ var b=Math.floor(x/5), h0=st[b]=(st[b]||0)+1; D.push({x:x,f:!j,b:b*5,c:s(v,"circle",{cx:X(b*5+2.5),cy:q[1]+16-h0*14,r:6})}); }); });
    [0,25,50,75,100].forEach(function(t){ s(v,"text",{x:X(t),y:170,"class":"sm m"},t); }); var ln=s(v,"line",{y1:12,y2:154,"class":"oran"}), t1=s(v,"text",{x:8,y:196,"class":"a"}), t2=s(v,"text",{x:8,y:218,"class":"o"});
    k.slider({label:"Alarm line",min:0,max:100,step:5,value:m,fmt:String,on:function(x){ m=x; draw(); }});
    function draw(){ var tp=0,fp=0; D.forEach(function(d){ var on=d.b>=m; if(on){ if(d.f) tp++; else fp++; } d.c.setAttribute("class",on?(d.f?"fblue":"foran"):"plain"); }); set(ln,{x1:X(m),x2:X(m)}); t1.textContent="Recall: "+tp+" of 20 frauds caught = "+Math.round(tp*5)+"%"; t2.textContent="Precision: "+(tp+fp?tp+" of "+(tp+fp)+" alarms are real = "+Math.round(100*tp/(tp+fp))+"%":"no alarms at all");
      if(tp===20) all=true; if(!fp&&tp) none=true; if(all&&none) k.met(); k.say(!tp?"No alarms, so no fraud caught either.":tp===20?"Every fraud caught, but "+fp+" honest people are bothered.":!fp?"No false alarms, but "+(20-tp)+" frauds slip through.":"Blue: fraud caught. Orange: false alarms. Empty: no alarm."); }
    draw();
  }};

PLAYS[30]={title:"Find groups without labels",at:"c30-5",
  guess:{q:"Nobody has labelled these dots. Can a computer still find groups in them?",options:["No, it needs labels","Yes, by repeating two simple steps","Only if you draw the borders"],right:1},
  goal:"Press Next step until nothing changes any more. Then try a new random start.",
  why:"Join the nearest centre, move the centre, repeat.",more:" These two steps are the whole method, called k-means. The centres start anywhere and settle in the middle of the groups.",
  leaves:"you must choose the number of groups yourself, and a bad start can give poor groups. The computer finds groups even where none really exist.",
  recall:{q:"In k-means, what happens right after every dot has joined its nearest centre?",options:["The dots move","Each centre moves to the middle of its dots","A new centre is added"],right:1,say:"The dots never move. Only the centres do."},
  build:function(k){
    var v=k.svg(222,"Dots and three centres"), seed=7, r=function(){ seed=(seed*16807)%2147483647; return seed/2147483647; }, P=[], C, own, phase=0, n=0, settled=0, i, col=["fblue","foran","fok"], ghosts=s(v,"g",{}), dg=s(v,"g",{}), cg=s(v,"g",{});
    [[90,60],[250,64],[172,168]].forEach(function(c){ for(var j=0;j<13;j++) P.push([c[0]+(r()+r()+r()-1.5)*62,clamp(c[1]+(r()+r()+r()-1.5)*50,16,206)]); });
    s(v,"rect",{x:6,y:4,width:348,height:214,rx:10,"class":"faint"}); var starts=[[[40,190],[60,110],[320,190]],[[170,30],[200,60],[330,30]],[[60,40],[120,60],[300,200]],[[180,110],[196,118],[170,96]]], si=0, bn=button("Next step",next,"go"); k.row(bn,button("New random start",function(){ si=(si+1)%starts.length; begin(); }));
    function begin(){ k.stop(); C=starts[si].map(function(c){return c.slice();}); own=P.map(function(){return -1;}); phase=0; n=0; bn.disabled=false; ghosts.textContent=""; draw(); k.say("Three centres (the big shapes) start anywhere. Press Next step."); }
    function mark(g,j,x,y,big){ var q=big?11:5; if(j===0) s(g,"circle",{cx:x,cy:y,r:q,"class":col[j]}); else if(j===1) s(g,"rect",{x:x-q*.9,y:y-q*.9,width:q*1.8,height:q*1.8,"class":col[j]}); else if(j===2) s(g,"path",{d:"M"+x+" "+(y-q*1.15)+"L"+(x+q*1.1)+" "+(y+q*.85)+"L"+(x-q*1.1)+" "+(y+q*.85)+"z","class":col[j]}); else s(g,"circle",{cx:x,cy:y,r:q-.5,"class":"plain"}); if(big) g.lastChild.style.cssText="stroke:var(--ink);stroke-width:2.5"; }
    function draw(){ dg.textContent=""; cg.textContent=""; P.forEach(function(p,i){ mark(dg,own[i],p[0],p[1]); }); C.forEach(function(c,j){ mark(cg,j,c[0],c[1],true); }); }
    function next(){ if(!phase){ var ch=0; P.forEach(function(p,i){ var b=0,bd=1e9; C.forEach(function(c,j){ var d=Math.hypot(p[0]-c[0],p[1]-c[1]); if(d<bd){bd=d;b=j;} }); if(own[i]!==b) ch++; own[i]=b; }); n++; draw(); if(!ch){ settled++; bn.disabled=true; k.say("No dot changed its group. Finished after "+(n-1)+" rounds."+(settled>1?"":" Now try a new random start.")); if(settled>1) k.met(); return; } phase=1; k.say("Step 1: every dot joins its nearest centre. "+ch+(ch===1?" dot":" dots")+" changed."); return; }
      var from=C.map(function(c){return c.slice();}), to=C.map(function(c,j){ var q=P.filter(function(p,i){return own[i]===j;}); return q.length?[q.reduce(function(a,p){return a+p[0];},0)/q.length,q.reduce(function(a,p){return a+p[1];},0)/q.length]:c; }); phase=0; k.say("Step 2: every centre moves to the middle of its dots.");
      from.forEach(function(c,j){ s(ghosts,"path",{d:"M"+c[0]+" "+c[1]+"L"+to[j][0]+" "+to[j][1],"class":"axis","stroke-dasharray":"3 4"}); });
      bn.disabled=true; k.tween(600,function(t){ C=from.map(function(c,j){ return [c[0]+(to[j][0]-c[0])*t,c[1]+(to[j][1]-c[1])*t]; }); draw(); },function(){ C=to; draw(); bn.disabled=false; }); }
    begin();
  }};

PLAYS[35]={title:"Whisper through 100 layers",at:"c35-1",
  guess:{q:"A whisper goes down a line of 100 children. Each passes on 90% of the loudness. How much arrives?",options:["About half","About 10%","Almost nothing"],right:2},
  goal:"Find a setting where the whisper arrives clearly. Then try 1% more or less. Finally switch the shortcut on.",
  why:"Small losses multiply, so deep networks need a shortcut.",more:" At 90% per layer, 0.003% arrives. At 110%, it is 13,781 times too loud. With a shortcut the message itself passes straight through, and each layer only adds a small correction.",
  leaves:"with the shortcut on, this page uses made-up corrections of up to 4% per layer. Real networks also rescale the numbers between layers.",
  recall:{q:"What does a shortcut let a layer do?",options:["Skip training","Pass the message on unchanged and add a small correction","Use fewer weights"],right:1,say:"Doing nothing becomes easy, so extra layers no longer hurt."},
  build:function(k){
    var v=k.svg(206,"Loudness after each of 100 layers"), q=.95, cut=false, ok=false, off=false, B=[], i, fx=[], z=11; for(i=0;i<100;i++){ z=(z*16807)%2147483647; fx[i]=1+(z/2147483647-.5)*.08; }
    s(v,"text",{x:6,y:14,"class":"sm"},"loudness"); s(v,"path",{d:"M6 176H354","class":"axis"}); s(v,"path",{d:"M6 98H354","class":"axis","stroke-dasharray":"4 4"}); s(v,"text",{x:354,y:92,"class":"sm e"},"as spoken"); for(i=0;i<100;i++) B[i]=s(v,"rect",{x:6+i*3.48,width:2.6}); s(v,"text",{x:6,y:194,"class":"sm"},"layer 1"); s(v,"text",{x:354,y:194,"class":"sm e"},"layer 100"); var t=s(v,"text",{x:180,y:34,"class":"m big"});
    var sl=k.slider({label:"Each keeps",min:.8,max:1.2,step:.01,value:q,fmt:function(x){return Math.round(x*100)+"%";},on:function(x){ q=x; draw(); }}); var b=button("Shortcut: off",function(){ cut=!cut; go(); }); k.row(button("Whisper",go,"go"),b);
    function vals(){ var y=1; return B.map(function(_,i){ return y*=cut?fx[i]:q; }); }
    function paint(n){ vals().forEach(function(y,i){ var h0=i<n?clamp(y*78,.6,150):0; set(B[i],{y:176-h0,height:h0}); B[i].setAttribute("class",y>1.9?"foran":"fblue"); }); }
    function go(){ k.tween(900,function(u){ paint(Math.floor(u*100)); },function(){ draw(); }); }
    function draw(){ sl.el.style.display=cut?"none":""; b.textContent="Shortcut: "+(cut?"on":"off"); b.setAttribute("aria-pressed",cut); paint(100); var y=vals()[99], p=y*100; t.textContent="arrives: "+(p>=1000?Math.round(y).toLocaleString("en-US")+" times":p<.0005?"almost 0%":p<1?p.toFixed(3)+"%":Math.round(p)+"%"); if(!cut){ if(Math.abs(q-1)<.001) ok=true; else if(ok) off=true; } if(cut&&ok&&off) k.met();
      k.say(cut?"With the shortcut, "+Math.round(p)+"% arrives, although every layer adds its own small change."+(ok&&off?"":" Switch it off to try the settings by hand."):Math.abs(q-1)<.001?"Exactly 100% works. Now try 99% or 101%.":y<1?"It fades: "+Math.round(q*100)+"% of "+Math.round(q*100)+"% of "+Math.round(q*100)+"%, 100 times."+(ok?" Now switch the shortcut on.":""):"It explodes. Orange bars are far too loud."+(ok?" Now switch the shortcut on.":"")); }
    draw();
  }};

PLAYS[39]={title:"Ride along through a Transformer",at:"c39-1",
  guess:{q:"Inside a Transformer, the words first look at each other. What happens next?",options:["The answer is ready","Each word works on what it gathered, on its own","The words are shuffled"],right:1},
  goal:"Follow the last word, “the”, through the whole machine until it becomes a guess for the next word. Then go round once more.",
  why:"Look at each other, think alone, repeat.",more:" Those two activities are one block. A small GPT-2 stacks 12 of them. You know every part already: vectors, attention, neurons and softmax.",
  leaves:"the numbers are made up. A real vector has 768 or more numbers, not six, and there are many heads of attention in each block.",
  recall:{q:"Which two activities alternate in a Transformer?",options:["Attention, and a small network for each word","Reading, and looking up answers","Adding noise, and removing it"],right:0,say:"Words exchange information, then each works alone. Block after block."},
  build:function(k){
    var v=k.svg(268,"The parts of a Transformer, and the numbers of one word"), i=0, round=0, parts=["1 Cut into pieces","2 Into numbers","3 Add the place","4 Look at others","5 Think alone","6 More blocks","7 Guess"], bx=parts.map(function(t,j){ var y=4+j*38; if(j) s(v,"path",{d:"M68 "+(y-8)+"V"+y,"class":"axis"}); var r=s(v,"rect",{x:4,y:y,width:130,height:30,rx:8}); s(v,"text",{x:12,y:y+20,style:"font-size:13px"},t); return r; }), g=s(v,"g",{});
    var TX=[["The","dog","chased","the"],["The","dog","chased","the","ball"]], AT=[[8,30,46,16],[6,34,22,8,30]], OUT=[[["ball",44],["cat",31],["car",16],["idea",2]],[["and",38],[".",33],["into",20],["ball",1]]], V=[[.5,-.3,.8,.1,-.6,.3],[.7,-.1,.5,.4,-.7,.1],[.2,.6,.9,-.4,.3,.5],[-.3,.9,.4,-.7,.6,.8],[-.6,1,.2,-.9,.9,.4]];
    var bB=button("Previous",function(){ i--; draw(); }), bN=button("Next part",function(){ if(i<6){ i++; draw(true); } else if(!round){ round=1; i=0; draw(); } },"go"); k.row(bB,bN);
    function vec(z,y0,lab){ if(lab) s(g,"text",{x:252,y:y0-46,"class":"m sm"},lab); z.forEach(function(q,j){ var x=172+j*28, H=q*36; s(g,"rect",{x:x,y:Math.min(y0,y0-H),width:20,height:Math.max(1.5,Math.abs(H)),rx:3,"class":q>0?"fblue":"foran"}); }); s(g,"path",{d:"M164 "+y0+"H342","class":"axis"}); }
    function words(hi,at){ var w=TX[round]; w.forEach(function(t,j){ var y=8+j*30; s(g,"rect",{x:164,y:y,width:78,height:24,rx:7,"class":j===w.length-1?"sblue":"plain"}); s(g,"text",{x:203,y:y+17,"class":"m"},t); if(at){ var e=w.length-1, y1=8+e*30+12; s(g,"path",{d:"M244 "+y1+"C"+(286)+" "+y1+" 286 "+(y+12)+" 246 "+(y+12),"class":"blue",style:"stroke-width:"+(at[j]*.18+.6)+";opacity:"+(.3+at[j]/70)}); s(g,"text",{x:350,y:y+17,"class":"e a"},at[j]+"%"); } }); }
    function mix(a,b,t){ return a.map(function(x,j){ return x+(b[j]-x)*t; }); }
    function draw(mv){ var last=TX[round][TX[round].length-1]; bx.forEach(function(r,j){ r.setAttribute("class",j===i?"sblue":"plain"); }); bB.disabled=!i; bN.textContent=i<6?"Next part":"Go round again with the new word"; bN.disabled=i===6&&round===1; g.textContent="";
      if(i===0) words(); else if(i===1) vec(V[0],140,"“"+last+"” as six numbers"); else if(i===3) words(0,AT[round]);
      else if(i===6){ s(g,"text",{x:164,y:22},"next word?"); OUT[round].forEach(function(o,j){ var y=40+j*34; s(g,"text",{x:164,y:y+15},o[0]); s(g,"rect",{x:204,y:y,width:Math.max(2,o[1]*2),height:20,rx:4,"class":j?"fblue":"foran"}); s(g,"text",{x:210+o[1]*2,y:y+15,"class":"a"},o[1]+"%"); }); }
      else { var a=i===2?V[0]:i===4?V[2]:V[3], b=i===2?V[1]:i===4?V[3]:V[4], lab=i===2?"plus: it is word "+TX[round].length:i===4?"small network at work":"after 12 blocks"; if(mv) k.tween(900,function(t){ g.textContent=""; vec(mix(a,b,t),140,lab); }); else vec(b,140,lab); }
      k.say(["The text is cut into pieces. We follow the last one, “"+last+"”.","The piece becomes a list of numbers: its vector (Chapter 8).","Its place in the sentence is mixed in, so “dog bites man” is not “man bites dog”.","Attention: “"+last+"” looks at the earlier words and collects what helps (Chapter 38).","A small network of neurons works on this word alone (Chapter 33). Its numbers change again.","Steps 4 and 5 are one block. It is repeated, 12 times in a small GPT-2.",round?"Now “ball” hardly gets a chance: it was just used. This is how the text grows.":"Softmax turns the last numbers into chances (Chapter 7). “ball” wins and joins the text."][i]); if(i===6&&round) k.met(); }
    draw();
  }};

PLAYS[42]={title:"Turn the temperature knob",at:"c42-4",
  guess:{q:"You want a chatbot to be more surprising. What do you do with its “temperature”?",options:["Turn it up","Turn it down","Temperature is only about the chip"],right:0},
  goal:"Set the temperature to 0.5 and write 20 words. Then set it to 2 and write 20 more. Compare.",
  why:"Low temperature is careful, high temperature is adventurous.",more:" The scores never change. They are divided by the temperature before they become chances. At 0.5 the favourite gets 87%, at 2 only 51%.",
  leaves:"a real model has about 100,000 options, and many systems also cut off the most unlikely ones.",
  recall:{q:"You let a model write computer code and want the safest choice each time. Which temperature?",options:["Low","High","It makes no difference"],right:0,say:"Low temperature nearly always picks the most likely word."},
  build:function(k){
    var v=k.svg(212,"Chances for three words at one temperature"), w=["sunny","rainy","purple"], z=[2,1,0], T=1, B=[], P=[], lo=false, hi=false; s(v,"text",{x:6,y:16},"“Tomorrow it will be …”");
    w.forEach(function(t,i){ var y=28+i*34; s(v,"text",{x:6,y:y+18},t); s(v,"rect",{x:66,y:y,width:230,height:24,rx:5,"class":"plain"}); B[i]=s(v,"rect",{x:66,y:y,height:24,rx:5,"class":["fblue","fblue","foran"][i]}); P[i]=s(v,"text",{x:304,y:y+18,"class":"a"}); }); var g=s(v,"g",{}); s(v,"text",{x:6,y:148,"class":"sm"},"20 words written:");
    k.slider({label:"Temperature",min:.1,max:3,step:.1,value:T,fmt:function(x){return f(x,1);},on:function(x){ T=x; draw(); }}); k.row(button("Write 20 words",run,"go"));
    function ch(){ var e=z.map(function(x){return Math.exp(x/T);}), t=e[0]+e[1]+e[2]; return e.map(function(x){return x/t;}); }
    function draw(){ k.stop(); g.textContent=""; ch().forEach(function(p,i){ set(B[i],{width:Math.max(1,230*p)}); P[i].textContent=p<.005?"<1%":p>.995?">99%":Math.round(p*100)+"%"; }); k.say(T<.8?"Careful. The favourite takes nearly everything.":T>1.4?"Adventurous. Even “purple” gets a real chance.":"The chances as the model learned them."); }
    function run(){ draw(); var p=ch(), a=[]; for(var i=0;i<20;i++){ var r=Math.random(); a.push(r<p[0]?0:r<p[0]+p[1]?1:2); } var n=0; k.tween(1100,function(u){ for(;n<Math.floor(u*20);n++){ var x=6+n%10*35, y=156+(n/10|0)*28; s(g,"rect",{x:x,y:y,width:31,height:23,rx:6,"class":["sblue","plain","soran"][a[n]]}); s(g,"text",{x:x+15.5,y:y+16,"class":"m",style:"font-size:12px"},["sun","rain","pur"][a[n]]); } },function(){ var c=[0,1,2].map(function(j){return a.filter(function(q){return q===j;}).length;}); if(T<=.5) lo=true; if(T>=2) hi=true; if(lo&&hi) k.met(); k.say("Sunny "+c[0]+", rainy "+c[1]+", purple "+c[2]+"."+(lo&&hi?" Same scores, different style.":lo?" Now try temperature 2.":hi?" Now try 0.5.":"")); }); }
    draw();
  }};

var PICS={face:["............","...######...","..#......#..",".#........#.",".#.##..##.#.",".#.##..##.#.",".#........#.",".#.#....#.#.",".#..####..#.","..#......#..","...######...","............"],
  cat:["............",".#........#.",".##......##.",".##########.",".##########.",".#..####..#.",".#..####..#.",".####..####.","..###..###..","..########..","...######...","............"],
  house:[".....##.....","....####....","...######...","..########..",".##########.",".#........#.",".#.##..##.#.",".#.##..##.#.",".#........#.",".#...##...#.",".#...##...#.",".##########."]};
PLAYS[44]={title:"Clean a picture out of noise",at:"c44-1",
  guess:{q:"How does an image generator make a new picture?",options:["It searches the web for one","It starts with noise and cleans it, step by step","It glues parts of old photos together"],right:1},
  goal:"Spoil the picture until only noise is left. Then choose a word and clean the noise, step by step. Try a second word on the same noise.",
  why:"It learned to remove a little noise, and does that many times.",more:" Spoiling is easy. Cleaning must be learned. Your word tells it what to look for in the noise, so the same noise can become a cat or a house.",
  leaves:"this page already knows its three pictures and only fades between them. A real model has no finished picture. It guesses, and ends with one that never existed.",
  recall:{q:"What does the network predict during training?",options:["The noise that was added","The name of the artist","The size of the picture"],right:0,say:"Guess the noise, take a bit of it away, repeat."},
  build:function(k){
    var v=k.svg(226,"A small picture made of squares"), D=[], noise=[], t=0, word="face", start=false, made={}, z=5, i, N=12; for(i=0;i<144;i++){ z=(z*16807)%2147483647; noise[i]=z/2147483647; D[i]=s(v,"rect",{x:84+i%N*16,y:4+(i/N|0)*16,width:15.4,height:15.4}); }
    var cap=s(v,"text",{x:180,y:216,"class":"m"}), sl=k.slider({label:"Noise",min:0,max:100,step:5,value:0,fmt:function(x){return x+"%";},on:function(x){ t=x/100; if(t===1) start=true; paint(); talk(); }});
    var ws=["face","cat","house"].map(function(w){ return button("Word: "+w,function(){ word=w; k.stop(); if(start){ t=1; sl.set(100); } paint(); talk(); }); }); k.row.apply(null,ws);
    var b1=button("Clean one step",function(){ to(Math.max(0,Math.round(t*100)-5)/100,250); },"go"), b2=button("Clean all the way",function(){ to(0,2400); }); k.row(b1,b2);
    function to(e,ms){ var a=t; k.tween(ms,function(u){ t=a+(e-a)*u; sl.set(Math.round(t*20)*5); paint(); },function(){ t=e; paint(); if(start&&t===0) made[word]=1; talk(); if(Object.keys(made).length>1) k.met(); }); }
    function paint(){ var a=Math.cos(t*Math.PI/2), b=Math.sin(t*Math.PI/2); for(var i=0;i<144;i++){ var c=PICS[word][i/N|0].charAt(i%N)==="#"?1:.08; D[i].style.cssText="fill:var(--ink);fill-opacity:"+clamp(.5+a*(c-.5)+b*(noise[i]-.5)*1.1,.03,1).toFixed(3); } cap.textContent=t===0?"“"+word+"”, clean":t===1?"pure noise":Math.round(t*100)+"% noise"; b1.disabled=b2.disabled=!start||t===0; ws.forEach(function(q,j){ q.setAttribute("aria-pressed",["face","cat","house"][j]===word); }); }
    function talk(){ var n=Object.keys(made).length; k.say(!start?"Slide the noise up to 100%.":t===1?"Nothing left to see. The word is “"+word+"”. Now clean it.":t===0&&made[word]?"The same noise became a "+word+"."+(n>1?"":" Choose another word and clean the same noise again."):t>.6?"Mostly noise. A rough shape may begin to show.":"The shape is coming through."); }
    paint(); talk();
  }};

PLAYS[45]={title:"Let the value spread",at:"c45-2",
  guess:{q:"A robot gets one reward, at the goal. It starts far away. How can it learn which way to go?",options:["Value spreads back from the goal, square by square","It must be told the route","It cannot, the goal is too far away"],right:0},
  goal:"Press One round until the numbers stop changing. Then send the robot. After that, tap a square to build a wall and learn again.",
  why:"Every square learns from its best neighbour.",more:" The goal is worth 1. One step away is worth 0.90, two steps 0.81, and so on. The robot just walks to the highest number next to it.",
  leaves:"here the machine knows the map. Often it does not, and must learn the values by trying (Q-learning).",
  recall:{q:"Why is a square far from the goal worth less than one nearby?",options:["The reward comes later, so it counts a little less","It is smaller","The robot likes it less"],right:0,say:"Every step of waiting multiplies the value by 0.9."},
  build:function(k){
    var v=k.svg(184,"A grid of 4 by 3 squares with a goal"), V, wall={}, T=[], r=0, stable=false, first=false, i, G=3, S0=8, C=function(i){ return [48+i%4*88,31+(i/4|0)*60]; };
    for(i=0;i<12;i++) (function(i){ var p=C(i), g=s(v,"g",{}); T[i]={r:s(g,"rect",{x:p[0]-42,y:p[1]-28,width:84,height:56,rx:9}),t:s(g,"text",{x:p[0],y:p[1]-1,"class":"m big"}),a:s(g,"text",{x:p[0],y:p[1]+20,"class":"m o"})}; if(i!==G&&i!==S0) k.tap(g,"Square "+(i+1)+", tap for a wall",function(){ k.stop(); if(wall[i]) delete wall[i]; else wall[i]=1; reset(); k.say("The map changed, so the old values are wrong. Learn again with One round."); }); })(i);
    var bot=s(v,"g",{style:"pointer-events:none"}); s(bot,"rect",{x:-11,y:-9,width:22,height:18,rx:5,"class":"foran"}); s(bot,"circle",{cx:-4,cy:-1,r:2.4,style:"fill:var(--panel)"}); s(bot,"circle",{cx:4,cy:-1,r:2.4,style:"fill:var(--panel)"}); s(bot,"path",{d:"M0 -9V-15","class":"oran"});
    var b1=button("One round",round,"go"); k.row(b1,button("Send the robot",walk));
    function nb(i){ var o=[]; if(i%4<3) o.push(i+1); if(i>3) o.push(i-4); if(i%4) o.push(i-1); if(i<8) o.push(i+4); return o.filter(function(j){return !wall[j];}); }
    function best(i){ var b=-1; nb(i).forEach(function(j){ if(b<0||V[j]>V[b]+1e-9) b=j; }); return b; }
    function reset(){ V=new Array(12).fill(0); V[G]=1; r=0; stable=false; put(S0); draw(); }
    function put(i){ var p=C(i); set(bot,{transform:"translate("+(p[0]-29)+" "+(p[1]+15)+")"}); }
    function draw(){ T.forEach(function(t,i){ var b=best(i), on=V[i]>0; t.r.setAttribute("class",wall[i]?"":i===G?"soran":on?"sblue":"plain"); t.r.style.fill=wall[i]?"var(--muted)":""; t.t.textContent=wall[i]?"":i===G?"goal 1":f(V[i],2); t.t.style.fontSize=i===G?"16px":""; t.a.textContent=wall[i]||i===G||!on||b<0?"":b===i+1?"→":b===i-1?"←":b<i?"↑":"↓"; }); }
    function round(){ k.stop(); put(S0); var o=V.slice(), ch=0; T.forEach(function(_,i){ if(i===G||wall[i]) return; var m=0; nb(i).forEach(function(j){ m=Math.max(m,V[j]); }); o[i]=.9*m; if(Math.abs(o[i]-V[i])>1e-9) ch++; }); V=o; r++; draw(); stable=!ch; k.say(ch?"Round "+r+": "+ch+(ch===1?" square":" squares")+" took 0.9 × the best neighbour.":"Nothing changed in round "+r+". The map is learned. Send the robot."); }
    function walk(){ var i=S0, path0=[S0], n=0; if(stable&&!V[S0]){ k.say("Your walls close off the goal, so no value can reach the robot. Take one away."); return; } while(i!==G&&n<14){ var o=nb(i); if(!o.length) break; i=V[best(i)]>0?best(i):o[Math.floor(Math.random()*o.length)]; path0.push(i); n++; }
      var P=path0.map(C), L=P.length-1; if(!L){ k.say("The robot is walled in. Take a wall away."); return; } k.tween(L*330,function(u){ var x=u*L, j=Math.min(L-1,Math.floor(x)), z=x-j; set(bot,{transform:"translate("+(P[j][0]+(P[j+1][0]-P[j][0])*z-29)+" "+(P[j][1]+(P[j+1][1]-P[j][1])*z+15)+")"}); },function(){ var ok=i===G&&V[S0]>0; if(ok&&stable){ if(Object.keys(wall).length&&first) k.met(); if(!Object.keys(wall).length) first=true; }
        k.say(!ok?(i===G?"It got there by luck. ":"It wandered about and gave up. ")+"The start square has no value yet. Press One round some more.":L+" steps, straight to the goal."+(!stable?" Press One round until nothing changes.":Object.keys(wall).length?"":" Now tap a square to build a wall, and learn again.")); }); }
    reset(); k.say("Only the goal has a value. Press One round.");
  }};

/* ---------- answer first, then see the solution ---------- */
var GAPS=[1,3,7,21,60], cards=load("ai-course-review-v1",{}), played=load("ai-course-play-v1",{}), onRoute=!!load("ai-course-route-v1",0), live={};
function today(){ var d=new Date(); return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5); }
function rate(id,ok){ var c=cards[id]||{b:0}; if(ok){ c.d=today()+GAPS[c.b]; c.b=Math.min(c.b+1,GAPS.length-1); } else { c.b=0; c.d=today()+1; } cards[id]=c; store("ai-course-review-v1",cards); return c.d-today(); }
function rater(id,after){ var r=h("div","rate"); r.appendChild(h("span","","Did you have it?")); function on(ok){ var n=rate(id,ok); r.textContent=""; r.appendChild(h("span","",(ok?"Good. ":"No problem. ")+"It comes back in "+n+(n===1?" day.":" days."))); r.setAttribute("role","status"); if(after) after(); }
  r.appendChild(button("Got it",function(){ on(true); })); r.appendChild(button("Not yet",function(){ on(false); })); return r; }
function tryBox(id,reveal){ var t=h("div","try"), l=h("label","","Your answer, a few words is enough"), i=h("input"), c=h("div","ctl"); i.type="text"; i.id="ans-"+id; i.autocomplete="off"; l.htmlFor=i.id;
  function show(){ var v=i.value.trim(); t.remove(); reveal(v); } i.addEventListener("keydown",function(e){ if(e.key==="Enter") show(); });
  c.appendChild(button("Check",show,"go")); c.appendChild(button("I don’t know yet",function(){ i.value=""; show(); })); t.appendChild(l); t.appendChild(i); t.appendChild(c); return t; }
function questions(art,n){ [].forEach.call(art.querySelectorAll("details.q"),function(d,i){ if(d.dataset.id) return; var id=n+"-"+i, sum=d.querySelector("summary"), box=null, shown=false; d.dataset.id=id;
  sum.addEventListener("click",function(e){ if(shown) return; e.preventDefault(); if(box){ box.remove(); box=null; sum.setAttribute("aria-expanded","false"); return; }
    box=tryBox(id,function(v){ shown=true; box=null; d.open=true; if(v) d.insertBefore(h("p","mine","You wrote: "+v),sum.nextSibling); d.appendChild(rater(id)); sum.focus(); });
    d.parentNode.insertBefore(box,d.nextSibling); box.querySelector("input").focus(); }); }); }

/* a small still of the chapter's first drawing, used as a memory cue */
function cue(n){ var a=document.getElementById("chapter-"+n), v=a&&a.querySelector("figure.fig svg"); if(!v) return null; v=v.cloneNode(true); v.removeAttribute("id"); [].forEach.call(v.querySelectorAll("[id]"),function(e){e.removeAttribute("id");}); return v; }
function text(n){ var t=document.querySelector("#chapter-"+n+" h2.title"); return t?t.textContent:""; }

/* ---------- Today's five ---------- */
function five(){
  var box=document.getElementById("todayFive"); if(!box) return; var read=load("ai-course-read-v2",{}), t=today(), due=[], fresh=[], pick=[];
  Object.keys(cards).forEach(function(id){ if(cards[id].d<=t) due.push(id); }); due.sort(function(a,b){return cards[a].d-cards[b].d;});
  for(var n=1;n<50;n++) if(read[n]||played[n]) [].forEach.call(document.querySelectorAll("#chapter-"+n+" details.q"),function(d,i){ if(!cards[n+"-"+i]) fresh.push([i,n]); });
  fresh.sort(function(a,b){return a[0]-b[0]||a[1]-b[1];}); /* one per chapter first, so topics are mixed */
  pick=due.concat(fresh.map(function(q){return q[1]+"-"+q[0];})).slice(0,5);
  box.textContent=""; box.appendChild(h("h3","","Today’s five"));
  if(!pick.length){ box.appendChild(h("p","",Object.keys(cards).length?"Nothing is due today. Come back tomorrow, or finish another chapter.":"Finish an animation or mark a chapter as read. Then five questions wait for you here, and they come back after 1, 3, 7, 21 and 60 days.")); return; }
  var i=0, area=h("div"); box.appendChild(h("p","","Five short questions from chapters you finished. Answer from memory first.")); box.appendChild(area);
  function ask(){ area.textContent=""; if(i>=pick.length){ area.appendChild(h("p","card","Done for today.")); area.appendChild(h("p","","You answered "+pick.length+(pick.length===1?" question.":" questions.")+" The gaps grow each time you get one right.")); return; }
    var id=pick[i], n=+id.split("-")[0], d=document.querySelectorAll("#chapter-"+n+" details.q")[+id.split("-")[1]]; area.appendChild(h("p","","Question "+(i+1)+" of "+pick.length+" · Chapter "+n+", "+text(n))); var q=d.querySelector("summary").cloneNode(true); var c=h("p","card"); while(q.firstChild) c.appendChild(q.firstChild); area.appendChild(c);
    area.appendChild(tryBox("t"+id,function(v){ if(v) area.appendChild(h("p","mine","You wrote: "+v)); var a=[].filter.call(d.children,function(e){return e.tagName==="P"&&!e.classList.contains("mine");})[0].cloneNode(true); area.appendChild(a); var s0=cue(n); if(s0){ var w=h("div","cue"); w.appendChild(s0); area.appendChild(w); }
      area.appendChild(rater(id,function(){ i++; var b=button(i<pick.length?"Next question":"Finish",ask,"go"); area.appendChild(b); b.focus(); })); })); }
  ask();
}

/* ---------- put the route in order from memory ---------- */
function sorter(){
  var box=document.getElementById("routeSort"); if(!box||box.dataset.on) return; box.dataset.on=1; var pos=0, msg=h("p"), tiles=h("div","tiles"); msg.setAttribute("role","status");
  function start(){ pos=0; tiles.textContent=""; msg.textContent="Tap the 16 ideas in the order of the route. Start with how a machine learns from examples.";
    var o=ROUTE.slice(); for(var i=o.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)), t=o[i]; o[i]=o[j]; o[j]=t; }
    o.forEach(function(n){ var b=button("",function(){ if(n===ROUTE[pos]){ pos++; b.disabled=true; b.lastChild.textContent=pos+". "+PLAYS[n].title; msg.textContent=pos===16?"All 16 in order. That is the whole path from an example to a chatbot.":"Right. "+PLAYS[n].why+" What comes next?"; } else msg.textContent="Not yet. Hint: the next idea is “"+PLAYS[ROUTE[pos]].why.replace(/\.$/,"")+"”."; }), c=cue(n); if(c){ c.setAttribute("aria-hidden","true"); b.appendChild(c); } b.appendChild(h("span","",PLAYS[n].title)); tiles.appendChild(b); }); }
  box.appendChild(msg); box.appendChild(tiles); box.appendChild(button("Shuffle again",start)); start();
}

/* ---------- the route: bar on each chapter, folded extras, marks in the list ---------- */
function setRoute(on){ onRoute=on; store("ai-course-route-v1",on?1:0); decorate(); }
function fold(art){ [].forEach.call(art.querySelectorAll("aside.dutch,.deeper"),function(e){ if(e.parentNode.classList.contains("fold")){ e.parentNode.open=!onRoute; return; } var t=e.querySelector("h3"); if(!t||t.textContent==="In this chapter") return; var d=h("details","fold"); d.appendChild(h("summary","",e.matches("aside")?t.textContent.replace(/^NL\s*/,"").trim():"Going deeper (expert level)")); e.parentNode.insertBefore(d,e); d.appendChild(e); d.open=!onRoute; }); }
function jump(n){ return button("Go to the animation",function(){ document.getElementById("play-"+n).scrollIntoView({block:"start"}); },"go"); }
function bar(art,n){ var old=art.querySelector(".routebar"), i=ROUTE.indexOf(n); if(old) old.remove(); if(i<0&&!onRoute&&!PLAYS[n]) return; var b=h("div","routebar"); art.insertBefore(b,art.firstChild);
  if(i<0){ b.appendChild(h("span","",onRoute?"This chapter is not on the teen route.":"This chapter has an animation")); b.appendChild(h("span","sp")); if(PLAYS[n]) b.appendChild(jump(n)); if(!onRoute) return; var a=h("a","btn","Back to the route"); a.href="#start"; b.appendChild(a); return; }
  b.appendChild(h("span","",onRoute?"Teen route, step "+(i+1)+" of 16":"This chapter has an animation")); b.appendChild(h("span","sp")); b.appendChild(jump(n)); b.appendChild(button(onRoute?"Leave the route":"Follow the teen route",function(){ setRoute(!onRoute); })); }
function decorate(){
  document.querySelectorAll("nav.rail a[data-day]").forEach(function(a){ var n=+a.dataset.day; if(PLAYS[n]&&!a.querySelector(".pl")){ var e=h("span","pl","▶"); e.title="Has an animation"; e.setAttribute("aria-label","has an animation"); a.appendChild(e); } });
  document.querySelectorAll(".routebox li").forEach(function(l,i){ l.classList.toggle("did",!!played[ROUTE[i]]); });
  var b=document.getElementById("routeGo"); if(b){ var n=ROUTE.filter(function(x){return !played[x];})[0], c=ROUTE.filter(function(x){return played[x];}).length; b.textContent=!c?"Start the route":n?"Go on with Chapter "+n:"Start the route again"; b.href="#chapter-"+(n||ROUTE[0]); }
  var m=/^#chapter-(\d+)$/.exec(location.hash); if(m){ var art=document.getElementById("chapter-"+m[1]); if(art){ bar(art,+m[1]); fold(art); } }
}
function arrive(){
  Object.keys(live).forEach(function(n){ live[n].stop(); });
  var m=/^#(?:chapter|day)-(\d+)$/.exec(location.hash), n=m?+m[1]+(location.hash.indexOf("#day")===0?1:0):0, art=n&&document.getElementById("chapter-"+n);
  if(!art){ five(); decorate(); return; }
  if(PLAYS[n]&&!live[n]){ var at=document.getElementById(PLAYS[n].at); PLAYS[n].ch=n; if(at) live[n]=new Play(PLAYS[n],at); }
  questions(art,n); decorate(); if(location.hash.indexOf("#day")===0){ bar(art,n); fold(art); }
}
var rg=document.getElementById("routeGo"); if(rg) rg.addEventListener("click",function(){ setRoute(true); });
document.querySelectorAll(".routebox li a").forEach(function(a){ a.addEventListener("click",function(){ onRoute=true; store("ai-course-route-v1",1); }); });
var rs=document.getElementById("routeSort"); if(rs) rs.addEventListener("toggle",sorter);
document.addEventListener("click",function(e){ if(e.target.closest("[data-read]")) setTimeout(decorate,0); });
window.addEventListener("hashchange",arrive); arrive();
})();
