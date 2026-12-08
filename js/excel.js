/* Excel export (ExcelJS, bundled locally). Calibration Engineer cells are left unlocked/editable. */
VLC.FILL={Passed:"FFC6EFCE","Needs Review":"FFFFEB9C",Failed:"FFFFC7CE","Not Found":"FFD9D9D9",Informational:"FFDDE7F7"};
VLC.FONT={Passed:"FF006100","Needs Review":"FF9C5700",Failed:"FF9C0006","Not Found":"FF404040",Informational:"FF334E8C"};
VLC.dt=(d)=>d?new Date(d+"T00:00:00Z"):"";
VLC.workbook=sessions=>{
 const wb=new ExcelJS.Workbook();wb.creator="Ventilator Log Checker";
 const sheet=(name,cols,rows,resCols,wide)=>{
  const ws=wb.addWorksheet(name,{views:[{state:"frozen",ySplit:1}],pageSetup:{orientation:"landscape",fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:"1:1"}});
  ws.columns=cols.map(([h,w,f])=>({header:h,width:w,style:f?{numFmt:f}:{}}));
  const hr=ws.getRow(1);hr.font={bold:true,color:{argb:"FFFFFFFF"}};hr.alignment={vertical:"middle",wrapText:true};
  hr.eachCell(c=>c.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF2457C5"}});
  rows.forEach(r=>ws.addRow(r));
  ws.autoFilter={from:{row:1,column:1},to:{row:1,column:cols.length}};
  ws.eachRow((row,n)=>{if(n>1){row.alignment={vertical:"top",wrapText:true};resCols.forEach(c=>{const cell=row.getCell(c),v=cell.value;if(VLC.FILL[v]){cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:VLC.FILL[v]}};cell.font={bold:true,color:{argb:VLC.FONT[v]}};}});}});
  (wide||[]).forEach(c=>ws.getColumn(c).alignment={wrapText:true,vertical:"top"});
  return ws;};
 const S=[...sessions].sort((a,b)=>(a.model+a.sn+a.sessionDate).localeCompare(b.model+b.sn+b.sessionDate));
 const D="dd/mm/yyyy";
 const ex=s=>s.exportDate?s.exportDate.split("-").reverse().join("/")+(s.exportTime?" "+s.exportTime:""):"";
 const lc=x=>x?x.date.split("-").reverse().join("/")+" "+x.time:"";
 sheet("Session Summary",[["Model",16],["S/N",14],["Session Date",14,D],["Export Date & Time",20],["Latest Calibration Date & Time",24],["Overall Result",15],["Calibration Engineer",24],["Notes / Warnings",90],["Latest Calibration Result",18],["Latest Successful Calibration",24]],
  S.map(s=>[s.model,s.sn,VLC.dt(s.sessionDate),ex(s),lc(s.latestCalEvent),s.result,s.engineer||"",(s.sw?`Software ${s.sw}. `:"")+s.warnings.join("\n"),s.latestCalEvent?s.latestCalEvent.result:"Not Found",lc(s.latestCalSuccess)]),[6,9]);
 const det=[];S.forEach(s=>{s.tests.forEach(t=>t.attempts.length?t.attempts.forEach(a=>det.push([s.model,s.sn,VLC.dt(s.sessionDate),t.name,a.n,VLC.dt(a.date),a.time,a.result,a.raw,t.latestValidResult||"Not Found"])):det.push([s.model,s.sn,VLC.dt(s.sessionDate),t.name,"","","","Not Found","(no matching log entry)","Not Found"]));(s.groupSummaries||[]).forEach(u=>det.push([s.model,s.sn,VLC.dt(s.sessionDate),u.name,u.n,VLC.dt(u.date),u.time,u.result,u.raw,(s.groupSummaries[s.groupSummaries.length-1]||{}).result||"Needs Review"]));(s.unlisted||[]).forEach(u=>det.push([s.model,s.sn,VLC.dt(s.sessionDate),u.name,u.n,VLC.dt(u.date),u.time,u.result,u.raw,u.result]));});
 sheet("Detailed Test Results",[["Model",16],["S/N",14],["Session Date",14,D],["Test Name",40],["Attempt Number",10],["Exact Test Date",14,D],["Exact Test Time",12],["Result",14],["Original Log Entry",80],["Latest Valid Result",18]],det,[8,10]);
 const cal=[];S.forEach(s=>s.cal.forEach(c=>cal.push([s.model,s.sn,c.type,VLC.dt(c.date),c.time,c.result,c.raw,s.engineer||""])));
 sheet("Calibration History",[["Model",16],["S/N",14],["Calibration Type",34],["Exact Date",14,D],["Exact Time",12],["Result",14],["Original Log Entry",80],["Calibration Engineer",24]],cal,[6]);
 sheet("Device History",[["Model",16],["S/N",14],["Session Date",14,D],["Export Timestamp",20],["Overall Result",15],["Latest Calibration Event",22],["Calibration Engineer",24],["Relevant Warnings",90],["Latest Calibration Result",18],["Latest Successful Calibration",24]],
  S.map(s=>[s.model,s.sn,VLC.dt(s.sessionDate),ex(s),s.result,lc(s.latestCalEvent),s.engineer||"",s.warnings.join("\n"),s.latestCalEvent?s.latestCalEvent.result:"Not Found",lc(s.latestCalSuccess)]),[5,8]);
 return wb;
};
VLC.xlsxBlob=async sessions=>new Blob([await VLC.workbook(sessions).xlsx.writeBuffer()],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
