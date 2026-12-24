const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync(__dirname+'/Wedding.gs','utf8');

new Function('require',script+'\n;('+test.toString()+')(require)')(require);
function test(require){
 const assert=require('node:assert/strict');
 const uid='12345678-1234-4234-9234-123456789abc';
 const guest=['測試','朋友','你好',3,true,uid,'','','2',false];
 for(const n of [5,6,12]){
   const parsed=weddingParse_([new Date(),'測試','肯定去的辣','Pass',
     '【出席人數】'+n+' 位\n【葷素人數】'+(n-1)+' 葷、1 素'],'原始 2',uid);
   assert.deepEqual(parsed.slice(3,6),[n,n-1,1]);
 }
 const raw=[['時間','姓名','狀態','人數','留言'],[new Date(1),'測試','肯定去的辣','2 位','舊留言\n【基隆遊覽車】需要搭乘，1 位\n【邀請 ID】'+uid],[new Date(2),'匿名','肯定去的辣','1 位','舊版']];
 const sheets=W_COLS.map(head=>[head]);sheets[0].push(guest);
 function sheet(data,id){return {
  getSheetId:()=>id,getLastRow:()=>data.length,getMaxRows:()=>1000,
  appendRow:r=>data.push(r),
  getRange:(y,x,n,m)=>({
   getValue:()=>data[1][1],setValue:v=>data[y-1][x-1]=v,
   getValues:()=>data.slice(y-1,y-1+n).map(r=>r.slice(x-1,x-1+m)),
   setValues:arr=>arr.forEach((row,i)=>{data[y+i-1]??=[];data[y+i-1].splice(x-1,m,...row)}),
   clearContent:()=>data.splice(y-1,n)
  })
 }}
 const settings=[[],['',''],[],[]];
 let now=Date.UTC(2027,0,1);
 Date.now=()=>now;
 global.Utilities={formatDate:d=>d.toISOString().slice(0,10),parseDate:v=>new Date(v)};
 const book={getSpreadsheetTimeZone:()=>'UTC',getSheetByName:()=>sheet(settings,99),getSheetById:id=>sheet(id===W_SOURCE?raw:sheets[id-10],id)};
 global.PropertiesService={getScriptProperties:()=>({getProperty:k=>k===W_HOST_KEY?null:String(10+Number(k.split('.').pop()))})};
 global.ContentService={MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})};
 const greeting=()=>doGet({parameter:{view:'greeting',invite:uid}});
 global.SpreadsheetApp={openById:()=>book,flush(){}};
 global.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
 weddingBuild_(book);
 assert.equal(guest[7],'出席');assert.equal(guest[6],'https://bonniedo.github.io/yo-bo-invitation/survey-preview/?share=proposal#invite='+uid);
 assert.equal(greeting().reply.attendance,'yes');
 assert.deepEqual(sheets[3][1].slice(2,4),[1,1]);assert.equal(sheets[3][2][4],'待確認');
 const stats=()=>Object.fromEntries(sheets[5]);
 const receipt='a'.repeat(32);
 const check=(key)=>doGet({parameter:{view:'greeting',invite:uid,receipt:key}});
 const add=(count,key=receipt)=>raw.push([new Date(now),'測試','肯定去的辣','Pass',
   '【出席人數】'+count+' 位\n【葷素人數】'+(count-1)+' 葷、1 素\n【基隆遊覽車】需要搭乘，2 位\n【喜帖形式】電子喜帖＋紙本喜帖\n【回覆編號】'+key+'\n【邀請 ID】'+uid]);
 add(3);weddingBuild_(book);
 assert.equal(check(receipt).received,true);
 assert.equal(stats().出席人數,4);
 now+=10000;guest[9]=true;weddingBuild_(book);
 assert.equal(greeting().locked,true);assert(guest[6]);
 assert.equal(greeting().reply.guestCount,3);
 now+=10000;add(7,'b'.repeat(32));weddingBuild_(book);
 assert.equal(check('b'.repeat(32)).received,false);
 assert.equal(stats().出席人數,4);
 guest[12]=true;weddingBuild_(book);
 assert.equal(guest[6],'');assert.equal(stats().邀請名單組數,0);
 assert.equal(stats().出席人數,1);assert.equal(stats().紙本喜帖份數,0);
 assert.equal(stats().基隆去程座位,0);assert.equal(sheets[4].length,1);
 assert.deepEqual(greeting(),{active:false});
 now+=10000;guest[12]=false;guest[9]=false;weddingBuild_(book);
 assert.equal(greeting().locked,false);assert.equal(greeting().reply.guestCount,3);
 assert.equal(stats().出席人數,4);assert.equal(stats().紙本喜帖份數,1);
 assert.equal(stats().基隆去程座位,2);
 settings[1][1]=new Date(now);weddingBuild_(book);
 now=Date.UTC(2027,0,1,23,59,59);
 assert.equal(greeting().locked,false);add(6);
 now+=1000;assert.equal(greeting().locked,true);add(9,'c'.repeat(32));
 weddingBuild_(book);
 assert.equal(greeting().reply.guestCount,6);
 assert.equal(check('c'.repeat(32)).received,false);
 assert.equal(doGet({parameter:{view:'greeting',policy:'1'}}).locked,true);
 now+=10000;settings[1][1]='';weddingBuild_(book);
 assert.equal(greeting().reply.guestCount,6);assert.equal(greeting().locked,false);
 guest[10]='private';guest[11]=true;
 assert.equal(greeting().easyRead,true);assert(!JSON.stringify(greeting()).includes('private'));
 now+=10000;
 const resubmit=(t,body)=>{
   raw.push([new Date(Date.now()+t),'測試','肯定去的辣','2 位',body+'\n【出席人數】2 位\n【喜帖形式】電子喜帖＋紙本喜帖\n【邀請 ID】'+uid]);
   weddingBuild_(book);
 };
 resubmit(20000,'私人留言\n【喜帖寄送地址】基隆市測試路31號');
 assert.equal(greeting().reply.maskedAddress,'基隆市••••••');
 assert(!/測試路|私人留言/.test(JSON.stringify(greeting())));
 resubmit(30000,'【沿用資料】地址、留言\n【葷素人數】1 葷、1 素');
 assert.equal(sheets[4][1][2],'基隆市測試路31號');
 assert.equal(sheets[2][1][13],'私人留言');
 assert.equal(greeting().reply.vegetarianCount,1);
 assert.equal(sheets[2].length,3);
 console.log('PASS: locks, exclusions, deadline, receipts, reactivation, totals and retained private fields');
 // Simulate existing spreadsheet, including an ARRAYFORMULA result in K.
 const master=sheets[0],statsSheet=sheets[5];
 master[0]=[...W_COLS[0],...W_MASTER_EXTRA];
 guest[13]='Bonnie';
 const originalURL=guest[6];
 const people=[[W_HOST_HEAD],[W_HOST_HEAD,[' 測 試 ','另一家','','', ''],['陳小華','','',true,'']]];
 let serial=0;
 Utilities.getUuid=()=> '12345678-1234-4234-9234-'+String(++serial).padStart(12,'0');
 const original=book.getSheetById;
 function enhanced(data,id){
   const sh=sheet(data,id);
   sh.getRange=(y,x,n=1,m=1)=>{
     if(y==='N1:O1')return sh.getRange(1,14,1,2);
     if(y==='A1:H1')return sh.getRange(1,1,1,8);
     if(y==='D1:H1')return {getValues:()=>[W_SPLIT_HEAD]};
     if(y==='D2:H5')return sh.getRange(2,4,4,5);
     return {
       getRow:()=>y,
       getValues:()=>data.slice(y-1,y-1+n).map(r=>Array.from({length:m},(_,i)=>r[x-1+i]??'')),
       setValue:v=>sh.getRange(y,x).setValues([[v]]),
       setValues:arr=>arr.forEach((r,i)=>r.forEach((v,j)=>{data[y+i-1]??=[];data[y+i-1][x+j-1]=v;})),
       clearContent:()=>sh.getRange(y,x,n,m).setValues(Array.from({length:n},()=>Array(m).fill('')))
     };
   };
   return sh;
 }
 book.getSheetById=id=>id===10?enhanced(master,id):id===15?enhanced(statsSheet,id):
   id===50||id===51?enhanced(people[id-50],id):original(id);
 PropertiesService.getScriptProperties=()=>({getProperty:k=>k===W_HOST_KEY?'[50,51]':String(10+Number(k.split('.').pop()))});
 const build=()=>weddingBuild_(book);
 const blanks=()=>Array.from({length:999},()=>['','','',false,'']);
 people[0].push(...blanks());
 const misplaced=[W_HOST_HEAD,...blanks(),...people[1].slice(1)];
 const oldSheet=enhanced(misplaced,51);
 oldSheet.moveRows=(range,dest)=>misplaced.splice(dest-1,0,...misplaced.splice(range.getRow()-1,range.getValues().length));
 weddingRestoreTop_(oldSheet);
 assert.deepEqual(misplaced.slice(1,3),people[1].slice(1));
 build();
 assert.equal(people[0][1][4],uid);
 assert.equal(people[0][1][7],originalURL);
 assert.equal(guest[10],'private');
 assert.equal(people[0][1][5],'⚠ 同名 2 組');
 assert.equal(people[1][1][5],'⚠ 同名 2 組');
 assert.equal(master[3][11],true);
 assert.deepEqual(statsSheet[1].slice(4,8),[1,2,0,3]);
 assert.deepEqual(statsSheet[2].slice(4,8),[1,0,0,1]);
 assert.deepEqual(statsSheet[3].slice(4,8),[0,2,0,2]);
 assert.deepEqual(statsSheet[4].slice(4,8),[2,0,1,3]);
 const id2=master[2][5],url2=master[2][6];
 people[1].push(people[1].splice(1,1)[0]);
 people[1][2][1]='新稱呼';
 build();
 assert.equal(master.length,4);
 assert.equal(master[2][1],'新稱呼');
 assert.equal(master[2][5],id2);
 assert.equal(people[1][2][7],url2);
 master[2][12]=true;
 build();
 assert.equal(people[1][2][7],'');
 assert.equal(guest[14],'');
 assert.deepEqual(statsSheet[1].slice(4,8),[1,1,0,2]);
 now+=60000; // All prior test submissions precede the individual lock.
 guest[13]='Walker';guest[9]=true;
 build();build();
 assert.equal(people[0][1][4],'');
 assert.equal(people[1][3][4],uid);
 assert.equal(guest[6],originalURL);
 assert.equal(greeting().locked,true);
 assert.deepEqual(statsSheet[4].slice(4,8),[0,2,1,3]);
 guest[12]=true;
 build();
 assert.deepEqual(statsSheet[4].slice(4,8),[0,0,1,1]);
 assert.equal(people[1][3][6],'已排除');
 people[0].push([...people[1][3]]);
 assert.throws(build,/ID 重複/);
 console.log('PASS: assignment, sync, duplicates, reordering, transfer, exclusion, private columns and split statistics');
}
