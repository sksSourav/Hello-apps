/* Teen route for "AI from the ground up": 16 animations, answer-first questions, Today's five.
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
        var next=ROUTE[ROUTE.indexOf(def.ch)+1];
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
function bar(art,n){ var old=art.querySelector(".routebar"), i=ROUTE.indexOf(n); if(old) old.remove(); if(i<0&&!onRoute) return; var b=h("div","routebar"); art.insertBefore(b,art.firstChild);
  if(i<0){ b.appendChild(h("span","","This chapter is not on the teen route.")); b.appendChild(h("span","sp")); var a=h("a","btn","Back to the route"); a.href="#start"; b.appendChild(a); return; }
  b.appendChild(h("span","",onRoute?"Teen route, step "+(i+1)+" of 16":"This chapter has an animation")); b.appendChild(h("span","sp")); b.appendChild(button("Go to the animation",function(){ document.getElementById("play-"+n).scrollIntoView({block:"start"}); },"go")); b.appendChild(button(onRoute?"Leave the route":"Follow the teen route",function(){ setRoute(!onRoute); })); }
function decorate(){
  document.querySelectorAll("nav.rail a[data-day]").forEach(function(a){ var n=+a.dataset.day; if(PLAYS[n]&&!a.querySelector(".pl")){ var e=h("span","pl","▶"); e.title="Has an animation"; e.setAttribute("aria-label","has an animation"); a.appendChild(e); } });
  document.querySelectorAll(".routebox li").forEach(function(l,i){ l.classList.toggle("did",!!played[ROUTE[i]]); });
  var b=document.getElementById("routeGo"); if(b){ var n=ROUTE.filter(function(x){return !played[x];})[0], c=Object.keys(played).length; b.textContent=!c?"Start the route":n?"Go on with Chapter "+n:"Start the route again"; b.href="#chapter-"+(n||ROUTE[0]); }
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
