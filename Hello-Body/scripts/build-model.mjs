/* Makes model/man-*.bin, model/woman-*.bin and model/bodies.json for Hello Body.
   node build-model.mjs <@authorod/svitylo-3d-anatomy-data package folder> <open-anatomy-3d package folder> <output folder> */
import fs from 'node:fs';import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';
const [MAN,OPEN,OUT]=process.argv.slice(2);await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
const LAYERS=['skin','muscles','joints','bones','brain','nerves','heart','arteries','veins','lungs','digestion','glands','lymph'];
/* one cube holds both bodies, so that positions fit in 16 bits (0.03 mm steps) */
const LO=[-1,-0.05,-1],SIZE=2;

const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});

/* ---- the man: Z-Anatomy, as prepared by Svitylo ---- */
const SKIP=/^(muscular\.(fasciae|bursae_|tendon_sheaths)|visceral\.(peritoneal|abdominopelvic|thoracic_cavity)|nervous\.meninges|insertions$)|pleura|pericardi/;
const LAYER=[[/^regions$/,'skin'],[/^muscular$/,'muscles'],[/^visceral\.larynx|laryngeal_cartilages/,'lungs'],[/intervertebral_dis[ck]|^skeletal$/,'bones'],[/^joints$/,'joints'],[/^nervous\.(brain|sense_organs)$/,'brain'],[/^visceral\.hypophysis$|pineal/,'brain'],[/^nervous$/,'nerves'],[/arteries_of_heart|cardiovascular\.heart|cardiac_veins/,'heart'],[/^cardiovascular\.venous_system$/,'veins'],[/^cardiovascular\.arterial_system$/,'arteries'],[/^visceral\.respiratory/,'lungs'],[/^visceral\.digestive/,'digestion'],[/^lymphoid$/,'lymph'],[/^visceral$/,'glands']];
const clean=(n,layer)=>{if(/^\?/.test(n))n=layer==='heart'?'Vein of the heart':'Small artery';n=n.replace(/^Lat_Fis.*/,'Lateral sulcus').replace(/^\((.*)\)$/,'$1').replace(/ \(\/\/.*\)/,'').replace(/[*']/g,'').replace(/ {2,}/g,' ').replace('Bucinator','Buccinator').trim();const m=/^(left|right) |\b(left|right) (lung|kidney)/i.exec(n);return[n,m?(m[1]||m[2])[0].toLowerCase():''];};
async function man(){const R=MAN+'/releases/1.2.0/',m=JSON.parse(fs.readFileSync(R+'manifest.json')),names=JSON.parse(fs.readFileSync(R+'names/en.json')).entries,by=new Map(m.structures.map(s=>[s.id,s])),mesh=new Map(),out=[];
  for(const s of m.structures)for(const k of s.meshes||[])mesh.set(k,s);
  const chain=s=>{const c=[];for(;s;s=by.get(s.parent))c.push(s.id);return c;};
  for(const c of m.chunks){if(c.system==='insertions')continue;const d=await io.read(R+c.files.standard.path);
    for(const n of d.getRoot().listNodes()){const me=n.getMesh();if(!me)continue;const w=n.getWorldMatrix();for(const q of me.listPrimitives()){const P=q.getAttribute('POSITION'),N=q.getAttribute('NORMAL'),ID=q.getAttribute('_ID'),I=q.getIndices().getArray(),k=P.getCount(),pos=new Float32Array(k*3),nor=new Float32Array(k*3),e=[],per=new Map();
      for(let i=0;i<k;i++){P.getElement(i,e);for(let j=0;j<3;j++)pos[i*3+j]=w[j]*e[0]+w[4+j]*e[1]+w[8+j]*e[2]+w[12+j];N.getElement(i,e);const l=Math.hypot(...e)||1;for(let j=0;j<3;j++)nor[i*3+j]=e[j]/l;}
      for(let i=0;i<I.length;i+=3){const id=ID.getScalar(I[i]);if(!per.has(id))per.set(id,[]);per.get(id).push(I[i],I[i+1],I[i+2]);}
      for(const[id,tri]of per){const s=mesh.get(id);if(!s||id<c.meshStart||id>=c.meshStart+c.meshCount)throw Error(c.id+' '+id);if(s.optional)continue;const ch=chain(s);if(ch.some(x=>SKIP.test(x)))continue;const layer=LAYER.find(([re])=>ch.some(x=>re.test(x)))[1];
        const map=new Map(),p2=[],n2=[],idx=tri.map(v=>{let j=map.get(v);if(j===undefined){j=map.size;map.set(v,j);p2.push(pos[v*3],pos[v*3+1],pos[v*3+2]);n2.push(nor[v*3],nor[v*3+1],nor[v*3+2]);}return j;});
        const[name,sd]=clean(names[s.id].name,layer);if(/^pubic/i.test(name))continue;out.push({name,side:s.side==='left'?'l':s.side==='right'?'r':sd,layer,pos:Float32Array.from(p2),nor:Float32Array.from(n2),idx:Uint32Array.from(idx)});}}}}
  return out;}

/* ---- the woman: open-anatomy-3d ---- */
const cat=JSON.parse(fs.readFileSync(OPEN+'/catalog.json'));
const OSYS={skin:'skin',muscles:'muscles',skeleton:'bones',nerves:'nerves'};
const olayer=c=>OSYS[c.system]||(c.system==='vessels'?/vein|vena/i.test(c.label)?'veins':/coronary/i.test(c.label)?'heart':'arteries':/brain|cerebell|^eye|pituitary/i.test(c.key+' '+c.label)?'brain':/heart/.test(c.key)?'heart':/lung|bronch|trachea|larynx/i.test(c.key+c.label)?'lungs':/stomach|liver|intestin|esoph|pancrea|gall|append|tongue|saliv|pharynx/i.test(c.key+c.label)?'digestion':'glands');
async function open(sex){const d=await io.read(`${OPEN}/models/anatomy-${sex}.glb`),out=[];
  for(const n of d.getRoot().listNodes()){const me=n.getMesh();if(!me)continue;const c=cat.find(x=>x.key===n.getName());if(!c)throw Error(n.getName());const m=n.getWorldMatrix(),q=me.listPrimitives()[0],P=q.getAttribute('POSITION'),N=q.getAttribute('NORMAL'),k=P.getCount(),pos=new Float32Array(k*3),nor=new Float32Array(k*3),e=[];
    for(let i=0;i<k;i++){P.getElement(i,e);for(let j=0;j<3;j++)pos[i*3+j]=m[j]*e[0]+m[4+j]*e[1]+m[8+j]*e[2]+m[12+j];N.getElement(i,e);const l=Math.hypot(...e)||1;for(let j=0;j<3;j++)nor[i*3+j]=e[j]/l;}
    const s=c.label.match(/ \((L|R)\)$/)?.[1].toLowerCase()||'';out.push({name:c.label.replace(/ \((L|R)\)$/,''),side:s,layer:olayer(c),pos,nor,idx:Uint32Array.from(q.getIndices().getArray())});}
  return out;}

/* ---- simplify, pack ---- */
const KEEP={skin:0.7,muscles:0.4,joints:0.4,bones:0.8,brain:0.55,nerves:0.4,heart:0.6,arteries:0.38,veins:0.38,lungs:0.6,digestion:0.7,glands:0.7,lymph:0.3},ERR=0.001; /* never more than 1 mm away from the source */
/* many mirrored parts come inside out: their volume is negative. Turn those round, triangles and normals. */
function outside(p){const{pos,nor,idx}=p,n=pos.length/3,c=[0,0,0];let v=0;for(let i=0;i<pos.length;i++)c[i%3]+=pos[i]/n;
  for(let i=0;i<idx.length;i+=3){const[a,b,d]=[0,1,2].map(k=>[0,1,2].map(j=>pos[idx[i+k]*3+j]-c[j]));v+=a[0]*(b[1]*d[2]-b[2]*d[1])+a[1]*(b[2]*d[0]-b[0]*d[2])+a[2]*(b[0]*d[1]-b[1]*d[0]);}
  if(v<0){for(let i=0;i<idx.length;i+=3){const t=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t;}for(let i=0;i<nor.length;i++)nor[i]*=-1;}return idx;}
function pack(who,parts,k){const M={layers:[],parts:[]};parts.sort((a,b)=>LAYERS.indexOf(a.layer)-LAYERS.indexOf(b.layer));let T=0;
  for(const layer of LAYERS){const S=parts.filter(p=>p.layer===layer);if(!S.length)continue;let V=0,I=[],vb=[],nb=[];
    for(const p of S){const id=M.parts.length;let idx=outside(p);const want=Math.max(36,Math.floor(idx.length*Math.min(1,KEEP[layer]*k)/3)*3);if(want<idx.length)idx=MeshoptSimplifier.simplify(idx,p.pos,3,want,ERR,['ErrorAbsolute'])[0];
      const map=new Map(),lo=[9,9,9],hi=[-9,-9,-9];for(const i of idx){let j=map.get(i);if(j===undefined){j=V++;map.set(i,j);const q=[0,1,2].map(a=>p.pos[i*3+a]);q.forEach((v,a)=>{lo[a]=Math.min(lo[a],v);hi[a]=Math.max(hi[a],v);});vb.push(...q.map((v,a)=>Math.round((v-LO[a])/SIZE*65535)),id);nb.push(...[0,1,2].map(a=>Math.round(p.nor[i*3+a]*127)),0);}I.push(j);}
      const r=x=>Math.round(x*1e4)/1e4;M.parts.push([p.name,p.side,LAYERS.indexOf(layer),...lo.map(r),...hi.map(r)]);}
    const ind=Uint32Array.from(I),[remap,n]=MeshoptEncoder.reorderMesh(ind,true,true);const v2=new Uint16Array(n*4),n2=new Int8Array(n*4);for(let i=0;i<V;i++){const j=remap[i];if(j===0xffffffff)continue;for(let a=0;a<4;a++){v2[j*4+a]=vb[i*4+a];n2[j*4+a]=nb[i*4+a];}}
    const u8=x=>new Uint8Array(x.buffer),A=MeshoptEncoder.encodeGltfBuffer(u8(v2),n,8,'ATTRIBUTES'),B=MeshoptEncoder.encodeGltfBuffer(u8(n2),n,4,'ATTRIBUTES'),C=MeshoptEncoder.encodeGltfBuffer(u8(ind),ind.length,4,'TRIANGLES');
    fs.writeFileSync(`${OUT}/${who}-${layer}.bin`,Buffer.concat([A,B,C]));M.layers.push({name:layer,vertices:n,indices:ind.length,bytes:[A.length,B.length,C.length]});T+=ind.length/3;console.log(who,layer,S.length,'parts',(ind.length/3/1000).toFixed(0)+'k triangles',((A.length+B.length+C.length)/1e6).toFixed(2)+' MB');}
  console.log(who,M.parts.length,'parts',Math.round(T),'triangles');return M;}
fs.mkdirSync(OUT,{recursive:true});
fs.writeFileSync(OUT+'/bodies.json',JSON.stringify({lo:LO,size:SIZE,man:pack('man',await man(),1),woman:pack('woman',await open('female'),1.3)}));
