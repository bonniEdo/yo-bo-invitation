// Bound to the response spreadsheet. Only doGet and weddingReply are web entry points.
const W_NAMES = ['賓客邀請名單','專屬回覆','賓客回覆整理','基隆遊覽車','紙本喜帖','婚禮統計總表','桌次安排'];
const W_COLS = [
 ['姓名','顯示稱呼','邀請留言','預設人數','提供基隆接駁','邀請 ID','專屬連結','回覆狀態','對應舊回覆列號','停用連結'],
 ['時間','姓名','意願','人數','留言及需求','邀請 ID'],
 ['時間','姓名','意願','出席人數','葷食','素食','嬰兒椅','兒童餐具','接駁','去程','回程','喜帖','寄送地址','留言','邀請 ID','來源','核對'],
 ['姓名','出席人數','去程','回程','接駁','來源','核對'],
 ['姓名','喜帖','地址','來源'],
 ['統計項目','數量'],
 ['邀請 ID 或來源','姓名','桌號','人數','備註']
];
const W_SOURCE = 1113963192;
function weddingBook_(){
 return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('wedding.book'));
}
function weddingSheet_(book,n){
 const id=PropertiesService.getScriptProperties().getProperty('wedding.tab.'+n);
 const sheet=id && book.getSheetById(Number(id));
 if(!sheet || sheet.getSheetId()===W_SOURCE || sheet.getRange(1,1,1,W_COLS[n].length).getValues()[0].join('|')!==W_COLS[n].join('|'))
   throw Error('請檢查工作表和欄位 '+W_NAMES[n]);
 return sheet;
}
function weddingRows_(sheet,width){
 return sheet.getLastRow()<2 ? [] : sheet.getRange(2,1,sheet.getLastRow()-1,width).getValues();
}
function weddingLock_(fn){
 const lock=LockService.getScriptLock();
 lock.waitLock(15000);
 try{return fn();}finally{SpreadsheetApp.flush();lock.releaseLock();}
}
function weddingSetup_(){
 const book=SpreadsheetApp.getActiveSpreadsheet(), props=PropertiesService.getScriptProperties();
 const source=book.getSheetById(W_SOURCE);
 if(!source || !String(source.getRange('A1').getValue()).includes('時間')) throw Error('找不到指定的原始回覆分頁，請確認 gid 和標題。');
 if(props.getProperty('wedding.book') && props.getProperty('wedding.book')!==book.getId()) throw Error('此專案已連結其他試算表');
 W_NAMES.forEach((name,i)=>{
   if(!props.getProperty('wedding.tab.'+i) && book.getSheetByName(name)) throw Error('已有同名工作表，請先重新命名 '+name);
 });
 props.setProperty('wedding.book',book.getId());
 W_NAMES.forEach((name,i)=>{
   if(props.getProperty('wedding.tab.'+i)) return;
   const sh=book.insertSheet(name);
   sh.getRange(1,1,1,W_COLS[i].length).setValues([W_COLS[i]]).setBackground('#754434').setFontColor('#fffaf0').setFontWeight('bold');
   sh.setFrozenRows(1);sh.setColumnWidths(1,W_COLS[i].length,142);sh.setRowHeight(1,38);
   if(i===0){sh.setColumnWidth(3,260);sh.setColumnWidth(7,300);sh.getRange('E2:E').setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());sh.getRange('J2:J').setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());}
   if(i===5)sh.setColumnWidth(1,250);
   props.setProperty('wedding.tab.'+i,String(sh.getSheetId()));
 });
 const existing=ScriptApp.getProjectTriggers().map(t=>t.getHandlerFunction());
 if(!existing.includes('weddingRefresh_')) ScriptApp.newTrigger('weddingRefresh_').forSpreadsheet(book).onFormSubmit().create();
 if(!existing.includes('weddingEdit_')) ScriptApp.newTrigger('weddingEdit_').forSpreadsheet(book).onEdit().create();
 weddingRefresh_();
}
function weddingEdit_(e){
 const id=e.range.getSheet().getSheetId();
 if(id===W_SOURCE || id===Number(PropertiesService.getScriptProperties().getProperty('wedding.tab.0'))) weddingRefresh_();
}
function weddingRefresh_(){weddingLock_(()=>weddingBuild_(weddingBook_()));}
function weddingText_(v){return typeof v==='string' && /^[=+@-]/.test(v) ? "'"+v : v;}
function weddingWrite_(sh,rows,width){
 const before=sh.getLastRow()-1;
 if(rows.length>=sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(),rows.length-sh.getMaxRows()+1);
 if(rows.length)sh.getRange(2,1,rows.length,width).setValues(rows.map(r=>r.map(weddingText_)));
 if(before>rows.length)sh.getRange(2+rows.length,1,before-rows.length,width).clearContent();
}
function weddingParse_(row,source,id){
 const [date,name,answer,count,body]=row;
 const fields={},notes=[];
 String(body||'').split(/\r?\n/).forEach(line=>{
   const m=line.match(/^【(出席人數|葷素人數|嬰兒椅|兒童餐具|基隆遊覽車|喜帖形式|喜帖寄送地址|沿用資料|去程|回程)】(.*)$/);
   if(m)fields[m[1]]=m[2].trim();else notes.push(line);
 });
 const state=/^(肯定去|出席$)/.test(answer)?'出席':/無法|不出席/.test(answer)?'不出席':/猶豫|我想想|尚未確定|未定/.test(answer)?'未定':'待核對';
 const number=v=>{const m=String(v??'').match(/^([0-9]+)\s*(?:位|份|張)?$/);return m?Number(m[1]):'';};
 const attending=state==='出席', n=attending?number(fields.出席人數||count):0;
 const meal=(fields.葷素人數||'').match(/(\d+)\s*葷.*?(\d+)\s*素/);
 const bus=fields.基隆遊覽車||'';
 const old=bus.match(/需要搭乘[，, ]*\s*(\d+)\s*位/);
 let out='',back='',mode='待確認';
 if(!attending || /自行前往|不需要/.test(bus)){out=back=0;mode=attending?'自行前往':'—';}
 else if(old){out=back=Number(old[1]);mode='舊制來回';}
 else if(fields.去程!==undefined && fields.回程!==undefined){
   out=number(fields.去程);back=number(fields.回程);
   mode=out&&back?'來回':out?'只去程':back?'只回程':'自行前往';
 }
 const warn=[];
 if(state==='待核對'||attending&&!n)warn.push('出席待確認');
 if(attending&&(!meal||Number(meal[1])+Number(meal[2])!==n))warn.push('餐點待確認');
 if(attending&&(out===''||back===''||out>n||back>n)){out=back='';mode='待確認';warn.push('接駁待確認');}
 const format=attending?fields.喜帖形式||'':'',address=attending?fields.喜帖寄送地址||'':'';
 if(format.includes('紙本')&&!address)warn.push('缺地址');
 const parsed=[date,name,state,n,attending&&meal?+meal[1]:'',attending&&meal?+meal[2]:'',attending?number(fields.嬰兒椅):'',attending?number(fields.兒童餐具):'',mode,out,back,format,address,notes.join('\n'),id,source,warn.join('、')];
 parsed.keep=String(fields.沿用資料||'').split('、');
 return parsed;
}
function weddingLatest_(records){
 const latest=new Map(),names=new Map();
 for(const r of records.slice().sort((a,b)=>new Date(a[0])-new Date(b[0]))){
   const key=r[14]||r[15],prev=latest.get(key);
   // Resolve retained private fields only within the same invitation history.
   if(prev && r[14] && r.keep){
     if(r.keep.includes('地址') && !r[12] && r[11].includes('紙本') && prev[12]){
       r[12]=prev[12];
       r[16]=r[16].split('、').filter(x=>x!=='缺地址').join('、');
     }
     if(r.keep.includes('留言') && !r[13])r[13]=prev[13];
     if(r.keep.includes('接駁') && r[2]==='出席' && Math.max(prev[9],prev[10])<=r[3]){
       [r[8],r[9],r[10]]=[prev[8],prev[9],prev[10]];
     }
   }
   latest.set(key,r);
 }
 const rows=[...latest.values()];
 rows.forEach(r=>names.set(r[1],(names.get(r[1])||0)+1));
 rows.forEach(r=>{if(names.get(r[1])>1)r[16]=[r[16],'同名待核對'].filter(Boolean).join('、');});
 return rows;
}
function weddingBuild_(book){
 const tabs=W_NAMES.map((_,i)=>weddingSheet_(book,i));
 const guests=weddingRows_(tabs[0],10),ids=new Set(),links=new Map();
 const url='https://bonniedo.github.io/yo-bo-invitation/survey-preview/?share=proposal#invite=';
 guests.forEach(g=>{
   if(!g[0])return;
   if(!g[5])g[5]=Utilities.getUuid();
   if(ids.has(g[5]))throw Error('邀請 ID 重複，請確認名單');
   ids.add(g[5]);
   String(g[8]||'').split(/[,，、 ]+/).filter(Boolean).forEach(i=>{
     if(!/^\d+$/.test(i)||Number(i)<2||links.has(+i))throw Error('舊回覆列號錯誤或重複 '+i);
     links.set(+i,g[5]);
   });
 });
 const raw=weddingRows_(book.getSheetById(W_SOURCE),5);
 const records=[];
 raw.forEach((r,i)=>{
   if(!r[0]||!r[1])return;
   const tag=String(r[4]||'').match(/\r?\n【邀請 ID】([a-f0-9-]{36})\s*$/i);
   const id=tag&&ids.has(tag[1])?tag[1]:'';
   const copy=r.slice();
   if(id)copy[4]=r[4].slice(0,tag.index).replace(/\r?\n【回覆編號】[a-f0-9]{32}$/i,'');
   records.push(weddingParse_(copy,'原始 '+(i+2),links.get(i+2)||id));
 });
 weddingRows_(tabs[1],6).forEach((r,i)=>{if(r[0]&&r[1])records.push(weddingParse_(r,'專屬 '+(i+2),r[5]));});
 const rows=weddingLatest_(records),yes=rows.filter(r=>r[2]==='出席');
 const states=new Map(rows.filter(r=>r[14]).map(r=>[r[14],r[2]==='未定'?'還在考慮':r[2]]));
 if(guests.length)tabs[0].getRange(2,6,guests.length,3).setValues(guests.map(g=>[g[5],g[0]&&!g[9]?url+g[5]:'',g[0]?states.get(g[5])||'未回覆':'']));
 weddingWrite_(tabs[2],rows,17);
 weddingWrite_(tabs[3],yes.filter(r=>r[9]||r[10]||r[8]==='待確認').map(r=>[r[1],r[3],r[9],r[10],r[8],r[15],r[16]]),7);
 const paper=yes.filter(r=>r[11].includes('紙本'));
 weddingWrite_(tabs[4],paper.map(r=>[r[1],r[11],r[12],r[15]]),4);
 const sum=i=>yes.reduce((s,r)=>s+Number(r[i]),0);
 weddingWrite_(tabs[5],[['邀請名單組數',ids.size],['名單未回覆組數',guests.filter(g=>g[0]&&!states.has(g[5])).length],['已回覆未定組數',rows.filter(r=>r[2]==='未定').length],['出席人數',sum(3)],['葷食',sum(4)],['素食',sum(5)],['嬰兒椅',sum(6)],['兒童餐具',sum(7)],['基隆去程座位',sum(9)],['基隆回程座位',sum(10)],['接駁待確認組數',yes.filter(r=>r[8]==='待確認').length],['紙本喜帖份數',paper.length],['待核對紀錄',rows.filter(r=>r[16]).length],['未配對舊回覆',rows.filter(r=>!r[14]).length]],2);
}

function weddingGuest_(book,token){
 if(typeof token!=='string'||!(/^[a-f0-9-]{36}$/i.test(token)))return null;
 const matches=weddingRows_(weddingSheet_(book,0),12).filter(g=>g[5]===token);
 return matches.length===1&&matches[0][0]&&!matches[0][9]?matches[0]:null;
}
function weddingSummary_(book,id){
 const r=weddingRows_(weddingSheet_(book,2),17).find(row=>row[14]===id);
 if(!r)return null;
 const number=v=>v!=='' && Number.isSafeInteger(+v) && +v>=0 ? +v : null;
 const city=String(r[12]||'').match(/^(?:[0-9]{3,6}\s*)?([一-龥]{2,3}[縣市])/);
 return {
   guestName:String(r[1]),attendance:({'出席':'yes','不出席':'no','未定':'maybe'})[r[2]]||'unknown',
   guestCount:number(r[3]),vegetarianCount:number(r[5]),highchairCount:number(r[6]),tablewareCount:number(r[7]),
   out:number(r[9]),back:number(r[10]),invitationFormat:String(r[11]).includes('紙本')?'paper':r[11]?'digital':'',
   maskedAddress:r[12]?(city?city[1]:'')+'••••••':'',hasMessage:!!r[13]
 };
}
// Check the raw Forms row without waiting for the reporting trigger or its lock.
function weddingReceived_(book,id,receipt){
 if(!/^[a-f0-9]{32}$/.test(receipt))return false;
 const sheet=book.getSheetById(W_SOURCE);
 const last=sheet.getLastRow();
 const suffix='\n【回覆編號】'+receipt+'\n【邀請 ID】'+id;
 const start=Math.max(2,last-49);
 const contains=(row,count)=>count>0 && sheet.getRange(row,5,count,1).getValues()
   .some(([body])=>String(body).replace(/\r\n/g,'\n').trimEnd().endsWith(suffix));
 return contains(start,last-start+1)||contains(2,start-2);
}
function doGet(e){
 const book=weddingBook_();
 const guest=weddingGuest_(book,e.parameter.invite);
 if(e.parameter.view==='greeting'){
   if(e.parameter.receipt!==undefined){
     const received=!!guest && weddingReceived_(book,guest[5],e.parameter.receipt);
     return ContentService.createTextOutput(JSON.stringify({active:!!guest,received})).setMimeType(ContentService.MimeType.JSON);
   }
   const data=guest ? {active:true,easyRead:guest[11]===true||(Number.isInteger(guest[11])&&guest[11]>=50),rawReceipt:true,display:String(guest[1]||guest[0]),note:String(guest[2]||''),reply:weddingSummary_(book,guest[5])} : {active:false};
   return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
 }
 if(!guest)return HtmlService.createHtmlOutput('這份邀請連結無法使用，請聯絡鑫佑或宛瑩。');
 const t=HtmlService.createTemplateFromFile('Invite');
 t.display=guest[1]||guest[0];t.note=guest[2]||'期待和你一起吃飯、聊天，為我們舉杯。';
 t.count=Number(guest[3])||1;t.bus=guest[4]===true;t.token=guest[5];
 return t.evaluate().setTitle('鑫佑與宛瑩｜婚禮出席意願').addMetaTag('viewport','width=device-width, initial-scale=1');
}
function weddingRecord_(g,d){
 const yes=d.state==='出席';
 if(!['出席','未定','不出席'].includes(d.state))throw Error('請選擇出席意願');
 function qty(v,max,min=0){
   if(!/^\d+$/.test(String(v))||+v<min||+v>max)throw Error('請核對人數');
   return +v;
 }
 const n=yes?qty(d.count,999,1):0;
 const clean=(v,len)=>String(v||'').replace(/[\r\n【】]/g,' ').trim().slice(0,len);
 const lines=[clean(d.note,500)];
 if(yes){
   const veg=qty(d.veg,n),out=g[4]===true?qty(d.out,n):0,back=g[4]===true?qty(d.back,n):0;
   if(!['電子','電子＋紙本'].includes(d.format))throw Error('請選擇喜帖形式');
   const address=clean(d.address,250);
   if(d.format==='電子＋紙本'&&!address)throw Error('請填寄送地址');
   lines.push('【出席人數】'+n+' 位','【葷素人數】'+(n-veg)+' 葷、'+veg+' 素','【嬰兒椅】'+qty(d.chairs,n),'【兒童餐具】'+qty(d.dishes,n),'【去程】'+out,'【回程】'+back,'【喜帖形式】'+d.format);
   if(d.format==='電子＋紙本')lines.push('【喜帖寄送地址】'+address);
 }
 return [new Date(),g[0],d.state,n,lines.filter(Boolean).join('\n'),g[5]];
}
function weddingReply(d){
 return weddingLock_(()=>{
   const book=weddingBook_(),guest=weddingGuest_(book,d.token);
   if(!guest)throw Error('連結無效');
   const row=weddingRecord_(guest,d);
   weddingSheet_(book,1).appendRow(row.map(weddingText_));
   SpreadsheetApp.flush();
   weddingBuild_(book);
   return true;
 });
}
