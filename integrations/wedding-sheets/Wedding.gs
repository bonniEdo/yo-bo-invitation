// Bound to the response spreadsheet. Google Forms stores submissions.
const W_NAMES = ['賓客邀請名單','專屬回覆','賓客回覆整理','基隆遊覽車','紙本喜帖','婚禮統計總表','桌次安排'];
const W_COLS = [
 ['姓名','顯示稱呼','邀請留言','','','邀請 ID','專屬連結','回覆狀態','','停止修改','邀請訊息','易讀模式','排除統計'],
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
// Bound spreadsheet only. The trailing underscore also keeps setup private to Sheets.
function weddingSetup_(){
 const book=SpreadsheetApp.getActiveSpreadsheet(),props=PropertiesService.getScriptProperties();
 if(props.getProperty('wedding.book') && props.getProperty('wedding.book')!==book.getId()) throw Error('此專案已連結其他試算表');
 const source=book.getSheetById(W_SOURCE);
 if(!source || !String(source.getRange('A1').getValue()).includes('時間')) throw Error('請保留原始回覆分頁的 W_SOURCE 編號');
 const oldId=props.getProperty('wedding.tab.1');
 const old=oldId && book.getSheetById(Number(oldId));
 const existing=book.getSheetByName('回覆設定');
 if(existing && existing.getRange('A1').getValue()!=='婚宴回覆管理')throw Error('已有其他同名的回覆設定分頁');
 W_NAMES.forEach((name,i)=>{
   if(i===1)return;
   if(!props.getProperty('wedding.tab.'+i)){
     if(book.getSheetByName(name))throw Error('已有同名工作表 '+name);
   }else if(i)weddingSheet_(book,i);
 });
 props.setProperty('wedding.book',book.getId());
 W_NAMES.forEach((name,i)=>{
   if(i===1||props.getProperty('wedding.tab.'+i))return;
   const sh=book.insertSheet(name);
   sh.getRange(1,1,1,W_COLS[i].length).setValues([W_COLS[i]]).setBackground('#754434').setFontColor('#fffaf0').setFontWeight('bold');
   sh.setFrozenRows(1);sh.setColumnWidths(1,W_COLS[i].length,142);sh.setRowHeight(1,38);
   if(i===0){sh.setColumnWidth(3,260);sh.setColumnWidth(7,300);}
   if(i===5)sh.setColumnWidth(1,250);
   props.setProperty('wedding.tab.'+i,String(sh.getSheetId()));
 });
 const sh=book.getSheetById(Number(props.getProperty('wedding.tab.0')));
 if(!sh||sh.getSheetId()===W_SOURCE)throw Error('請檢查賓客邀請名單');
 const head=sh.getRange('A1:M1').getValues()[0];
 const legacy={3:'預設人數',4:'提供基隆接駁',8:'對應舊回覆列號',9:'停用連結'};
 head.forEach((h,i)=>{
   if(h!==W_COLS[0][i] && h!==legacy[i] && !(i>=10&&!h))throw Error('請核對名單第 '+(i+1)+' 欄標題');
 });
 if(!head[12]&&!sh.getRange('M2:M').isBlank())throw Error('M 欄已有資料，請先移開');
 const cfg=existing||book.insertSheet('回覆設定');
 if(!existing){
   cfg.getRange('A1:B1').setValues([['婚宴回覆管理','截止當日仍可填寫，留白不限期']]).setBackground('#754434').setFontColor('#ffffff');
   cfg.getRange('A2').setValue('全體截止日期');
   cfg.getRange('B2').setNumberFormat('yyyy/mm/dd').setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build());
   cfg.getRange('A4:C4').setValues([['系統紀錄（請勿更動）','停止時間','恢復時間']]);
   cfg.setColumnWidths(1,3,260);
   cfg.getRange('B5:C').setNumberFormat('yyyy/mm/dd hh:mm:ss');
 }
 if([3,4,8].some(i=>head[i]===legacy[i])){
   sh.getRangeList(['D:E','I:I']).getRanges().forEach(r=>r.clearContent().clearDataValidations());
 }
 sh.hideColumns(4,2);sh.hideColumns(9);
 sh.getRange('A1:M1').setValues([W_COLS[0]]).setBackground('#754434').setFontColor('#fffaf0').setFontWeight('bold');
 const check=SpreadsheetApp.newDataValidation().requireCheckbox().setAllowInvalid(false).build();
 ['J2:J','L2:L','M2:M'].forEach(range=>sh.getRange(range).setDataValidation(check));
 const formula=sh.getRange('K2').getFormula();
 if(formula.includes('J2:J'))sh.getRange('K2').setFormula(formula.replace(/J2:J/g,'M2:M'));
 const handlers=ScriptApp.getProjectTriggers().map(t=>t.getHandlerFunction());
 if(!handlers.includes('weddingRefresh_'))ScriptApp.newTrigger('weddingRefresh_').forSpreadsheet(book).onFormSubmit().create();
 if(!handlers.includes('weddingEdit_'))ScriptApp.newTrigger('weddingEdit_').forSpreadsheet(book).onEdit().create();
 weddingRefresh_();
 // Only remove the registered, verified legacy response tab.
 if(old && old.getSheetId()!==W_SOURCE && /^專屬回覆(?:（已棄用）)?$/.test(old.getName()) &&
    old.getRange('A1:F1').getValues()[0].join('|')===W_COLS[1].join('|')){
   book.deleteSheet(old);
   props.deleteProperty('wedding.tab.1');
 }
}
function weddingEdit_(e){
 const sheet=e.range.getSheet(),id=sheet.getSheetId();
 const props=PropertiesService.getScriptProperties();
 const hostIds=JSON.parse(props.getProperty(W_HOST_KEY)||'[]');
 if(sheet.getName()==='回覆設定'||id===W_SOURCE||id===Number(props.getProperty('wedding.tab.0'))||hostIds.includes(id))
   try {
     weddingLock_(()=>weddingBuild_(weddingBook_(),e.range));
   }catch(err){
     e.source.toast(err.message,'名單同步失敗',10);
     throw err;
   }
}
function weddingRefresh_(){weddingLock_(()=>weddingBuild_(weddingBook_()));}

// Store closed intervals so reopening never imports submissions made while locked.
function weddingRules_(book,guests){
 const cfg=book.getSheetByName('回覆設定');
 if(!cfg)throw Error('請先執行更新回覆設定');
 const value=cfg.getRange('B2').getValue(),now=Date.now();
 const zone=book.getSpreadsheetTimeZone();
 if(value!==''&&!(value instanceof Date))throw Error('回覆設定 B2 請選擇日期');
 const day=value===''?'':Utilities.formatDate(value,zone,'yyyy-MM-dd');
 const next=day && new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 const cutoff=next?Utilities.parseDate(next,zone,'yyyy-MM-dd').getTime():Infinity;
 const history=cfg.getLastRow()>4?cfg.getRange(5,1,cfg.getLastRow()-4,3).getValues():[];
 if(guests){
   const targets=new Map(guests.filter(g=>g[0]&&(g[9]||g[12])).map(g=>[g[5],now]));
   if(day)targets.set('*',cutoff);
   for(const [i,row] of history.entries()){
     const [key,start,end]=row;
     if(end)continue;
     if(targets.has(key)&&(key!=='*'||+start===cutoff||(+start<=now&&cutoff<=now))){
       targets.delete(key);
     }else{
       row[2]=new Date(now);
       cfg.getRange(i+5,3).setValue(row[2]);
     }
   }
   const firstNew=history.length+5;
   for(const [key,start] of targets){
     const row=[key,new Date(Math.max(now,start)),''];
     history.push(row);
   }
   if(targets.size){
     const extra=firstNew+targets.size-1-cfg.getMaxRows();
     if(extra>0)cfg.insertRowsAfter(cfg.getMaxRows(),extra);
     cfg.getRange(firstNew,1,targets.size,3).setValues(history.slice(-targets.size));
   }
 }
 const windows=new Map();
 for(const [key,start,end] of history){
   if(!windows.has(key))windows.set(key,[]);
   windows.get(key).push([+start,end?+end:Infinity]);
 }
 const blocked=(id,date)=>['*',id].some(key=>windows.get(key)?.some(([a,b])=>+date>=a&&+date<b));
 return {closed:now>=cutoff,blocked};
}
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
function weddingBuild_(book,edit){
 const tabs=W_NAMES.map((_,i)=>i===1?null:weddingSheet_(book,i));
 const hosts=weddingHostSheets_(book,tabs[0],tabs[5]);
 const guests=weddingRows_(tabs[0],hosts?15:13),ids=new Set(),excluded=new Set();
 const sources=hosts&&weddingMergeHosts_(tabs[0],hosts,guests,edit);
 const url='https://bonniedo.github.io/yo-bo-invitation/survey-preview/?share=proposal#invite=';
 guests.forEach(g=>{
   if(!g[0])return;
   if(!g[5])g[5]=Utilities.getUuid();
   if(ids.has(g[5]))throw Error('邀請 ID 重複，請確認名單');
   ids.add(g[5]);
   if(g[12])excluded.add(g[5]);
 });
 const rules=weddingRules_(book,guests);
 const raw=weddingRows_(book.getSheetById(W_SOURCE),5);
 const records=[];
 raw.forEach((r,i)=>{
   if(!r[0]||!r[1])return;
   const tag=String(r[4]||'').match(/\r?\n【邀請 ID】([a-f0-9-]{36})\s*$/i);
   const id=tag?tag[1]:'';
   if((id&&(!ids.has(id)||excluded.has(id)))||rules.blocked(id,r[0]))return;
   const copy=r.slice();
   if(id)copy[4]=r[4].slice(0,tag.index).replace(/\r?\n【回覆編號】[a-f0-9]{32}$/i,'');
   records.push(weddingParse_(copy,'原始 '+(i+2),id));
 });
 const rows=weddingLatest_(records),yes=rows.filter(r=>r[2]==='出席');
 const states=new Map(rows.filter(r=>r[14]).map(r=>[r[14],r[2]==='未定'?'還在考慮':r[2]]));
 const output=guests.map(g=>{
   g[6]=g[0]&&!g[12]?url+g[5]:'';
   g[7]=g[0]&&g[12]?'已排除':g[0]?states.get(g[5])||'未回覆':'';
   return [g[5],g[6],g[7]];
 });
 if(output.length)tabs[0].getRange(2,6,output.length,3).setValues(output);
 if(hosts)weddingPublishHosts_(tabs,hosts,sources,guests,rows);
 weddingWrite_(tabs[2],rows,17);
 weddingWrite_(tabs[3],yes.filter(r=>r[9]||r[10]||r[8]==='待確認').map(r=>[r[1],r[3],r[9],r[10],r[8],r[15],r[16]]),7);
 const paper=yes.filter(r=>r[11].includes('紙本'));
 weddingWrite_(tabs[4],paper.map(r=>[r[1],r[11],r[12],r[15]]),4);
 const sum=i=>yes.reduce((s,r)=>s+Number(r[i]),0);
 weddingWrite_(tabs[5],[['邀請名單組數',ids.size-excluded.size],['名單未回覆組數',guests.filter(g=>g[0]&&!g[12]&&!states.has(g[5])).length],['已回覆未定組數',rows.filter(r=>r[2]==='未定').length],['出席人數',sum(3)],['葷食',sum(4)],['素食',sum(5)],['嬰兒椅',sum(6)],['兒童餐具',sum(7)],['基隆去程座位',sum(9)],['基隆回程座位',sum(10)],['接駁待確認組數',yes.filter(r=>r[8]==='待確認').length],['紙本喜帖份數',paper.length],['待核對紀錄',rows.filter(r=>r[16]).length],['無邀請 ID 回覆',rows.filter(r=>!r[14]).length]],2);
}

function weddingGuest_(book,token){
 if(typeof token!=='string'||!(/^[a-f0-9-]{36}$/i.test(token)))return null;
 const matches=weddingRows_(weddingSheet_(book,0),13).filter(g=>g[5]===token);
 return matches.length===1&&matches[0][0]&&!matches[0][12]?matches[0]:null;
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
function weddingReceived_(book,id,receipt,rules){
 if(!/^[a-f0-9]{32}$/.test(receipt))return false;
 const sheet=book.getSheetById(W_SOURCE);
 const last=sheet.getLastRow();
 const suffix='\n【回覆編號】'+receipt+'\n【邀請 ID】'+id;
 const start=Math.max(2,last-49);
 const contains=(row,count)=>count>0 && sheet.getRange(row,1,count,5).getValues()
   .some(([date,,,,body])=>!rules.blocked(id,date)&&String(body).replace(/\r\n/g,'\n').trimEnd().endsWith(suffix));
 return contains(start,last-start+1)||contains(2,start-2);
}
function doGet(e){
 const book=weddingBook_();
 const json=data=>ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
 const rules=weddingRules_(book);
 if(e.parameter.view!=='greeting')return HtmlService.createHtmlOutput('請使用新人提供的專屬連結。');
 if(e.parameter.policy==='1'&&!e.parameter.invite)return json({active:true,locked:rules.closed});
 const guest=weddingGuest_(book,e.parameter.invite);
 if(!guest)return json({active:false});
 const locked=!!guest[9]||rules.closed;
 if(e.parameter.policy==='1')return json({active:true,locked});
 if(e.parameter.receipt!==undefined){
   return json({active:true,locked,received:weddingReceived_(book,guest[5],e.parameter.receipt,rules)});
 }
 return json({active:true,locked,easyRead:guest[11]===true,rawReceipt:true,
   display:String(guest[1]||guest[0]),note:String(guest[2]||''),reply:weddingSummary_(book,guest[5])});
}


// Keep A:M and the public invitation endpoint compatible with existing deployments.
const W_HOSTS=['Bonnie','Walker'];
const W_HOST_HEAD=['姓名','顯示稱呼','邀請留言','易讀模式','邀請 ID','同名提醒','回覆狀態','專屬連結'];
const W_MASTER_EXTRA=['邀請方','同名提醒'];
const W_SPLIT_HEAD=['邀請方統計',...W_HOSTS,'未分配','合計'];
const W_HOST_KEY='wedding.hostSheets';

function weddingHostsSetup_(){
 weddingLock_(()=>{
   const props=PropertiesService.getScriptProperties();
   const book=SpreadsheetApp.getActiveSpreadsheet();
   if(book.getId()!==props.getProperty('wedding.book'))throw Error('請先完成回覆設定');
   const master=weddingSheet_(book,0),stats=weddingSheet_(book,5);
   const saved=props.getProperty(W_HOST_KEY);
   const ids=saved?JSON.parse(saved):[];
   const names=W_HOSTS.map(h=>h+' 賓客名單');
   if(!saved){
     if(!master.getRange('N:O').isBlank()||!stats.getRange('D1:H5').isBlank())
       throw Error('請先移開總名單 N:O 或統計總表 D1:H5 的現有資料');
     names.forEach(name=>{if(book.getSheetByName(name))throw Error('已有同名分頁，請先重新命名 '+name);});
   }else weddingHostSheets_(book,master,stats);
   function header(range,values){
     range.setValues([values]).setBackground('#754434').setFontColor('#fffaf0').setFontWeight('bold');
   }
   W_HOSTS.forEach((host,i)=>{
     const sheet=saved?book.getSheetById(ids[i]):book.insertSheet(names[i]);
     ids[i]=sheet.getSheetId();
     header(sheet.getRange('A1:H1'),W_HOST_HEAD);
     sheet.setFrozenRows(1);
     sheet.setColumnWidths(1,8,145);
     sheet.setColumnWidth(3,280);
     sheet.setColumnWidth(8,300);
     sheet.setTabColor(i?'#3569a8':'#d06583');
     sheet.getRange('D2:D').setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().setAllowInvalid(false).build());
     sheet.hideColumns(5);
     sheet.getRange('F2:F').setFontColor('#bd205c');
     sheet.getRange('H2:H').setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);
   });
   header(master.getRange('N1:O1'),W_MASTER_EXTRA);
   master.getRange('N2:N').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList([...W_HOSTS,'未分配'],true).setAllowInvalid(false).build());
   master.getRange('O2:O').setFontColor('#bd205c');
   header(stats.getRange('D1:H1'),W_SPLIT_HEAD);
   stats.setColumnWidths(4,5,130);
   props.setProperty(W_HOST_KEY,JSON.stringify(ids));
   if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='weddingEdit_'&&t.getEventType()===ScriptApp.EventType.ON_EDIT&&t.getTriggerSourceId()===book.getId()))
     ScriptApp.newTrigger('weddingEdit_').forSpreadsheet(book).onEdit().create();
   const sheets=ids.map(id=>{
     const sh=book.getSheetById(id);
     weddingRestoreTop_(sh);
     return sh;
   });
   weddingBuild_(book);
   book.toast(sheets.map((sh,i)=>W_HOSTS[i]+' '+weddingRows_(sh,1).filter(r=>r[0]).length+' 組').join('、'),'名單同步完成',8);
 });
}
// Ignore unchecked boxes and generated status columns, but preserve unfinished entries.
function weddingHostInput_(row){
 return row.slice(0,5).some(v=>v!==''&&v!==false&&v!=null);
}
function weddingRestoreTop_(sh){
 const rows=weddingRows_(sh,5);
 const first=rows.findIndex(weddingHostInput_);
 if(first>0)sh.moveRows(sh.getRange(first+2,1,rows.length-first,5),2);
}
function weddingHostSheets_(book,master,stats){
 const saved=PropertiesService.getScriptProperties().getProperty(W_HOST_KEY);
 if(!saved)return null;
 const check=(sheet,range,head)=>{
   if(!sheet||sheet.getRange(range).getValues()[0].join('|')!==head.join('|'))
     throw Error('分工名單或統計欄位已變動，請檢查 '+head.join('、'));
 };
 check(master,'N1:O1',W_MASTER_EXTRA);
 check(stats,'D1:H1',W_SPLIT_HEAD);
 return JSON.parse(saved).map(id=>{
   const sh=book.getSheetById(id);
   check(sh,'A1:H1',W_HOST_HEAD);
   return sh;
 });
}
function weddingCapacity_(sh,last){
 const max=sh.getMaxRows();
 if(last>max)sh.insertRowsAfter(max,last-max);
}
// The master owns IDs, host assignments and J/M. Never match guests by name.
// Write only changed input rows; leave K's array formula and manual columns intact.
function weddingMergeHosts_(master,sheets,guests,edit){
 const index=new Map(),seen=new Set(),sources=sheets.map(sh=>weddingRows_(sh,8));
 let last=0;
 guests.forEach((g,i)=>{
   if(g.some(v=>v!==''&&v!==false&&v!=null))last=i+1;
   if(!g[5])return;
   if(index.has(g[5]))throw Error('總名單邀請 ID 重複');
   index.set(g[5],i);
 });
 for(const rows of sources)for(const r of rows){
   if(!r[4])continue;
   if(seen.has(r[4]))throw Error('分頁邀請 ID 重複，請只貼上 A:D');
   seen.add(r[4]);
 }
 const masterEdit=edit&&edit.getSheet().getSheetId()===master.getSheetId();
 const attached=new Set();
 const additions=sources.map(()=>[]);
 const needed=sources.reduce((n,rows)=>n+rows.filter(r=>r[0]&&!index.has(r[4])).length,0);
 if(needed)weddingCapacity_(master,last+needed);
 function writeSource(sh,n,g){
   sh.getRange(n,1,1,5).setValues([[g[0],g[1],g[2],!!g[11],g[5]].map(weddingText_)]);
 }
 sources.forEach((rows,j)=>{
   const sh=sheets[j],host=W_HOSTS[j];
   rows.forEach((r,i)=>{
     if(!r[4]&&!String(r[0]||'').trim())return;
     if(!r[4]){
       r[4]=Utilities.getUuid();
       sh.getRange(i+2,5).setValue(r[4]);
     }
     let pos=index.get(r[4]);
     if(pos===undefined){
       if(!r[0])return;
       pos=last++;

       const g=Array(15).fill('');
       g[5]=r[4];g[13]=host;
       guests[pos]=g;
       index.set(g[5],pos);
       master.getRange(pos+2,6).setValue(g[5]);
       master.getRange(pos+2,14).setValue(host);
     }
     const g=guests[pos];
     if(!g[0]&&!r[0])return;
     if(g[13]!==host){
       // Moving a guest via N keeps their ID, reply and controls.
       sh.getRange(i+2,1,1,8).clearContent();
       rows[i]=[];
       return;
     }
     attached.add(g[5]);
     const manual=masterEdit&&pos+2>=edit.getRow()&&pos+2<=edit.getLastRow()&&
       (edit.getColumn()<=3||(edit.getColumn()<=12&&edit.getLastColumn()>=12));
     if(!r[0]||manual&&g[0]){
       writeSource(sh,i+2,g);
     }else{
       if(r.slice(0,3).some((v,k)=>v!==g[k])){
         master.getRange(pos+2,1,1,3).setValues([r.slice(0,3).map(weddingText_)]);
         [g[0],g[1],g[2]]=r;
       }
       if(!!g[11]!==!!r[3]){
         g[11]=!!r[3];
         master.getRange(pos+2,12).setValue(g[11]);
       }
     }
   });
 });
 guests.forEach((g,i)=>{
   if(!g[0])return;
   if(!g[5]){
     g[5]=Utilities.getUuid();
     master.getRange(i+2,6).setValue(g[5]);
   }
   const j=W_HOSTS.indexOf(g[13]);
   if(j<0||attached.has(g[5]))return;
   additions[j].push([g[0],g[1],g[2],!!g[11],g[5]]);
 });
 additions.forEach((batch,j)=>{
   if(!batch.length)return;
   const sh=sheets[j],rows=sources[j];
   let end=rows.length;
   while(end&&!weddingHostInput_(rows[end-1]))end--;
   const start=end+2;
   weddingCapacity_(sh,start+batch.length-1);
   sh.getRange(start,1,batch.length,5).setValues(batch.map(r=>r.map(weddingText_)));
   batch.forEach((r,i)=>{rows[start-2+i]=r;});
 });
 return sources;
}

function weddingHostReport_(guests,rows){
 const buckets=[...W_HOSTS,'未分配'].map(()=>[0,0,0,0]);
 const owners=new Map(),warnings=new Map(),names=new Map();
 const replies=new Map(rows.filter(r=>r[14]).map(r=>[r[14],r]));
 for(const g of guests){
   if(!g[0]||g[12])continue;
   const j=W_HOSTS.includes(g[13])?W_HOSTS.indexOf(g[13]):2;
   owners.set(g[5],j);
   const b=buckets[j];
   b[0]++;
   b[replies.has(g[5])?1:2]++;
   const key=String(g[0]).normalize('NFKC').replace(/\s+/g,'').toLowerCase();
   if(!names.has(key))names.set(key,[]);
   names.get(key).push(g[5]);
 }
 for(const group of names.values())if(group.length>1)
   for(const id of group)warnings.set(id,'⚠ 同名 '+group.length+' 組');
 for(const r of rows)if(r[2]==='出席')buckets[owners.get(r[14])??2][3]+=Number(r[3])||0;
 const table=['邀請組數','已回覆組數','未回覆組數','出席人數'].map((label,i)=>{
   const counts=buckets.map(b=>b[i]);
   return [label,...counts,counts.reduce((a,b)=>a+b,0)];
 });
 return {warnings,table};
}
function weddingPublishHosts_(tabs,sheets,sources,guests,rows){
 const {warnings,table}=weddingHostReport_(guests,rows);
 const byId=new Map(guests.map(g=>[g[5],g]));
 if(guests.length)tabs[0].getRange(2,15,guests.length,1).setValues(guests.map(g=>[warnings.get(g[5])||'']));
 sheets.forEach((sh,j)=>{
   const data=Array.from(sources[j],r=>{
     const g=r&&r[4]&&byId.get(r[4]);
     return g?[warnings.get(g[5])||'',g[7],g[6]]:['','',''];
   });
   if(data.length)sh.getRange(2,6,data.length,3).setValues(data);
 });
 tabs[5].getRange('D2:H5').setValues(table);
}
