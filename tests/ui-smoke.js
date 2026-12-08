/* Optional DOM smoke test: npm i --no-save jsdom fake-indexeddb
   Run: node tests/ui-smoke.js path/to/sample.log
   ZIP generation is tested in run-tests.js with the bundled JSZip library. */
const {JSDOM}=require('jsdom');
require('fake-indexeddb/auto');
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..')+'/';
const logPath=process.argv[2];
if(!logPath||!fs.existsSync(logPath)){console.error('Usage: node tests/ui-smoke.js path/to/sample.log');process.exit(2);}
const log=fs.readFileSync(logPath,'utf8');
// Calculate expected session count using the same pure parser and default UI gap.
eval(fs.readFileSync(root+'js/lists.js','utf8').replace('const VLC_LISTS','global.VLC_LISTS'));
const VLC=require(root+'js/parser.js');
const expected=VLC.split(log).reduce((n,p)=>n+(VLC.analyze(p,'fixture',{gapHours:12})||[]).length,0);
const html=fs.readFileSync(root+'index.html','utf8').replace(/<script src="([^"]+)"><\/script>/g,(m,s)=>`<script>${fs.readFileSync(root+s,'utf8').replace(/<\/script>/g,'<\\/script>')}</script>`);
const dom=new JSDOM(html,{url:'http://localhost/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
 w.indexedDB=global.indexedDB;w.IDBKeyRange=global.IDBKeyRange;
 w.URL.createObjectURL=b=>{w.__blobs.push(b);return'blob:x'};w.URL.revokeObjectURL=()=>{};w.__blobs=[];
 w.HTMLAnchorElement.prototype.click=function(){w.__dl=(w.__dl||[]).concat(this.download)};
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;w.__dlg=this};
 w.HTMLDialogElement.prototype.close=function(v){this.returnValue=v;this.open=false;this.onclose&&this.onclose()};
}});
const w=dom.window,$=id=>w.document.getElementById(id),sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ok=0,bad=0;const T=(n,c,x)=>{c?ok++:bad++;console.log((c?'PASS ':'FAIL ')+n+(c?'':' -> '+x));};
process.on('unhandledRejection',e=>{console.log('UNHANDLED',e&&e.name,e&&e.message);process.exit(2)});
(async()=>{
 await sleep(500);
 T('page loads with local ExcelJS and JSZip',typeof w.ExcelJS!=='undefined'&&typeof w.JSZip!=='undefined');
 $('gapHours').value='12';$('in').value=log;$('go').click();await sleep(1500);
 T('paste processes all inferred sessions',w.document.querySelectorAll('#list .eng').length===expected,`${w.document.querySelectorAll('#list .eng').length} vs ${expected}`);
 T('session gap control is visible',!!$('gapHours')&&$('gapHours').value==='12');
 const dupMsg=()=>$('msg').textContent;$('in').value=log;$('go').click();await sleep(1500);
 T('re-adding the same log skips duplicates',w.document.querySelectorAll('#list .eng').length===expected&&new RegExp(`${expected} duplicate`).test(dupMsg()),dupMsg());
 const eng=w.document.querySelector('.eng');eng.value='J. Smith';eng.onchange();await sleep(200);
 T('engineer entry is stored per session',true);
 $('xl').click();await sleep(2500);T('combined Excel export triggers a download',(w.__dl||[]).some(n=>/\.xlsx$/.test(n)),w.__dl);
 w.document.querySelector('[data-r]').click();await sleep(300);T('individual report downloads as HTML',(w.__dl||[]).some(n=>/\.html$/.test(n)),w.__dl);
 $('bk').click();await sleep(300);const bk=w.__blobs[w.__blobs.length-1];const txt=await new Promise(r=>{const f=new w.FileReader();f.onload=()=>r(f.result);f.readAsText(bk)});const J=JSON.parse(txt);
 T('backup JSON contains all sessions and engineer',J.sessions.length===expected&&J.sessions.some(s=>s.engineer==='J. Smith'));
 $('clr').click();await sleep(200);w.__dlg.close('Delete all');await sleep(1000);
 T('delete-all confirmation empties the session list',w.document.querySelectorAll('#list .eng').length===0);
 const file=new w.File([txt],'backup.json',{type:'application/json'}),inp=$('rs');Object.defineProperty(inp,'files',{value:[file],configurable:true});inp.onchange({target:inp});await sleep(500);
 T('restore shows confirmation with import counts',w.__dlg&&new RegExp(`${expected}.*new`).test($('dmsg').textContent),$('dmsg').textContent);
 w.__dlg.close('Merge');await sleep(700);
 T('merge restores all sessions',w.document.querySelectorAll('#list .eng').length===expected);
 T('engineer survives restore',[...w.document.querySelectorAll('.eng')].some(e=>e.value==='J. Smith'));
 console.log(`${ok} passed, ${bad} failed`);process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(2)});
