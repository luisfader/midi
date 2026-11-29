/* Luis Fader Música — motor de sonido SoundFont (.sf2) compartido por el Compositor y Ritmos.
   Lee bancos SF2 (no SF3), aplica moduladores, envolventes, LFO y filtro, y suena con Web Audio. */
"use strict";
async function fetchProgress(url,onPct){
  const r=await fetch(url);if(!r.ok)throw new Error('HTTP '+r.status);
  const total=+r.headers.get('content-length')||0;
  if(!r.body||!total)return r.arrayBuffer();
  const rd=r.body.getReader(),parts=[];let got=0,last=-1;
  for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;
    const pct=Math.min(99,Math.floor(got/total*100));if(pct!==last){last=pct;onPct&&onPct(pct)}}
  const out=new Uint8Array(got);let o=0;for(const p of parts){out.set(p,o);o+=p.length}
  return out.buffer;
}
/* ---------- SoundFont (.sf2) ---------- */
function parseSF2(buf){
  const dv=new DataView(buf),u8=new Uint8Array(buf);
  const str=(o,n)=>{let s='';for(let i=0;i<n;i++){const c=u8[o+i];if(!c)break;s+=String.fromCharCode(c)}return s};
  if(str(0,4)!=='RIFF'||str(8,4)!=='sfbk')throw new Error('SF2?');
  const ck={};let smplOff=-1,smplLen=0,ver=2;
  const walk=(o,end)=>{while(o+8<=end){const id=str(o,4),len=dv.getUint32(o+4,true);
    if(id==='LIST')walk(o+12,Math.min(end,o+8+len));
    else if(id==='smpl'){smplOff=o+8;smplLen=len}
    else if(id==='ifil')ver=dv.getUint16(o+8,true);
    else ck[id]={o:o+8,len};
    o+=8+len+(len&1)}};
  walk(12,buf.byteLength);
  if(ver>=3)throw new Error('sf3');
  if(smplOff<0||!ck.phdr||!ck.shdr)throw new Error('SF2?');
  const rec=(id,size,f)=>{const c=ck[id],a=[];if(!c)return a;for(let o=c.o;o+size<=c.o+c.len;o+=size)a.push(f(o));return a};
  const phdr=rec('phdr',38,o=>({prog:dv.getUint16(o+20,true),bank:dv.getUint16(o+22,true),bag:dv.getUint16(o+24,true)}));
  const bag=id=>rec(id,4,o=>({g:dv.getUint16(o,true),m:dv.getUint16(o+2,true)}));
  const gen=id=>rec(id,4,o=>({op:dv.getUint16(o,true),lo:u8[o+2],hi:u8[o+3],s:dv.getInt16(o+2,true),u:dv.getUint16(o+2,true)}));
  const mod=id=>rec(id,10,o=>({s1:dv.getUint16(o,true),d:dv.getUint16(o+2,true),amt:dv.getInt16(o+4,true),s2:dv.getUint16(o+6,true),tr:dv.getUint16(o+8,true)}));
  const pbag=bag('pbag'),pgen=gen('pgen'),pmod=mod('pmod'),ibag=bag('ibag'),igen=gen('igen'),imod=mod('imod');
  const inst=rec('inst',22,o=>dv.getUint16(o+20,true));
  const shdr=rec('shdr',46,o=>({start:dv.getUint32(o+20,true),end:dv.getUint32(o+24,true),ls:dv.getUint32(o+28,true),le:dv.getUint32(o+32,true),
    rate:dv.getUint32(o+36,true),pitch:u8[o+40],corr:dv.getInt8(o+41),type:dv.getUint16(o+44,true)}));
  const data=new Int16Array(buf.slice(smplOff,smplOff+(smplLen&~1)));
  // Zonas: generadores + moduladores. La primera zona sin generador terminal es la global.
  const zones=(bags,gens,mods,a,b,term)=>{const zs=[];
    for(let i=a;i<b;i++){const z={g:{},m:[]};
      for(let j=bags[i].g;j<bags[i+1].g;j++){const x=gens[j];if(!x)continue;z.g[x.op]=x.op===43||x.op===44?[x.lo,x.hi]:(x.op===41||x.op===53)?x.u:x.s}
      for(let j=bags[i].m;j<bags[i+1].m;j++)if(mods[j])z.m.push(mods[j]);
      zs.push(z)}
    let glob={g:{},m:[]};if(zs.length&&zs[0].g[term]===undefined)glob=zs.shift();
    return{glob,zs:zs.filter(z=>z.g[term]!==undefined)}};
  // Un modulador local reemplaza al global (o al predeterminado) con la misma identidad
  const same=(x,y)=>x.s1===y.s1&&x.d===y.d&&x.s2===y.s2&&x.tr===y.tr;
  const mergeMods=(base,over)=>{const out=base.filter(x=>!over.some(y=>same(x,y)));return out.concat(over)};
  const DEF={0:0,1:0,2:0,3:0,4:0,5:0,6:0,7:0,8:13500,9:0,10:0,11:0,12:0,13:0,17:0,21:-12000,22:0,23:-12000,24:0,
    25:-12000,26:-12000,27:-12000,28:-12000,29:0,30:-12000,31:0,32:0,33:-12000,34:-12000,35:-12000,36:-12000,37:0,38:-12000,39:0,40:0,
    45:0,48:0,50:0,51:0,52:0,54:0,56:100,57:0,58:-1};
  const ADD=Object.keys(DEF).map(Number).filter(op=>![54,57,58].includes(op));
  const instRegions=inst.slice(0,-1).map((b,i)=>{const {glob,zs}=zones(ibag,igen,imod,b,inst[i+1],53);
    return zs.map(z=>({g:{...DEF,...glob.g,...z.g},m:mergeMods(mergeMods(SF_DEFAULT_MODS,glob.m),z.m)}))});
  const presets=new Map();
  for(let i=0;i<phdr.length-1;i++){const p=phdr[i],{glob,zs}=zones(pbag,pgen,pmod,p.bag,phdr[i+1].bag,41),regs=[];
    for(const z0 of zs){const pz={...glob.g,...z0.g},pm=mergeMods(glob.m,z0.m),ir=instRegions[pz[41]];if(!ir)continue;
      const pk=pz[43]||[0,127],pv=pz[44]||[0,127];
      for(const r of ir){const s=shdr[r.g[53]];if(!s||s.type&0x8000)continue;
        const ik=r.g[43]||[0,127],iv=r.g[44]||[0,127],g={...r.g};
        for(const op of ADD)if(pz[op]!==undefined)g[op]=(g[op]||0)+pz[op];
        const k0=Math.max(pk[0],ik[0]),k1=Math.min(pk[1],ik[1]),v0=Math.max(pv[0],iv[0]),v1=Math.min(pv[1],iv[1]);
        if(k0>k1||v0>v1)continue;
        regs.push({k0,k1,v0,v1,g,m:r.m.concat(pm),s:r.g[53]})}}
    presets.set(p.bank*128+p.prog,regs)}
  return{presets,shdr,data,cache:new Map()};
}
// Moduladores predeterminados (como FluidSynth): velocidad → volumen y velocidad → filtro.
// Los de controladores (volumen, expresión, paneo, rueda) se manejan aparte o quedan en reposo.
let SF_ATT=.4;
const SF_DEFAULT_MODS=[{s1:0x0502,d:48,amt:960,s2:0,tr:0},{s1:0x0102,d:8,amt:-2400,s2:0x0D02,tr:0}];
const CC_REST={1:0,7:100,10:64,11:127,64:0,91:40,93:0};
function modSrc(code,vel,key){
  const idx=code&127,cc=code&128;let x;
  if(cc)x=(CC_REST[idx]??0)/127;
  else if(idx===0)return 1;
  else if(idx===2)x=vel/127;else if(idx===3)x=key/127;
  else if(idx===14)x=.5;else if(idx===16)x=2/127;else if(idx===10||idx===13)x=0;
  else return null;                                   // enlace u otro: no se usa
  if(code&256)x=1-x;
  const type=code>>10,bip=code&512;
  const cv=y=>y<=0?0:y>=1?1:Math.min(1,-(20/96)*Math.log10((1-y)**2));
  const curve=y=>type===1?cv(y):type===2?1-cv(1-y):type===3?(y>=.5?1:0):y;
  if(!bip)return curve(x);
  if(type===3)return x>=.5?1:-1;
  return x>=.5?curve(2*x-1):-curve(1-2*x);
}
function applyMods(r,vel,key){
  const g={...r.g};
  for(const m of r.m){
    if(m.d===15||m.d===16||m.d>=60)continue;           // envíos de chorus/reverb: los maneja la mezcla
    if((m.s1&128)&&(m.s1&127)===7)continue;           // CC7 volumen: se aplica por pista
    const a=modSrc(m.s1,vel,key),b=modSrc(m.s2,vel,key);if(a===null||b===null)continue;
    let v=m.amt*a*b;if(m.tr===2)v=Math.abs(v);
    g[m.d]=(g[m.d]||0)+v;
  }
  return g;
}
function sfBuffer(sf,r){
  const g=r.g,s=sf.shdr[r.s],a=Math.round(s.start+g[0]+g[4]*32768),b=Math.round(s.end+g[1]+g[12]*32768),key=r.s+':'+a+':'+b;
  let e=sf.cache.get(key);if(e)return e;
  const n=Math.max(1,b-a),ab=new AudioBuffer({length:n,sampleRate:Math.max(3000,s.rate||44100),numberOfChannels:1}),d=ab.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(sf.data[a+i]||0)/32768;
  e={buf:ab,a};sf.cache.set(key,e);return e;
}
function sfRegions(sf,bank,prog,key,vel){
  const P=sf.presets;let regs=P.get(bank*128+prog);
  if(!regs&&bank===128)regs=P.get(128*128);
  if(!regs)regs=P.get(prog)||P.get(0)||[];
  return regs.filter(r=>key>=r.k0&&key<=r.k1&&vel>=r.v0&&vel<=r.v1);
}
const tc2s=tc=>Math.max(.001,2**(tc/1200));
// Programa una envolvente por tramos y la corta exactamente en el momento de soltar la nota
function envSched(P,pts,off,rel,relExp){
  let prev=pts[0];P.setValueAtTime(prev.v,prev.t);
  for(let i=1;i<pts.length;i++){const q=pts[i];
    if(off!==null&&q.t>off){let v=prev.v;const f=(off-prev.t)/Math.max(1e-9,q.t-prev.t);
      if(q.k==='lin'){v=prev.v+(q.v-prev.v)*f;P.linearRampToValueAtTime(v,off)}
      else if(q.k==='exp'&&prev.v>0){v=prev.v*Math.pow(Math.max(q.v,1e-6)/prev.v,f);P.exponentialRampToValueAtTime(Math.max(v,1e-6),off)}
      else P.setValueAtTime(v,off);
      prev={t:off,v};break}
    if(q.k==='set')P.setValueAtTime(q.v,q.t);else if(q.k==='lin')P.linearRampToValueAtTime(q.v,q.t);
    else if(prev.v>0)P.exponentialRampToValueAtTime(Math.max(q.v,1e-6),q.t);else P.setValueAtTime(q.v,q.t);
    prev=q}
  if(off===null)return;
  if(prev.t<off)P.setValueAtTime(prev.v,off);
  if(relExp&&prev.v>0)P.exponentialRampToValueAtTime(1e-6,off+rel);else P.linearRampToValueAtTime(0,off+rel);
}
function sfNote(sf,t,p,v,when,dur,dest){
  const C=dest.context,regs=sfRegions(sf,t.drum?128:0,t.drum?(t.kit||0):t.prog,p,v);
  const vol=(t.vol/127)**2;
  if(!dest._excl)dest._excl={};
  for(const r of regs){
    const g=applyMods(r,v,p),s=sf.shdr[r.s],{buf,a}=sfBuffer(sf,{g,s:r.s});
    const root=g[58]>=0?g[58]:s.pitch,cents=(p-root)*g[56]+g[51]*100+g[52]+s.corr;
    const src=C.createBufferSource();src.buffer=buf;src.playbackRate.value=2**(cents/1200);
    const mode=g[54]&3;
    if(mode===1||mode===3){const ls=(s.ls+g[2]+g[45]*32768-a)/buf.sampleRate,le=(s.le+g[3]+g[50]*32768-a)/buf.sampleRate;
      if(le>ls&&ls>=0){src.loop=true;src.loopStart=ls;src.loopEnd=le}}
    const off=Math.max(when+dur,when+.005),drumOneShot=t.drum&&mode===0;
    // Filtro pasabajos (con envolvente de modulación y LFO)
    let node=src,flt=null;
    const fc=8.176*2**(g[8]/1200);
    if(fc<14000||g[11]||g[10]){flt=C.createBiquadFilter();flt.type='lowpass';flt.frequency.value=Math.min(fc,C.sampleRate/2-100);
      flt.Q.value=Math.max(-3,g[9]/10-3.01);node.connect(flt);node=flt}
    // Envolvente de modulación → filtro y afinación
    if(g[11]||g[7]){
      const kd=60-p,dl=when+(g[25]>-12000?tc2s(g[25]):0),at=tc2s(g[26]),hd=g[27]>-12000?tc2s(g[27]+g[31]*kd):0,dc=tc2s(g[28]+g[32]*kd),rl=Math.min(4,tc2s(g[30]));
      const sus=1-Math.max(0,Math.min(1000,g[29]))/1000;
      // envolvente de modulación: lineal en valor
      const env=(P,amt)=>envSched(P,[{t:when,v:0},{t:dl,v:0,k:'set'},{t:dl+at,v:amt,k:'lin'},{t:dl+at+hd,v:amt,k:'set'},
        {t:dl+at+hd+Math.max(.001,dc*(1-sus)),v:amt*sus,k:'lin'}],drumOneShot?null:off,rl,false);
      if(g[11]&&flt)env(flt.detune,g[11]);
      if(g[7]&&src.detune)env(src.detune,g[7]);
    }
    // LFO de vibrato y LFO de modulación
    const lfo=(freqTc,delayTc)=>{const o=C.createOscillator();o.frequency.value=8.176*2**(freqTc/1200);
      o.start(when+(delayTc>-12000?tc2s(delayTc):0));return o};
    const lfoTo=(o,P,depth)=>{const k=C.createGain();k.gain.value=depth;o.connect(k);k.connect(P)};
    const oscs=[];
    if(g[6]&&src.detune){const o=lfo(g[24],g[23]);lfoTo(o,src.detune,g[6]);oscs.push(o)}
    let trem=null;
    if(g[5]||g[10]||g[13]){const o=lfo(g[22],g[21]);oscs.push(o);
      if(g[5]&&src.detune)lfoTo(o,src.detune,g[5]);
      if(g[10]&&flt)lfoTo(o,flt.detune,g[10]);
      if(g[13]){const d=1-10**(-Math.abs(g[13])/200);trem=C.createGain();trem.gain.value=1-d/2;lfoTo(o,trem.gain,d/2)}}
    const amp=C.createGain(),pan=C.createStereoPanner();pan.pan.value=Math.max(-1,Math.min(1,g[17]/500));
    node.connect(amp);if(trem){amp.connect(trem);trem.connect(pan)}else amp.connect(pan);pan.connect(dest);
    // Envolvente de volumen (con escalado por nota del hold y el decay)
    const kd=60-p,peak=.8*vol*10**(-(g[48]*SF_ATT)/200);
    const dl=when+(g[33]>-12000?tc2s(g[33]):0),at=tc2s(g[34]),hd=g[35]>-12000||g[39]?tc2s(g[35]+g[39]*kd):0,dc=tc2s(g[36]+g[40]*kd),rl=Math.min(4,tc2s(g[38]));
    // Como en SF2: ataque lineal; decay y release lineales en dB (100 dB en el tiempo indicado)
    const susDb=Math.max(0,Math.min(144,g[37]/10)),sus=Math.max(1e-6,peak*10**(-susDb/20)),h=dl+at+hd;
    const G=amp.gain;
    envSched(G,[{t:when,v:0},{t:dl,v:0,k:'set'},{t:dl+at,v:peak,k:'lin'},{t:h,v:peak,k:'set'},{t:h+Math.max(.001,dc*susDb/100),v:sus,k:'exp'}],
      drumOneShot?null:off,rl,true);
    if(g[57]){const prev=dest._excl[g[57]];if(prev&&prev.end>when){prev.gain.cancelScheduledValues(when);prev.gain.setTargetAtTime(0,when,.01)}
      dest._excl[g[57]]={gain:G,end:when+30}}
    src.start(when);
    const stopAt=drumOneShot?when+buf.duration/src.playbackRate.value+.05:off+rl+.05;
    const endAt=src.loop?stopAt:Math.min(stopAt,when+buf.duration/src.playbackRate.value+.05+rl);
    src.stop(endAt);oscs.forEach(o=>o.stop(endAt));
  }
}
function makeReverb(C,amount){
  const len=Math.floor(C.sampleRate*2.2),ir=C.createBuffer(2,len,C.sampleRate);
  for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);let lp=0;
    for(let i=0;i<len;i++){lp=lp*.6+(Math.random()*2-1)*.4;d[i]=lp*Math.pow(1-i/len,3.2)*(i<C.sampleRate*.012?i/(C.sampleRate*.012):1)}}
  const cv=C.createConvolver();cv.buffer=ir;const wet=C.createGain();wet.gain.value=amount;cv.connect(wet);return{input:cv,out:wet,wet};
}
// Cadena de salida: entrada → (seco + reverb) → compresor → destino
function makeChain(C,dest,rev=.22){
  const input=C.createGain(),comp=C.createDynamicsCompressor();
  comp.threshold.value=-10;comp.knee.value=12;comp.ratio.value=4;comp.attack.value=.005;comp.release.value=.2;
  const rv=makeReverb(C,rev);input.connect(comp);input.connect(rv.input);rv.out.connect(comp);
  const out=C.createGain();out.gain.value=.9;comp.connect(out);out.connect(dest||C.destination);
  return{input,rv};
}
// Kits de batería del banco 128 (los de GeneralUser GS; otros bancos caen en el kit 0 si no los tienen)
const KITS=[[0,'Standard 1'],[1,'Standard 2'],[2,'Standard 3'],[8,'Room'],[16,'Power'],[24,'Electronic'],[25,'808/909'],[26,'Dance'],[32,'Jazz'],[40,'Brush'],[48,'Orchestral'],[56,'SFX']];

// Nombres de los sonidos de percusión General MIDI (35–81) en los cuatro idiomas
const DRUM_ES={27:'Q agudo',28:'Slap',29:'Scratch (empuje)',30:'Scratch (tirón)',31:'Baquetas',32:'Clic cuadrado',33:'Clic de metrónomo',34:'Campana de metrónomo',35:'Bombo 2',36:'Bombo',37:'Aro (rimshot)',38:'Redoblante',39:'Palmas',40:'Redoblante 2',41:'Tom de piso grave',42:'Hi-hat cerrado',43:'Tom de piso',44:'Hi-hat pedal',45:'Tom grave',46:'Hi-hat abierto',47:'Tom medio',48:'Tom medio agudo',49:'Crash',50:'Tom agudo',51:'Ride',52:'China',53:'Campana del ride',54:'Pandereta',55:'Splash',56:'Cencerro',57:'Crash 2',58:'Vibraslap',59:'Ride 2',60:'Bongó agudo',61:'Bongó grave',62:'Conga apagada',63:'Conga aguda',64:'Conga grave',65:'Timbal agudo',66:'Timbal grave',67:'Agogó agudo',68:'Agogó grave',69:'Cabasa',70:'Maracas',71:'Silbato corto',72:'Silbato largo',73:'Güiro corto',74:'Güiro largo',75:'Claves',76:'Wood block agudo',77:'Wood block grave',78:'Cuíca apagada',79:'Cuíca abierta',80:'Triángulo apagado',81:'Triángulo abierto'};
const DRUMS={es:DRUM_ES,
en:{27:'High Q',28:'Slap',29:'Scratch push',30:'Scratch pull',31:'Sticks',32:'Square click',33:'Metronome click',34:'Metronome bell',35:'Acoustic Bass Drum',36:'Bass Drum',37:'Side Stick',38:'Snare',39:'Hand Clap',40:'Electric Snare',41:'Low Floor Tom',42:'Closed Hi-Hat',43:'High Floor Tom',44:'Pedal Hi-Hat',45:'Low Tom',46:'Open Hi-Hat',47:'Low-Mid Tom',48:'Hi-Mid Tom',49:'Crash Cymbal',50:'High Tom',51:'Ride Cymbal',52:'China Cymbal',53:'Ride Bell',54:'Tambourine',55:'Splash Cymbal',56:'Cowbell',57:'Crash Cymbal 2',58:'Vibraslap',59:'Ride Cymbal 2',60:'Hi Bongo',61:'Low Bongo',62:'Mute Hi Conga',63:'Open Hi Conga',64:'Low Conga',65:'High Timbale',66:'Low Timbale',67:'High Agogo',68:'Low Agogo',69:'Cabasa',70:'Maracas',71:'Short Whistle',72:'Long Whistle',73:'Short Guiro',74:'Long Guiro',75:'Claves',76:'Hi Wood Block',77:'Low Wood Block',78:'Mute Cuica',79:'Open Cuica',80:'Mute Triangle',81:'Open Triangle'},
ru:{27:'High Q',28:'Шлепок',29:'Скретч (вперёд)',30:'Скретч (назад)',31:'Палочки',32:'Квадратный щелчок',33:'Щелчок метронома',34:'Колокольчик метронома',35:'Бочка 2',36:'Бочка',37:'Римшот',38:'Малый барабан',39:'Хлопок',40:'Малый барабан 2',41:'Напольный том низк.',42:'Хай-хэт закрытый',43:'Напольный том',44:'Хай-хэт педаль',45:'Том низкий',46:'Хай-хэт открытый',47:'Том средний',48:'Том средне-высокий',49:'Крэш',50:'Том высокий',51:'Райд',52:'Чайна',53:'Колокол райда',54:'Бубен',55:'Сплэш',56:'Ковбелл',57:'Крэш 2',58:'Вибраслэп',59:'Райд 2',60:'Бонго высокий',61:'Бонго низкий',62:'Конга приглушённая',63:'Конга высокая',64:'Конга низкая',65:'Тимбале высокий',66:'Тимбале низкий',67:'Агого высокий',68:'Агого низкий',69:'Кабаса',70:'Маракасы',71:'Свисток короткий',72:'Свисток длинный',73:'Гуиро короткий',74:'Гуиро длинный',75:'Клавес',76:'Вуд-блок высокий',77:'Вуд-блок низкий',78:'Куика приглушённая',79:'Куика открытая',80:'Треугольник приглуш.',81:'Треугольник открытый'},
it:{27:'High Q',28:'Slap',29:'Scratch (spinta)',30:'Scratch (tiro)',31:'Bacchette',32:'Click quadrato',33:'Click del metronomo',34:'Campanello del metronomo',35:'Grancassa 2',36:'Grancassa',37:'Rimshot',38:'Rullante',39:'Battito di mani',40:'Rullante 2',41:'Timpano basso',42:'Charleston chiuso',43:'Timpano',44:'Charleston a pedale',45:'Tom basso',46:'Charleston aperto',47:'Tom medio',48:'Tom medio-alto',49:'Crash',50:'Tom alto',51:'Ride',52:'China',53:'Campana del ride',54:'Tamburello',55:'Splash',56:'Campanaccio',57:'Crash 2',58:'Vibraslap',59:'Ride 2',60:'Bongo alto',61:'Bongo basso',62:'Conga smorzata',63:'Conga alta',64:'Conga bassa',65:'Timbale alto',66:'Timbale basso',67:'Agogô alto',68:'Agogô basso',69:'Cabasa',70:'Maracas',71:'Fischietto corto',72:'Fischietto lungo',73:'Güiro corto',74:'Güiro lungo',75:'Claves',76:'Woodblock alto',77:'Woodblock basso',78:'Cuíca smorzata',79:'Cuíca aperta',80:'Triangolo smorzato',81:'Triangolo aperto'}};

/* ---------- Scratches de tocadiscos ----------
   Se generan "raspando" una muestra del banco: la posición del disco sigue un gesto de la mano,
   el tono cambia con la velocidad y el sonido se apaga cuando el disco se frena. */
const SCRATCHES=[
  {id:'baby',src:'ahh',D:.36,pos:(t,D)=>.16*Math.sin(Math.PI*t/D)},
  {id:'chirp',src:'ahh',D:.30,pos:(t,D)=>.14*Math.sin(Math.PI*t/D),gain:(t,D)=>t<D*.46?1:0},
  {id:'transformer',src:'hit',D:.56,pos:(t,D)=>.26*t/D,gain:t=>Math.floor(t*24)%2===0?1:0},
  {id:'scribble',src:'ahh',D:.42,pos:(t,D)=>.08+.022*Math.sin(2*Math.PI*28*t)+.05*t/D},
  {id:'tear',src:'ahh',D:.45,pos:(t,D)=>{const f=t/D;return .22*(f<.33?f/.33*.45:f<.5?.45:.45+(f-.5)/.5*.55)}},
  {id:'rewind',src:'ahh',D:.50,pos:(t,D)=>.5*(1-Math.pow(t/D,1.6))},
  {id:'flare',src:'hit',D:.40,pos:(t,D)=>.18*Math.sin(Math.PI*t/D),gain:(t,D)=>{const f=t/D;return (f>.16&&f<.24)||(f>.34&&f<.42)?0:1}}
];
const SCRATCH_BASE=200;                       // números de fila propios (fuera del rango MIDI)
const SCRATCH_MIDI=[29,30,29,30,29,30,29];    // a qué nota GS se exportan (empuje / tirón)
function scratchSource(sf,which){
  const key=which==='hit'?'_srcHit':'_srcAhh';if(sf[key])return sf[key];
  const regs=which==='hit'?sfRegions(sf,0,55,60,100):sfRegions(sf,0,52,64,100);
  const r=regs[regs.length-1]||regs[0];if(!r)return null;
  const s=sf.shdr[r.s],n=s.end-s.start,d=new Float32Array(n);for(let i=0;i<n;i++)d[i]=sf.data[s.start+i]/32768;
  const mode=r.g[54]&3;return sf[key]={d,rate:s.rate||44100,ls:s.ls-s.start,le:s.le-s.start,loop:mode===1||mode===3};
}
function scratchBuffer(sf,idx){
  if(!sf._scr)sf._scr={};if(sf._scr[idx])return sf._scr[idx];
  const S=SCRATCHES[idx],src=scratchSource(sf,S.src);if(!src)return null;
  const sr=44100,n=Math.ceil(S.D*sr),out=new Float32Array(n),D=S.D;
  const read=p=>{if(p<0)p=0;if(src.loop&&p>=src.le&&src.le>src.ls)p=src.ls+((p-src.ls)%(src.le-src.ls));
    const i=Math.floor(p),f=p-i;if(i+1>=src.d.length)return 0;return src.d[i]*(1-f)+src.d[i+1]*f};
  let peak=1e-6,gs=0;
  for(let i=0;i<n;i++){const t=i/sr,p=S.pos(t,D),v=(S.pos(Math.min(D,t+1/sr),D)-p)*sr;
    const g=S.gain?S.gain(t,D):1;gs+=((g)-gs)*.08;                    // fader suavizado (sin clics)
    const amp=Math.pow(Math.min(1,Math.abs(v)/.25),.7)*gs;            // disco quieto = silencio
    const x=read(p*src.rate+.02*src.rate)*amp;out[i]=x;peak=Math.max(peak,Math.abs(x))}
  const fade=Math.floor(sr*.004);for(let i=0;i<fade;i++){out[i]*=i/fade;out[n-1-i]*=i/fade}
  const buf=new AudioBuffer({length:n,sampleRate:sr,numberOfChannels:1}),ch=buf.getChannelData(0);
  for(let i=0;i<n;i++)ch[i]=out[i]/peak*.9;
  return sf._scr[idx]=buf;
}
function playScratch(sf,idx,v,when,dest,vol=100){
  const buf=scratchBuffer(sf,idx);if(!buf)return;const C=dest.context;
  const src=C.createBufferSource(),g=C.createGain();src.buffer=buf;
  g.gain.value=.75*Math.pow(v/127,1.3)*(vol/127)**2;src.connect(g);g.connect(dest);src.start(when);
}
