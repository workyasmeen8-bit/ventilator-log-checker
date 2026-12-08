const $=id=>document.getElementById(id),esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const cls=s=>s.replace(" ","");let sessions=[],failedFiles=[],report=[];
/* IndexedDB storage (local to this browser only) */
const db=()=>new Promise((res,rej)=>{const r=indexedDB.open("vlc",1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
const kv=async(m,v)=>{const d=await db();return new Promise((res,rej)=>{const t=d.transaction("kv",m==="get"?"readonly":"readwrite").objectStore("kv"),q=m==="get"?t.get("s"):t.put(v,"s");q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});};
const save=async()=>{try{await kv("put",sessions);}catch(e){$("msg").textContent="Could not save to browser storage: "+e.message+". Export a backup now.";}};
const yield_=()=>new Promise(r=>setTimeout(r,0));
const pill=s=>`<span class="pill ${cls(s)}">${esc(s)}</span>`;

async function ingest(items){ // items: {text,label,file}
 report=[];failedFiles=[];const bar=$("bar");bar.hidden=false;bar.max=items.length;let added=0,dups=0;
 for(let i=0;i<items.length;i++){
  const it=items[i];bar.value=i;$("msg").textContent=`Processing ${i+1} of ${items.length}: ${it.label}`;await yield_();
  try{
   const text=it.text??await it.file.text();const parts=VLC.split(text);let n=0,d=0;
   for(const p of parts)for(const s of VLC.analyze(p,it.label,{acceptO2:$("o2").checked,gapHours:Number($("gapHours").value)||VLC.DEFAULT_GAP_HOURS})||[]){
    const dup=sessions.find(x=>x.hash===s.hash);
    if(dup){d++;dups++;continue;}
    const sameSn=sessions.filter(x=>x.sn===s.sn&&x.model===s.model&&s.sn!=="Unknown").length;
    if(sameSn)s.warnings.push(`Same device already has ${sameSn} earlier session(s); kept separate, nothing overwritten.`);
    if(parts.length>1&&(s.sn==="Unknown"||s.model==="Unknown"))s.warnings.push("Uncertain session boundary in multi-session file: needs review.");
    sessions.push(s);n++;added++;}
   if(!n&&!d)throw new Error("No log lines in the expected format (idx|YYYY-MM-DD hh:mm:ss|type|message).");
   report.push({label:it.label,ok:true,msg:`${n} session(s) added`+(d?`, ${d} identical duplicate(s) skipped (already loaded)`:"")+(parts.length>1?` · ${parts.length} sections detected`:"")});
  }catch(e){report.push({label:it.label,ok:false,msg:e.message});if(it.file)failedFiles.push(it);}
 }
 bar.hidden=true;$("msg").textContent=`Done: ${added} session(s) added, ${dups} duplicate(s) skipped, ${report.filter(r=>!r.ok).length} file(s) failed.`;
 await save();render();
}
function render(){
 const c={Passed:0,Failed:0,"Needs Review":0,"Not Found":0,Informational:0};
 sessions.forEach(s=>Object.keys(c).forEach(k=>c[k]+=(s.counts[k]||0)));
 const metric=(label,value,kind)=>`<div class="metric ${kind||""}"><strong>${value}</strong><span>${label}</span></div>`;
 $("sum").innerHTML=[metric("Sessions",sessions.length,"total"),metric("Passed",c.Passed,"passed"),metric("Failed",c.Failed,"failed"),metric("Needs review",c["Needs Review"],"review"),metric("Not found",c["Not Found"],"missing")].join("");
 $("rep").innerHTML=report.length?`<details><summary>File activity · ${report.filter(r=>r.ok).length} successful, ${report.filter(r=>!r.ok).length} failed</summary><ul>`+report.map(r=>`<li>${r.ok?"✓":"✕"} <b>${esc(r.label)}</b>: ${esc(r.msg)}</li>`).join("")+`</ul>${failedFiles.length?'<button id="retry" class="btn secondary">Retry failed files</button>':""}</details>`:"";
 if($("retry"))$("retry").onclick=()=>ingest(failedFiles.slice());
 const S=[...sessions].sort((a,b)=>(b.sessionDate||"").localeCompare(a.sessionDate||""));
 $("list").innerHTML=S.length?S.map(s=>{
  const i=sessions.indexOf(s),attemptCount=s.tests.reduce((n,t)=>n+t.attempts.length,0)+(s.unlisted||[]).length+(s.groupSummaries||[]).length;
  const cal=s.latestCalEvent?`${esc(s.latestCalEvent.type)} · ${pill(s.latestCalEvent.result)} · ${esc(s.latestCalEvent.date)} ${esc(s.latestCalEvent.time)}`:"None recorded";
  const tests=(s.groupSummaries||[]).map(a=>`<tr><td>${esc(a.name)} <span class="hint">(summary)</span></td><td>${a.n}</td><td>${esc(a.date)}</td><td>${esc(a.time)}</td><td>${pill(a.result)}</td><td><code>${esc(a.raw)}</code></td></tr>`).join("")
   +(s.unlisted||[]).map(a=>`<tr><td>${esc(a.name)} <span class="hint">(unlisted)</span></td><td>${a.n}</td><td>${esc(a.date)}</td><td>${esc(a.time)}</td><td>${pill(a.result)}</td><td><code>${esc(a.raw)}</code></td></tr>`).join("")
   +s.tests.map(t=>t.attempts.length?t.attempts.map(a=>`<tr><td>${esc(t.name)}${t.latestValidResult?`<div class="hint">Latest valid: ${esc(t.latestValidResult)}</div>`:""}</td><td>${a.n}</td><td>${esc(a.date)}</td><td>${esc(a.time)}</td><td>${pill(a.result)}</td><td><code>${esc(a.raw)}</code></td></tr>`).join(""):`<tr><td>${esc(t.name)}</td><td>—</td><td>—</td><td>—</td><td>${pill("Not Found")}</td><td class="hint">No matching entry</td></tr>`).join("");
  return `<article class="session-card">
   <div class="session-top"><div><div class="device-name">${esc(s.model)} <span class="device-meta">· S/N ${esc(s.sn)}</span></div><div class="device-meta">${esc(s.sessionDate)} · Exported ${esc(s.exportDate)} ${esc(s.exportTime)}${s.sw?` · SW ${esc(s.sw)}`:""}</div></div><div class="session-actions">${pill(s.result)}<button class="btn secondary" data-r="${i}">↓ Report</button><button class="btn danger" data-d="${i}">Remove</button></div></div>
   <div class="session-info"><span>Latest calibration: <b>${cal}</b></span><span>Latest successful: <b>${s.latestCalSuccess?`${esc(s.latestCalSuccess.type)} · ${esc(s.latestCalSuccess.date)} ${esc(s.latestCalSuccess.time)}`:"None"}</b></span></div>
   <div class="engine-row"><label for="eng-${i}">Calibration engineer</label><input id="eng-${i}" class="eng" data-i="${i}" value="${esc(s.engineer)}" placeholder="Optional"></div>
   ${s.warnings.length?`<details><summary>Review flags · ${s.warnings.length}</summary><ul>${s.warnings.map(w=>`<li>${esc(w)}</li>`).join("")}</ul></details>`:""}
   <details><summary>Test history · ${attemptCount} recorded entries</summary><div class="scroll"><table><thead><tr><th>Test</th><th>#</th><th>Date</th><th>Time</th><th>Result</th><th>Original entry</th></tr></thead><tbody>${tests}</tbody></table></div></details>
  </article>`;
 }).join(""):'<div class="empty-state"><strong>No sessions yet</strong>Upload a TXT or LOG file to see results here.</div>';
 document.querySelectorAll(".eng").forEach(el=>el.onchange=()=>{sessions[+el.dataset.i].engineer=el.value.trim();save();});
 document.querySelectorAll("[data-r]").forEach(el=>el.onclick=()=>exportOne(sessions[+el.dataset.r]));
 document.querySelectorAll("[data-d]").forEach(el=>el.onclick=()=>{if(confirm("Remove this session? Export a backup first if needed.")){sessions.splice(+el.dataset.d,1);save();render();}});
 document.querySelectorAll(".needs").forEach(b=>b.disabled=!sessions.length);
}
const dl=(blob,name)=>{const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),3000);};
const guard=async f=>{try{if(typeof ExcelJS==="undefined")throw new Error("Excel library missing (libs/exceljs.min.js).");await f();}catch(e){$("msg").textContent="Export failed: "+e.message;}};
const stamp=()=>new Date().toISOString().slice(0,19).replace(/[:T]/g,"-");
const exportOne=async s=>{dl(new Blob([VLC.reportHtml(s)],{type:"text/html"}),VLC.fname(s)+".html");$("msg").textContent="Report saved. Open it in a browser; Print > Save as PDF for a PDF. A same-named file is never overwritten (the browser adds (1)).";};
const exportAll=()=>guard(async()=>dl(await VLC.xlsxBlob(sessions),`Ventilator-Log-History-${stamp()}.xlsx`));
const exportZip=()=>guard(async()=>{const z=new JSZip(),used={};for(const s of sessions){let n=VLC.fname(s);used[n]=(used[n]||0)+1;if(used[n]>1)n+=`-${used[n]}`;z.file(n+".html",VLC.reportHtml(s));}
 z.file("Combined-History.xlsx",await VLC.xlsxBlob(sessions));dl(await z.generateAsync({type:"blob"}),`Ventilator-Reports-${stamp()}.zip`);});
const backup=()=>{dl(new Blob([JSON.stringify(VLC.makeBackup(sessions),null,1)],{type:"application/json"}),`Ventilator-Backup-${stamp()}.json`);localStorage.setItem("lastBackup",Date.now());remind();};
function remind(){const t=+localStorage.getItem("lastBackup")||0;$("remind").textContent=t?`Last backup: ${new Date(t).toLocaleString()}. Browser storage is not permanent, so export backups regularly.`:"Reminder: data lives only in this browser. Export a JSON backup regularly.";}
function ask(msg,opts){return new Promise(res=>{const d=$("dlg");$("dmsg").innerHTML=msg;$("dbtn").innerHTML=opts.map((o,i)=>`<button class="${i?"sec":""}" value="${o}">${o}</button>`).join("");d.onclose=()=>res(d.returnValue);d.showModal();$("dbtn").onclick=e=>{if(e.target.value)d.close(e.target.value);};});}
async function restore(file){
 try{const j=JSON.parse(await file.text()),plan=VLC.planRestore(sessions,j);if(!plan.ok)throw new Error(plan.error);
  const a=await ask(`Backup contains <b>${plan.total}</b> session(s): <b>${plan.fresh}</b> new, <b>${plan.duplicates}</b> duplicate(s). You currently have ${sessions.length}.<br><br><b>Merge</b> adds only new sessions (nothing is deleted or overwritten). <b>Replace</b> discards current data in favour of the backup.`,["Merge","Replace","Cancel"]);
  if(a==="Cancel"||!a)return;if(a==="Replace"&&!confirm("Replace ALL current sessions? This cannot be undone."))return;
  sessions=VLC.applyRestore(sessions,plan,j,a.toLowerCase());await save();render();$("msg").textContent=`Restore complete (${a.toLowerCase()}): now ${sessions.length} session(s).`;
 }catch(e){$("msg").textContent="Restore failed: "+e.message;}
}
$("go").onclick=()=>{const t=$("in").value;if(t.trim()){ingest([{text:t,label:"pasted text "+new Date().toLocaleTimeString()}]);$("in").value="";}};
$("files").onchange=e=>{const fs=[...e.target.files];e.target.value="";if(fs.length){const big=fs.reduce((a,f)=>a+f.size,0);if(big>200e6&&!confirm("Large batch ("+(big/1e6|0)+" MB). The browser may be slow or run out of memory. Continue?"))return;ingest(fs.map(f=>({file:f,label:f.name})));}};
$("xl").onclick=exportAll;$("zip").onclick=exportZip;$("bk").onclick=backup;$("rs").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f)restore(f);};
$("clr").onclick=async()=>{if(await ask("Delete ALL sessions from this browser? Export a backup first if needed.",["Delete all","Cancel"])==="Delete all"){sessions=[];await save();render();}};
(async()=>{try{sessions=((await kv("get"))||[]).map(VLC.normalize);}catch(e){}remind();render();})();
