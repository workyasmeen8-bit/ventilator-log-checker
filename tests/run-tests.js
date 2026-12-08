/* Run: npm i exceljs jszip && node tests/run-tests.js [path/to/real-log.txt]
   Fixture below is SYNTHETIC: it rebuilds the 2000->2026 clock-correction scenario from the lines quoted by the user. */
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
eval(fs.readFileSync(path.join(root,'js/lists.js'),'utf8').replace('const VLC_LISTS','global.VLC_LISTS'));
const VLC=require(path.join(root,'js/parser.js'));global.VLC=VLC;global.ExcelJS=require(path.join(root,'libs/exceljs.min.js'));global.JSZip=require(path.join(root,'libs/jszip.min.js'));
for(const f of['excel','report','backup'])eval(fs.readFileSync(path.join(root,`js/${f}.js`),'utf8').replace(/^const _ST/m,'global._ST'));
let pass=0,fail=0;const T=(n,c,x)=>{c?pass++:fail++;console.log((c?"PASS ":"FAIL ")+n+(c?"":"  -> "+x));};
const base=["Alarm system tests","Sys tubing tightness test","Air entry test","Obstruction valve test","Rinse tank test","Proximal flow test","Proximal pressure test","Proximal rinse flow test","Nebulizer valve test","O2 input tightness test","O2 input flow test","Adult Exhalation pressure test","Adult Pexp test","Blower pressure test","Blower flow test","Autozero vent test","Autozero airway test","Binary valve tests","User interface component test","Alarm Mon. stop watchdog test","Alarm Mon. fan error test","Alarm Mon. LEDs & buzzer test","Alarm Mon. ambient mode test","Alarm Mon. audio pause test","Alarm Mon. alarm LED test","Alarm system red lamp test","Alarm system yellow lamp test","Alarm system speaker test"];
const cals=["Adult Flow sensor calibration","O2 calibration","O2 offset calibration","Adult Exp offset calib","Adult Exp gain calib","Pvent_control gain calib","Paw gain calib","Pvent_monitor gain calib"];
// chronological entries: [date time, type, msg]
const E=[["2026-03-02 10:00:00","Power","On Service software"],["2026-03-02 10:05:00","Calibration","Adult Flow sensor calibration successful "],["2026-03-02 10:20:00","Power","Off Service software"],
["2000-01-08 09:35:05","Power","On Service software"],["2026-08-12 11:16:00","Config","Date/time changed 2000-01-08 09:35:18 => 2026-08-12 11:16:00"]];
let t=Date.parse("2026-08-12T11:20:00Z");const at=()=>{t+=30e3;return new Date(t).toISOString().slice(0,19).replace("T"," ");};
base.forEach(n=>{
 if(n==="Alarm system tests"){E.push([at(),"Test",n+" FAILED"]);E.push([at(),"Test",n+" PASSED"]);}
 else if(n==="Binary valve tests"){E.push([at(),"Test","Binary valve test FAILED (5)"]);E.push([at(),"Test",n+" PASSED"]);}
 else if(n==="Obstruction valve test")E.push([at(),"Test",n+" OK"]);
 else if(n==="Rinse tank test")E.push([at(),"Test",n+" completed"]);
 else E.push([at(),"Test",n+" PASSED"]);});
E.push([at(),"Test","Alarm Mon. tests FAILED"],[at(),"Test","Alarm Mon. tests PASSED"],[at(),"Test","Leak test PASSED"],[at(),"Test","Mystery check done"],[at(),"Test","Temperature CPU VU, max: 45.0°C, avg: 44.6°C"]);
cals.forEach(n=>E.push([at(),"Calibration",n+" successful 1000"]));
E.push([at(),"Calibration","Adult Flow sensor calibration FAILED "],[at(),"Power","Off Service software"]);
const mk=(entries,sn="12345")=>{const n=entries.length;return`----------------------------------------------------------\nModel:\t\t\t\tHAMILTON-C1\nS/N:\t\t\t\t${sn}\nExport timestamp:\t2026-08-12_13-00-00\nSW-Version:\t\t\t3.1.1\n\nCopyright (C) HAMILTON MEDICAL AG\n----------------------------------------------------------\n\n`+[...entries].reverse().map((e,i)=>`${String(i).padStart(3)}|${e[0]}|${e[1].padEnd(14)}|${e[2]}`).join("\n")+"\n";};
const LOG=mk(E);
const parts=VLC.split(LOG);T("one header = one file part",parts.length===1,parts.length);
const S=VLC.analyze(parts[0],"fixture",{acceptO2:true});
T("clock correction does NOT create an artificial session (2 sessions: 2026-03-02 and 2026-08-12)",S.length===2&&S[0].sessionDate==="2026-03-02"&&S[1].sessionDate==="2026-08-12",S.map(s=>s.sessionStart));
const M=S[1];
T("2000 event kept in main session with original timestamp",M.sessionStart.startsWith("2000-01-08 09:35:05"),M.sessionStart);
const svc=M.tests.find(x=>x.name==="On Service software");
T("2000-01-08 'On Service software' event preserved as Informational, not Passed",svc.attempts[0].date==="2000-01-08"&&svc.attempts[0].time==="09:35:05"&&svc.attempts[0].result==="Informational"&&svc.status==="Informational",JSON.stringify(svc.attempts[0]));
T("configurable session gap is stored and reflected in warning",VLC.analyze(parts[0],"gap",{gapHours:6})[0].sessionGapHours===6&&VLC.analyze(parts[0],"gap",{gapHours:6})[0].warnings.some(w=>/configurable 6-hour gap threshold/.test(w)));
const gapFixture=mk([["2026-08-12 08:00:00","Power","On Service software"],["2026-08-12 16:00:00","Power","Off Service software"]]);
T("session gap threshold changes inferred clustering (12h = 1; 6h = 2)",VLC.analyze(gapFixture,"gap12",{gapHours:12}).length===1&&VLC.analyze(gapFixture,"gap6",{gapHours:6}).length===2);
T("negated successful wording is not accepted as Passed",VLC.resultOf({msg:"Calibration unsuccessful",type:"Calibration"})[0]==="Needs Review"&&VLC.resultOf({msg:"Calibration not successful",type:"Calibration"})[0]==="Needs Review"&&VLC.resultOf({msg:"Test not FAILED",type:"Test"})[0]==="Needs Review");
T("clock correction recognised and explained",M.warnings.some(w=>/clock correction recorded: 2000-01-08 09:35:18 => 2026-08-12 11:16:00.*forward/.test(w)&&/did not create a new session/.test(w)));
T("session date = first post-correction event (2026-08-12), not 2000",M.sessionDate==="2026-08-12");
T("no false out-of-order warning across correction",!M.warnings.some(w=>/Out-of-order/.test(w)),M.warnings.filter(w=>/Out-of-order/.test(w)));
const bv=M.tests.find(x=>x.name==="Binary valve tests");
T("singular 'Binary valve test FAILED (5)' captured: 2 attempts, #1 Failed, latest Passed",bv.attempts.length===2&&bv.attempts[0].result==="Failed"&&bv.attempts[0].raw.includes("FAILED (5)")&&bv.status==="Passed",JSON.stringify(bv.attempts.map(a=>a.result)));
T("earlier Binary valve failure flagged for review",M.warnings.some(w=>/Binary valve tests: 1 earlier failed/.test(w)));
const al=M.tests.find(x=>x.name==="Alarm system tests");
T("repeated Failed then Passed: both kept with timestamps, latest Passed",al.attempts.length===2&&al.attempts[0].result==="Failed"&&al.attempts[1].result==="Passed"&&al.attempts[0].time<al.attempts[1].time);
T("'OK' is an explicit pass (Obstruction valve test)",M.tests.find(x=>x.name==="Obstruction valve test").status==="Passed");
const rt=M.tests.find(x=>x.name==="Rinse tank test");
T("entry without PASSED/OK/FAILED is Needs Review, not Passed",rt.status==="Needs Review"&&rt.attempts[0].result==="Needs Review",rt.status);
T("overall = Failed (latest Adult Flow sensor calibration failed; Failed outranks Needs Review)",M.result==="Failed",M.result);
const un=M.unlisted.map(u=>u.name);
T("unlisted entries preserved (successful and unclear)",un.includes("(Unlisted) Leak test")&&un.includes("(Unlisted) Mystery check done")&&M.unlisted.find(u=>u.name.includes("Mystery")).result==="Needs Review");
T("Temperature lines not silently dropped: counted in a warning",M.warnings.some(w=>/Temperature/.test(w)));
T("Alarm Monitor aggregate entries are separate group summaries, not unlisted individual tests",M.groupSummaries.length===2&&!M.unlisted.some(u=>u.name.includes("Alarm Mon. tests")));
T("Alarm Monitor failed-then-passed group summary is flagged for review",M.warnings.some(w=>/Alarm Mon. group summary.*earlier failed/.test(w)));
T("a recovered failed attempt requires session review when no current test failure overrides it",(()=>{const RE=E.filter(e=>!/^Alarm Mon\. tests/.test(e[2])&&!/Adult Flow sensor calibration FAILED/.test(e[2])&&!/Mystery check|Leak test/.test(e[2])).map(e=>e[2]==="Rinse tank test completed"?[e[0],e[1],"Rinse tank test PASSED"]:e);const X=VLC.analyze(mk(RE),"recovery",{});const main=X.find(x=>x.sessionDate==="2026-08-12");return !!main&&main.result==="Needs Review"&&main.warnings.some(w=>/earlier failed attempt/.test(w));})());
T("all calibration events kept (9)",M.cal.length===9,M.cal.length);
T("latest calibration EVENT is the later FAILED one",M.latestCalEvent.result==="Failed"&&M.latestCalEvent.type.startsWith("Adult Flow"),JSON.stringify(M.latestCalEvent));
T("latest SUCCESSFUL calibration kept separately and earlier",M.latestCalSuccess.result==="Passed"&&(M.latestCalSuccess.date+M.latestCalSuccess.time)<(M.latestCalEvent.date+M.latestCalEvent.time));
T("failed latest calibration raises a warning",M.warnings.some(w=>/LATEST CALIBRATION EVENT IS NOT SUCCESSFUL/.test(w)));
T("filename pattern",VLC.fname(M)==="HAMILTON-C1-12345-12-08-2026-Failed",VLC.fname(M));
T("model/SN/SW/export parsed (underscore export time)",M.model==="HAMILTON-C1"&&M.sn==="12345"&&M.sw==="3.1.1"&&M.exportTime==="13:00:00");
// duplicates / same serial
const S2=VLC.analyze(parts[0],"again",{});T("identical re-upload yields identical session hashes (duplicate detectable)",S2.every((s,i)=>s.hash===S[i].hash));
T("identical content with same S/N = same session (duplicate)",VLC.analyze(VLC.split(mk(E.slice(0,3)))[0],"x",{})[0].hash===S[0].hash);
const E3=E.slice(0,3).map((e,i)=>i?e:["2026-03-03 10:00:00",e[1],e[2]]);T("different session with same S/N has a different hash (kept separate)",VLC.analyze(VLC.split(mk(E3))[0],"x",{})[0].hash!==S[0].hash);
// uncertain: unparseable correction
const Eb=E.map(e=>e[1]==="Config"?[e[0],e[1],"Date/time changed (unreadable)"]:e);const Sb=VLC.analyze(VLC.split(mk(Eb))[0],"b",{});
T("unparseable correction is flagged for review (not guessed)",Sb.some(s=>s.warnings.some(w=>/could not be parsed/.test(w))));
// excel
(async()=>{
 const wb=VLC.workbook(S);fs.writeFileSync('/tmp/combined.xlsx',Buffer.from(await wb.xlsx.writeBuffer()));const r=new ExcelJS.Workbook();await r.xlsx.load(fs.readFileSync('/tmp/combined.xlsx'));
 T("workbook has the 4 required sheets",r.worksheets.map(w=>w.name).join()==="Session Summary,Detailed Test Results,Calibration History,Device History",r.worksheets.map(w=>w.name));
 const ss=r.getWorksheet("Session Summary"),hdr=ss.getRow(1).values.slice(1);
 T("Session Summary columns (8 required + latest calibration result/successful)",hdr.slice(0,8).join()==="Model,S/N,Session Date,Export Date & Time,Latest Calibration Date & Time,Overall Result,Calibration Engineer,Notes / Warnings"&&hdr.length===10,hdr.join());
 T("one summary row per session",ss.rowCount===3);
 T("Needs Review cell yellow (row 2), Failed cell red (row 3), header frozen, filter present",ss.getCell("F2").value==="Needs Review"&&ss.getCell("F2").fill.fgColor.argb==="FFFFEB9C"&&ss.getCell("F3").fill.fgColor.argb==="FFFFC7CE"&&ss.views[0].ySplit===1&&!!ss.autoFilter,ss.getCell("F2").value+" "+ss.getCell("F3").value);
 T("Calibration Engineer blank; sheet not protected (cells editable)",!ss.getCell("G3").value&&!ss.sheetProtection,JSON.stringify(ss.sheetProtection));
 const ds=r.getWorksheet("Detailed Test Results");const nAtt=S.reduce((a,s)=>a+s.tests.reduce((b,t)=>b+Math.max(1,t.attempts.length),0)+s.unlisted.length+(s.groupSummaries||[]).length,0);
 T("Detailed sheet: one row per attempt (+ Not Found + unlisted)",ds.rowCount===nAtt+1,ds.rowCount+" vs "+(nAtt+1));
 let sawFail=false,red=false;ds.eachRow(row=>{if(row.getCell(8).value==="Failed"){sawFail=true;red=row.getCell(8).fill.fgColor.argb==="FFFFC7CE";}});T("failed attempt rows exist and are red",sawFail&&red);
 T("Detailed Test Results includes Latest Valid Result",ds.getRow(1).getCell(10).value==="Latest Valid Result");
 T("informational service event rows have neutral-blue formatting",(()=>{let ok=false;ds.eachRow(row=>{if(row.getCell(8).value==="Informational"&&row.getCell(8).fill.fgColor.argb==="FFDDE7F7")ok=true;});return ok;})());
 T("2000 timestamp preserved in the sheet",(()=>{let ok=false;ds.eachRow(row=>{if(row.getCell(4).value==="On Service software"&&String(row.getCell(9).value).includes("2000-01-08"))ok=true;});return ok;})());
 const ch=r.getWorksheet("Calibration History");T("Calibration History has all events + engineer column",ch.rowCount===1+S.reduce((a,s)=>a+s.cal.length,0)&&ch.getRow(1).getCell(8).value==="Calibration Engineer");
 T("Device History: 2 rows, not merged",r.getWorksheet("Device History").rowCount===3);
 // html report
 M.engineer="A. Tester";const H=VLC.reportHtml(M);fs.writeFileSync('/tmp/report.html',H);
 T("individual report is a readable HTML document with key sections",/Session information/.test(H)&&/Latest calibration event/.test(H)&&/Latest successful calibration/.test(H)&&/A\. Tester/.test(H)&&/Every recorded attempt/.test(H)&&/FAILED \(5\)/.test(H)&&/2000-01-08 09:35:05/.test(H));
 const z=new JSZip();z.file("session.html",H);z.file("combined.xlsx",fs.readFileSync("/tmp/combined.xlsx"));const zb=await z.generateAsync({type:"nodebuffer"});const zr=await JSZip.loadAsync(zb);T("ZIP export structure can be generated and read back",!!zr.file("session.html")&&!!zr.file("combined.xlsx"));
 // backup / restore
 const B=JSON.parse(JSON.stringify(VLC.makeBackup(S)));let p=VLC.planRestore([],B);T("backup validates; all new into empty app",p.ok&&p.fresh===2&&p.duplicates===0);
 p=VLC.planRestore(S,B);T("restore detects duplicates against existing data",p.ok&&p.fresh===0&&p.duplicates===2);
 T("merge never deletes or overwrites",VLC.applyRestore(S,p,B,"merge").length===2&&VLC.applyRestore(S.slice(0,1),VLC.planRestore(S.slice(0,1),B),B,"merge").length===2);
 T("replace swaps in backup data",VLC.applyRestore([],p,B,"replace").length===2);
 const bad=JSON.parse(JSON.stringify(B));delete bad.sessions[0].tests;T("invalid structure rejected",!VLC.planRestore([],bad).ok);
 T("wrong file type rejected",!VLC.planRestore([],{hello:1}).ok);
 const old=JSON.parse(JSON.stringify(B));old.sessions.forEach(s=>{s.latestCal=s.latestCalSuccess;delete s.latestCalEvent;delete s.latestCalSuccess;});T("older (v2) backup normalised on restore",VLC.applyRestore([],VLC.planRestore([],old),old,"replace")[0].latestCalEvent!==undefined);
 T("engineer survives backup round-trip",VLC.applyRestore([],VLC.planRestore([],VLC.makeBackup([M])),VLC.makeBackup([M]),"replace")[0].engineer==="A. Tester");
 // real log (optional)
 const real=process.argv[2];if(real&&fs.existsSync(real)){const R=VLC.analyze(VLC.split(fs.readFileSync(real,'utf8'))[0],"real",{acceptO2:true});const L=R[R.length-1];
  console.log(`\nREAL LOG: ${R.length} session(s); ${L.model} S/N ${L.sn}; session ${L.sessionDate}; overall ${L.result}; counts ${JSON.stringify(L.counts)}; calibration events ${L.cal.length}; group summaries ${(L.groupSummaries||[]).length}; unlisted ${L.unlisted.length}`);
  T("real log: 2000-to-2026 clock correction is recognized and original date retained",R.length===1&&L.warnings.some(x=>/clock correction recorded: 2000-01-08 09:35:18 => 2026-08-12 11:16:00/.test(x))&&L.tests.some(t=>t.attempts.some(a=>a.date==="2000-01-08")));
  T("real log: singular Binary valve failure is captured",L.tests.find(t=>t.name==="Binary valve tests").attempts.some(a=>a.raw.includes("Binary valve test FAILED (5)")));
  T("real log: Alarm Monitor group summary is retained separately",L.groupSummaries.length===2&&!L.unlisted.some(u=>u.name.includes("Alarm Mon. tests")));
  T("real log: service software events are informational, not passed tests",L.counts.Informational===2&&L.tests.filter(t=>t.name.includes("Service software")).every(t=>t.status==="Informational"));
  const realW=VLC.workbook(R);const realBuf=Buffer.from(await realW.xlsx.writeBuffer());const realRead=new ExcelJS.Workbook();await realRead.xlsx.load(realBuf);T("real log: Excel workbook contains all 10 calibration events and 2 group-summary rows",realRead.getWorksheet("Calibration History").rowCount===11&&realRead.getWorksheet("Detailed Test Results").rowCount>1+L.tests.length);}
 console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
})();
