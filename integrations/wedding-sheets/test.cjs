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
 global.PropertiesService={getScriptProperties:()=>({getProperty:k=>String(10+Number(k.split('.').pop()))})};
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
}
