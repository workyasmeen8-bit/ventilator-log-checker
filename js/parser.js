/* Parser / analysis engine. Pure functions, no DOM. */
const VLC={};
VLC.LINE=/^\s*(\d+)\|(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})\|([^|]*)\|(.*)$/;
VLC.CLOCK=/(date|time|clock).{0,40}(chang|set\b|correct|adjust|updat)|(chang|set\b|correct|adjust|updat).{0,40}(date|time|clock)/i;
VLC.hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(16)+"-"+s.length;};
VLC.split=text=>{
 let parts=text.split(/(?=^-{5,}[ \t]*\r?\n\s*Model:)/m);
 if(parts.length===1&&(text.match(/^\s*Model:/gm)||[]).length>1)parts=text.split(/(?=^\s*Model:)/m);
 return parts.filter(p=>p.trim());
};
VLC.DEFAULT_GAP_HOURS=12; // configurable grouping heuristic only; not a Hamilton test criterion
VLC.ms=e=>Date.parse(e.date+"T"+e.time+"Z");
VLC.INFO=/^Temperature CPU/; // informational measurement lines (not pass/fail tests); counted in a warning, not evaluated
VLC.isClock=e=>/Date\/time changed/i.test(e.msg);
VLC.parseClock=e=>{const d=/Date\/time changed\s+(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})\s*=>\s*(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})/i.exec(e.msg);
 return d?{old:Date.parse(d[1]+"T"+d[2]+"Z"),nw:Date.parse(d[3]+"T"+d[4]+"Z"),from:d[1]+" "+d[2],to:d[3]+" "+d[4]}:null;};
/* Explicit indicators only: FAILED = Failed; PASSED / OK / successful = Passed. Anything else, or contradictory/negated wording = Needs Review. */
VLC.resultOf=e=>{const m=e.msg,f=/\bFAILED\b/i.test(m),p=/\b(PASSED|OK|successful)\b/i.test(m),neg=/\b(unsuccessful|not\s+(ok|passed|successful|failed))\b/i.test(m);
 if(neg||(f&&p))return["Needs Review","contradictory or negated wording"];
 if(f)return["Failed","explicit FAILED"];
 if(p)return["Passed","explicit "+/\b(PASSED|OK|successful)\b/i.exec(m)[1]];
 if(e.type==="Power"&&/^(On|Off) Service software\s*$/i.test(m))return["Informational","service software state event; not a pass/fail test"];
 return["Needs Review","no explicit pass/fail indicator"];};
VLC.analyze=(raw,source,opts={})=>{
 const W0=[],ev=[],bad=[];
 const gapHours=Number.isFinite(Number(opts.gapHours))?Math.min(168,Math.max(1,Number(opts.gapHours))):VLC.DEFAULT_GAP_HOURS;
 const gapMs=gapHours*3600e3;
 const m=/Model:\s*HAMILTON-(\w+)/i.exec(raw),sn=/S\/N:\s*(\S+)/i.exec(raw),sw=/(?:SW-Version|Software\s*version):?\s*(\S+)/i.exec(raw);
 const ex=/Export timestamp:\s*(\d{4}-\d{2}-\d{2})(?:[ T_](\d{2})[:-](\d{2})[:-](\d{2}))?/i.exec(raw);
 for(const l of raw.split(/\r?\n/)){const x=VLC.LINE.exec(l);
  if(x)ev.push({idx:+x[1],date:x[2],time:x[3],type:x[4].trim(),msg:x[5].trim(),raw:l.trim()});
  else if(/^\s*\d+\|/.test(l))bad.push(l.trim());}
 if(!ev.length)return null;
 const model=m?m[1].toUpperCase():null;
 if(!model)W0.push("Model not found in header: needs review.");
 if(!sn)W0.push("Serial number not found in header: needs review.");
 if(!ex)W0.push("Export timestamp not found.");
 if(bad.length)W0.push(`${bad.length} log line(s) could not be interpreted (not skipped silently): `+bad.slice(0,3).join(" ; ")+(bad.length>3?" …":""));
 const hasInsp=ev.some(l=>/^Inspiration pressure/.test(l.msg));
 const list=VLC_LISTS[(model?/^(C2|C3)$/.test(model):hasInsp)?"C2C3":"C1T1"];
 const isListed=e=>list.some(t=>t.re.test(e.msg));
 // direction by majority of adjacent pairs (a few clock jumps cannot flip it)
 const byIdx=[...ev].sort((a,b)=>a.idx-b.idx);let dn=0,up=0;
 for(let i=1;i<byIdx.length;i++){const d=VLC.ms(byIdx[i])-VLC.ms(byIdx[i-1]);if(d<0)dn++;else if(d>0)up++;}
 const chrono=dn>up?[...byIdx].reverse():byIdx;
 // clock epochs (new epoch starts AT each correction entry) and a corrected timeline used ONLY for grouping
 let ep=0;chrono.forEach(e=>{const k=VLC.isClock(e)?VLC.parseClock(e):null;if(VLC.isClock(e)&&(!k||k.nw!==k.old))ep++;e.ep=ep;});
 let acc=0;for(let i=chrono.length-1;i>=0;i--){const e=chrono[i];e.adj=VLC.ms(e)+acc;if(VLC.isClock(e)){const k=VLC.parseClock(e);if(k&&k.nw!==k.old)acc+=k.nw-k.old;}}
 const exportD=ex?ex[1]:null,exportT=ex&&ex[2]?`${ex[2]}:${ex[3]}:${ex[4]}`:"";
 const rel=e=>isListed(e)||/^(Calibration|SW|Config)$/.test(e.type)||VLC.isClock(e)||(e.type==="Test"&&!VLC.INFO.test(e.msg));
 const clusters=[];
 chrono.filter(rel).forEach(e=>{const c=clusters[clusters.length-1];if(c&&Math.abs(e.adj-c[c.length-1].adj)<=gapMs)c.push(e);else clusters.push([e]);});
 const out=[];
 for(const c of clusters){
  const W=[...W0],lo=c[0],hi=c[c.length-1],i0=Math.min(...c.map(x=>x.idx)),i1=Math.max(...c.map(x=>x.idx));
  const seq=chrono.filter(e=>e.idx>=i0&&e.idx<=i1),maxEp=Math.max(...c.map(e=>e.ep)),minEp=Math.min(...c.map(e=>e.ep));
  const ref=c.find(e=>e.ep===maxEp);
  // clock corrections inside this session's log span
  const clockLines=seq.filter(VLC.isClock),noOpClock=clockLines.filter(e=>{const k=VLC.parseClock(e);return k&&k.nw===k.old;});
  clockLines.forEach(e=>{const k=VLC.parseClock(e);
   if(k&&k.nw!==k.old){const s=(k.nw-k.old)/1000,a=Math.abs(s);W.push(`Device clock correction recorded: ${k.from} => ${k.to} (clock moved ${s<0?"back":"forward"} ${Math.floor(a/86400)}d ${Math.floor(a%86400/3600)}h ${Math.floor(a%3600/60)}m ${a%60}s). Original timestamps preserved. It did not create a new session; events before it were grouped by log sequence plus the correction offset. Needs review: "${e.raw}"`);}
   else if(!k)W.push(`Clock correction entry could not be parsed, so events across it cannot be reliably associated: "${e.raw}". Needs review.`);});
  if(noOpClock.length)W.push(`${noOpClock.length} no-change clock synchronization entry/entries recorded; no timestamp adjustment was needed.`);
  const pre=c.filter(e=>e.ep<maxEp);
  if(pre.length)W.push(`${pre.length} event(s) carry device-clock timestamps from before the correction (${pre[0].date} ${pre[0].time}${pre.length>1?" …":""}). Kept as logged; session date is taken from the first post-correction event (${ref.date}).`);
  if(c.some(e=>VLC.isClock(e)&&!VLC.parseClock(e)))W.push("Session membership across an unparsed clock correction is uncertain: needs review.");
  let viol=0;for(let i=1;i<seq.length;i++)if(seq[i].ep===seq[i-1].ep&&VLC.ms(seq[i])<VLC.ms(seq[i-1])){viol++;if(viol<=3)W.push(`Out-of-order timestamp at entry ${seq[i].idx} (${seq[i].date} ${seq[i].time}) after entry ${seq[i-1].idx} (${seq[i-1].date} ${seq[i-1].time}) with no clock correction between them: needs review. Attempts follow log sequence.`);}
  if(viol>3)W.push(`${viol} out-of-order timestamps in total.`);
  if(exportD&&c.some(e=>e.ep===maxEp&&e.date>exportD))W.push("Event(s) dated after the export date: needs review.");
  const tests=[];
  for(const it of list){
   const t={name:it.n,isCal:/calibration$/i.test(it.n),attempts:[],status:"Not Found",note:""};
   c.filter(e=>it.re.test(e.msg)).forEach((e,i)=>{const[r,basis]=VLC.resultOf(e);t.attempts.push({n:i+1,date:e.date,time:e.time,idx:e.idx,raw:e.raw,result:r,basis});});
   if(!t.attempts.length){tests.push(t);continue;}
   const A=t.attempts,last=A[A.length-1],fails=A.filter(a=>a.result==="Failed").length;
   t.status=last.result;
   t.latestValidAttempt=[...A].reverse().find(a=>a.result==="Passed"||a.result==="Failed")||null;
   t.latestValidResult=t.latestValidAttempt?t.latestValidAttempt.result:"Not Found";
   if(A.some(a=>a.result==="Needs Review"))t.status="Needs Review",t.note="Entry without a reliable pass/fail indicator ("+A.filter(a=>a.result==="Needs Review").map(a=>a.basis).join("; ")+").";
   else if(it.n==="O2 calibration"&&last.result==="Failed"&&opts.acceptO2){t.status="Passed";t.note=A.some(a=>a.result==="Passed")?"Latest O2 calibration entry failed; an earlier success exists (accepted by existing O2 setting). Review.":"Only failed O2 calibration entries (accepted by existing O2 setting). Review.";}
   else if(fails&&last.result==="Passed")t.note=`${fails} earlier failed attempt(s), later passed. Recovery requires review.`;
   else if(last.result==="Failed"&&A.some(a=>a.result==="Passed"))t.note="Earlier attempt passed but latest failed (conflicting).";
   if(t.note)W.push(`${t.name}: ${t.note}`);
   tests.push(t);
  }
  // Aggregate Alarm Monitor summary lines are retained separately; they are not individual checklist tests.
  const groupEvents=c.filter(e=>e.type==="Test"&&/^Alarm Mon\. tests\b/i.test(e.msg));
  const groupSummaries=groupEvents.map((e,i)=>{const[r,basis]=VLC.resultOf(e);return{name:"Alarm Mon. tests (group summary)",n:i+1,date:e.date,time:e.time,idx:e.idx,raw:e.raw,result:r,basis};});
  if(groupSummaries.length){const gf=groupSummaries.filter(x=>x.result==="Failed").length,gl=groupSummaries[groupSummaries.length-1];if(gf&&gl.result==="Passed")W.push(`Alarm Mon. group summary: ${gf} earlier failed summary event(s), later passed. Preserved separately; review recovery.`);else if(gl.result==="Failed")W.push(`Alarm Mon. group summary latest event is FAILED: ${gl.raw}. Needs review.`);}
  // Other unlisted Test entries are preserved and shown, never ignored.
  const unlisted=c.filter(e=>e.type==="Test"&&!isListed(e)&&!/^Alarm Mon\. tests\b/i.test(e.msg)).map((e,i)=>{const[r,basis]=VLC.resultOf(e);return{name:"(Unlisted) "+(e.msg.replace(/\s+(PASSED|FAILED|OK)\b.*$/i,"")||e.msg),n:i+1,date:e.date,time:e.time,idx:e.idx,raw:e.raw,result:r,basis};});
  const seen={};unlisted.forEach(u=>{seen[u.name]=(seen[u.name]||0)+1;u.n=seen[u.name];});
  if(unlisted.length)W.push(`${unlisted.length} Test entr${unlisted.length>1?"ies":"y"} not on the checklist (no criterion to judge them; preserved in Detailed Test Results as "(Unlisted)"): ${[...new Set(unlisted.map(u=>u.name.replace("(Unlisted) ","")+" ["+u.result+"]"))].join(", ")}. Needs review where failed or unclear.`);
  const info=c.length&&chrono.filter(e=>e.idx>=i0&&e.idx<=i1&&VLC.INFO.test(e.msg)).length;
  if(info)W.push(`${info} informational Temperature entr${info>1?"ies":"y"} in this period are measurements, not evaluated.`);
  const nf=tests.filter(t=>t.status==="Not Found");
  if(nf.length)W.push(`${nf.length} expected test(s) not found in this session: ${nf.map(t=>t.name).join(", ")}. Not treated as pass or confirmed failure.`);
  if(nf.length>tests.length/2)W.push("Partial service record: most checklist tests are absent from this session.");
  const cal=c.filter(e=>e.type==="Calibration").map(e=>{const[r,basis]=VLC.resultOf(e);return{type:e.msg.replace(/\s+(FAILED|successful)\b.*$/i,""),date:e.date,time:e.time,result:r,basis,raw:e.raw};});
  cal.filter(x=>x.result==="Needs Review").forEach(x=>W.push(`Calibration entry could not be interpreted (${x.basis}): ${x.raw}`));
  const latestCalEvent=cal[cal.length-1]||null,latestCalSuccess=[...cal].reverse().find(x=>x.result==="Passed")||null;
  if(!cal.length)W.push("No calibration events in this session.");
  else if(latestCalEvent.result!=="Passed")W.push(`LATEST CALIBRATION EVENT IS NOT SUCCESSFUL: ${latestCalEvent.raw}. Latest successful calibration: ${latestCalSuccess?latestCalSuccess.raw:"none"}.`);
  const counts={Passed:0,Failed:0,"Not Found":0,"Needs Review":0,Informational:0};tests.forEach(t=>counts[t.status]++);
  const unlistedBad=unlisted.some(u=>u.result!=="Passed");
  const groupLatest=groupSummaries[groupSummaries.length-1]||null;
  const groupNeedsReview=!!groupLatest&&(groupLatest.result==="Failed"||groupLatest.result==="Needs Review"||(groupSummaries.some(x=>x.result==="Failed")&&groupLatest.result==="Passed"));
  const recoveryReview=tests.some(t=>!!t.note)||groupNeedsReview;
  const result=counts.Failed?"Failed":(unlistedBad||recoveryReview||pre.length&&!VLC.parseClock(seq.find(VLC.isClock)||{msg:""})||counts["Not Found"]||counts["Needs Review"]||!model||!sn)?"Needs Review":"Passed";
  const content=c.map(e=>`${e.date} ${e.time}|${e.type}|${e.msg}`).join("\n");
  W.push(`Session boundaries inferred using a configurable ${gapHours}-hour gap threshold${pre.length?" on the clock-corrected timeline":""} (logged ${lo.date} ${lo.time} to ${hi.date} ${hi.time}). This is a heuristic, not a confirmed Hamilton session marker.`);
  out.push({id:VLC.hash(content)+"-"+Math.random().toString(36).slice(2,6),hash:VLC.hash((model||"")+(sn?sn[1]:"")+content),source,model:model?"HAMILTON-"+model:"Unknown",sn:sn?sn[1]:"Unknown",
   sessionDate:ref.date,sessionStart:`${lo.date} ${lo.time}`,sessionEnd:`${hi.date} ${hi.time}`,exportDate:exportD||"",exportTime:exportT,sw:sw?sw[1]:"",result,counts,tests,unlisted,groupSummaries,cal,latestCalEvent,latestCalSuccess,engineer:"",warnings:W,total:tests.length,sessionGapHours:gapHours,boundaryMethod:"inferred-time-gap",added:new Date().toISOString()});
 }
 return out.length?out:null;
};
VLC.safe=s=>String(s).replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,"");
VLC.fname=s=>{const [y,mo,d]=(s.sessionDate||"0000-00-00").split("-");return VLC.safe(`${s.model}-${s.sn}-${d}-${mo}-${y}-${s.result==="Needs Review"?"NeedsReview":s.result}`);};
if(typeof module!=="undefined")module.exports=VLC;
