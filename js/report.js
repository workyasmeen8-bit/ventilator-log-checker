/* Readable, printable single-session report (self-contained HTML; use Print > Save as PDF if a PDF is wanted). */
VLC.esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
VLC.reportHtml=s=>{
 const e=VLC.esc,C={Passed:"#0a7a3d;background:#dcf5e5","Failed":"#b42318;background:#fde4e1","Needs Review":"#92600a;background:#fdf0d5","Not Found":"#475467;background:#e4e7ec","Informational":"#334e8c;background:#e8eefc"};
 const pill=r=>`<span class="p" style="color:${C[r]}">${e(r)}</span>`,dm=d=>d?d.split("-").reverse().join("/"):"";
 const ce=x=>x?`${e(x.type)}: ${pill(x.result)} at ${dm(x.date)} ${e(x.time)}`:"none recorded";
 const rowsL=s.tests.map(t=>{const l=t.attempts[t.attempts.length-1];return`<tr><td>${e(t.name)}</td><td>${pill(t.status)}</td><td>${pill(t.latestValidResult||"Not Found")}</td><td>${t.attempts.length}</td><td>${l?dm(l.date)+" "+e(l.time):""}</td><td>${e(t.note)}</td></tr>`;}).join("");
 const att=[...s.tests.filter(t=>t.attempts.length),{name:"",attempts:[]}].flatMap(t=>t.attempts.map(a=>({t:t.name,...a})))
  .concat((s.unlisted||[]).map(u=>({t:u.name,...u}))).map(a=>`<tr><td>${e(a.t)}</td><td>${a.n}</td><td>${dm(a.date)}</td><td>${e(a.time)}</td><td>${pill(a.result)}</td><td><code>${e(a.raw)}</code></td></tr>`).join("");
 const groups=(s.groupSummaries||[]).map(a=>`<tr><td>${e(a.name)}</td><td>${a.n}</td><td>${dm(a.date)}</td><td>${e(a.time)}</td><td>${pill(a.result)}</td><td><code>${e(a.raw)}</code></td></tr>`).join("");
 const cal=s.cal.map(c=>`<tr><td>${e(c.type)}</td><td>${dm(c.date)}</td><td>${e(c.time)}</td><td>${pill(c.result)}</td><td><code>${e(c.raw)}</code></td></tr>`).join("");
 const earlier=s.tests.filter(t=>t.attempts.some(a=>a.result==="Failed")).map(t=>`<li><b>${e(t.name)}</b>: ${t.attempts.filter(a=>a.result==="Failed").map(a=>dm(a.date)+" "+e(a.time)).join(", ")} failed; latest ${pill(t.status)}</li>`).join("");
 return`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(VLC.fname(s))}</title><style>
body{font:14px/1.45 Arial,sans-serif;color:#1b1f24;max-width:960px;margin:20px auto;padding:0 14px}h1{font-size:22px;margin:0}h2{font-size:16px;border-bottom:2px solid #2457c5;padding-bottom:3px;margin:22px 0 8px}
table{border-collapse:collapse;width:100%;font-size:12.5px;margin-bottom:6px}th,td{border:1px solid #cfd4dc;padding:4px 7px;text-align:left;vertical-align:top}th{background:#2457c5;color:#fff}tr{break-inside:avoid}
.p{display:inline-block;padding:1px 9px;border-radius:99px;font-weight:bold;font-size:12px;white-space:nowrap}code{font-size:11.5px;word-break:break-all}dl{display:grid;grid-template-columns:230px 1fr;gap:3px 10px;margin:0}dt{font-weight:bold}dd{margin:0}.big{font-size:15px}
@media print{body{margin:0}@page{size:A4;margin:12mm}}</style></head><body>
<h1>Ventilator Service Log Report</h1><p>${e(s.model)} · S/N ${e(s.sn)} · Overall ${pill(s.result)}</p>
<h2>Session information</h2><dl><dt>Model</dt><dd>${e(s.model)}</dd><dt>Serial number</dt><dd>${e(s.sn)}</dd><dt>Session date</dt><dd>${dm(s.sessionDate)}</dd><dt>Logged session span (original timestamps)</dt><dd>${e(s.sessionStart)} to ${e(s.sessionEnd)}</dd><dt>Export timestamp</dt><dd>${dm(s.exportDate)} ${e(s.exportTime)}</dd><dt>Software version</dt><dd>${e(s.sw)||"not available"}</dd><dt>Source file</dt><dd>${e(s.source)}</dd>
<dt>Test results</dt><dd>${["Passed","Failed","Needs Review","Not Found","Informational"].map(k=>`${pill(k)} ${s.counts[k]||0}`).join(" &nbsp; ")}</dd></dl>
<h2>Calibration</h2><dl class="big"><dt>Latest calibration event</dt><dd>${ce(s.latestCalEvent)}</dd><dt>Latest successful calibration</dt><dd>${ce(s.latestCalSuccess)}</dd><dt>Calibration engineer</dt><dd>${e(s.engineer)||"(not entered)"}</dd></dl>
<h2>Warnings and review notes (${s.warnings.length})</h2>${s.warnings.length?"<ul>"+s.warnings.map(w=>`<li>${e(w)}</li>`).join("")+"</ul>":"<p>None.</p>"}
${earlier?`<h2>Earlier failed attempts</h2><ul>${earlier}</ul>`:""}
<h2>Latest result per test</h2><table><tr><th>Test</th><th>Latest event status</th><th>Latest valid result</th><th>Attempts</th><th>Latest attempt</th><th>Note</th></tr>${rowsL}</table>
<h2>Group summary events (not individually scored)</h2><table><tr><th>Summary</th><th>#</th><th>Date</th><th>Time</th><th>Result</th><th>Original log entry</th></tr>${groups||'<tr><td colspan="6">No group summary events</td></tr>'}</table>
<h2>Every recorded attempt</h2><table><tr><th>Test</th><th>#</th><th>Date</th><th>Time</th><th>Result</th><th>Original log entry</th></tr>${att}</table>
<h2>Calibration history</h2><table><tr><th>Type</th><th>Date</th><th>Time</th><th>Result</th><th>Original log entry</th></tr>${cal||'<tr><td colspan="5">No calibration events</td></tr>'}</table>
<p style="color:#667085;font-size:12px">Generated ${new Date().toLocaleString()} by Ventilator Log Checker. Timestamps are shown exactly as logged by the device; none were altered.</p></body></html>`;};
