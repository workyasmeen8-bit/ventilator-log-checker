/* Backup / restore logic (pure functions, no DOM) so it can be tested. */
const _OVERALL=["Passed","Failed","Not Found","Needs Review"];
const _ATTEMPT=[..._OVERALL,"Informational"];
VLC.normalize=s=>{const o=JSON.parse(JSON.stringify(s));o.unlisted=o.unlisted||[];o.groupSummaries=o.groupSummaries||[];o.counts=o.counts||{Passed:0,Failed:0,"Not Found":0,"Needs Review":0,Informational:0};if(o.counts.Informational===undefined)o.counts.Informational=0;
 if(!o.latestCalEvent){o.latestCalEvent=(o.cal||[]).slice(-1)[0]||null;}
 if(!o.latestCalSuccess){o.latestCalSuccess=o.latestCal||[...(o.cal||[])].reverse().find(x=>x.result==="Passed")||null;}
 delete o.latestCal;o.engineer=o.engineer||"";return o;};
VLC.makeBackup=sessions=>({app:"ventilator-log-checker",version:3,exported:new Date().toISOString(),sessions:sessions.map(s=>JSON.parse(JSON.stringify(s)))});
VLC.validateSession=s=>{
 if(!s||typeof s!=="object")return"not an object";
 for(const k of["hash","model","sn","sessionDate","result"])if(typeof s[k]!=="string")return"missing "+k;
 if(!_OVERALL.includes(s.result))return"bad overall result";
 if(!Array.isArray(s.tests)||!Array.isArray(s.cal)||!Array.isArray(s.warnings))return"missing tests/cal/warnings";
 for(const t of s.tests){if(!t||typeof t.name!=="string"||!Array.isArray(t.attempts))return"bad test record";
  for(const a of t.attempts)if(!a||!a.date||!a.time||!_ATTEMPT.includes(a.result)||typeof a.raw!=="string")return"bad attempt in "+t.name;}
 for(const u of s.unlisted||[])if(!u||!u.date||!u.time||!_ATTEMPT.includes(u.result)||typeof u.raw!=="string")return"bad unlisted event";
 for(const c of s.cal)if(!c||!c.date||!c.time||!_ATTEMPT.includes(c.result)||typeof c.raw!=="string")return"bad calibration event";
 for(const g of s.groupSummaries||[])if(!g||!g.date||!g.time||!_ATTEMPT.includes(g.result)||typeof g.raw!=="string")return"bad group summary event";
 return null;};
VLC.planRestore=(existing,j)=>{
 if(!j||j.app!=="ventilator-log-checker"||!Array.isArray(j.sessions))return{ok:false,error:"Not a Ventilator Log Checker backup."};
 for(let i=0;i<j.sessions.length;i++){const e=VLC.validateSession(j.sessions[i]);if(e)return{ok:false,error:`Session ${i+1} invalid (${e}). Nothing imported.`};}
 const have=new Set(existing.map(s=>s.hash)),seen=new Set(),fresh=[];
 j.sessions.forEach(s=>{if(!have.has(s.hash)&&!seen.has(s.hash)){seen.add(s.hash);fresh.push(s);}});
 return{ok:true,total:j.sessions.length,fresh:fresh.length,duplicates:j.sessions.length-fresh.length,freshSessions:fresh};};
VLC.applyRestore=(existing,plan,j,mode)=>mode==="merge"?[...existing,...plan.freshSessions.map(VLC.normalize)]:j.sessions.map(VLC.normalize);
