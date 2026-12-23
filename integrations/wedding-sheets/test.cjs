const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync(__dirname+'/Wedding.gs','utf8');
const html=fs.readFileSync(__dirname+'/Invite.html','utf8');
new Function('require','html',script+'\n;('+test.toString()+')(require,html)')(require,html);
function test(require,html){
 const assert=require('node:assert/strict');
 const uid='12345678-1234-4234-9234-123456789abc';
 const guest=['測試','朋友','你好',3,true,uid,'','','2',false];
 for(const n of [5,6,12]){
   const parsed=weddingParse_([new Date(),'測試','肯定去的辣','Pass',
     '【出席人數】'+n+' 位\n【葷素人數】'+(n-1)+' 葷、1 素'],'原始 2',uid);
   assert.deepEqual(parsed.slice(3,6),[n,n-1,1]);
 }
 const raw=[['時間','姓名','狀態','人數','留言'],[new Date(1),'測試','肯定去的辣','2 位','舊留言\n【基隆遊覽車】需要搭乘，1 位'],[new Date(2),'匿名','肯定去的辣','1 位','舊版']];
 const sheets=W_COLS.map(head=>[head]);sheets[0].push(guest);
 function sheet(data,id){return {
  getSheetId:()=>id,getLastRow:()=>data.length,getMaxRows:()=>1000,
  appendRow:r=>data.push(r),
  getRange:(y,x,n,m)=>({
   getValues:()=>data.slice(y-1,y-1+n).map(r=>r.slice(x-1,x-1+m)),
   setValues:arr=>arr.forEach((row,i)=>{data[y+i-1]??=[];data[y+i-1].splice(x-1,m,...row)}),
   clearContent:()=>data.splice(y-1,n)
  })
 }}
 const book={getSheetById:id=>sheet(id===W_SOURCE?raw:sheets[id-10],id)};
 global.PropertiesService={getScriptProperties:()=>({getProperty:k=>String(10+Number(k.split('.').pop()))})};
 global.ContentService={MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})};
 const greeting=()=>doGet({parameter:{view:'greeting',invite:uid}});
 global.SpreadsheetApp={openById:()=>book,flush(){}};
 global.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
 weddingBuild_(book);
 assert.equal(guest[7],'出席');assert.equal(guest[6],'https://bonniedo.github.io/yo-bo-invitation/survey-preview/?share=proposal#invite='+uid);
 assert.equal(greeting().reply.attendance,'yes');
 assert.deepEqual(sheets[3][1].slice(2,4),[1,1]);assert.equal(sheets[3][2][4],'待確認');
 const d={token:uid,state:'出席',count:'3',veg:'1',out:'2',back:'1',chairs:'1',dishes:'2',format:'電子＋紙本',address:'測試地址',note:'=1+2'};
 assert.throws(()=>weddingReply({...d,out:4}));
 assert.throws(()=>weddingReply({...d,address:''}));
 assert.throws(()=>weddingReply({...d,token:'wrong'}));
 weddingReply(d);
 assert.deepEqual(sheets[2][1].slice(3,11),[3,2,1,1,2,'來回',2,1]);
 assert.equal(sheets[4][1][2],'測試地址');
 assert.equal(sheets[5][9][1],2);assert.equal(sheets[5][10][1],1);
 assert.equal(sheets[2].length,3);
 weddingReply({...d,state:'不出席'});assert.equal(sheets[4].length,1);
 assert.equal(sheets[5][9][1],0);assert.equal(sheets[1].length,3);
 guest[4]=false;weddingReply(d);assert.equal(sheets[5][10][1],0);
 guest[9]=true;assert.throws(()=>weddingReply(d));weddingBuild_(book);assert.equal(guest[6],'');
 assert.equal(raw.length,3);
 assert.deepEqual(greeting(),{active:false});
 guest[9]=false;
 raw.push([new Date(Date.now()+10000),'新回覆','那天無法到','Pass','留言\n【邀請 ID】'+uid]);
 weddingBuild_(book);
 assert.equal(guest[7],'不出席');
 assert.equal(sheets[2].length,3);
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
 console.log('PASS - legacy import, split bus counts, validation, matching, resubmission, paper list, disabled invitation');
 const receipt='a'.repeat(32);
 const check=(key)=>doGet({parameter:{view:'greeting',invite:uid,receipt:key}});
 assert.equal(greeting().rawReceipt,true);
 assert.equal(greeting().easyRead,false);
 guest[10]="private message";guest[11]=true;
 assert.equal(greeting().easyRead,true);
 assert(!JSON.stringify(greeting()).includes(guest[10]));
 guest[11]=49;assert.equal(greeting().easyRead,false);
 guest[11]=50;assert.equal(greeting().easyRead,true);
 guest[11]=false;assert.equal(greeting().easyRead,false);
 assert.equal(check(receipt).received,false);
 raw.push([new Date(Date.now()+60000),'測試','肯定去的辣','2 位',
   '新留言\r\n【回覆編號】'+receipt+'\r\n【邀請 ID】'+uid]);
 assert.deepEqual(check(receipt),{active:true,received:true});
 assert.equal(check('b'.repeat(32)).received,false);
 guest[9]=true;
 assert.equal(check(receipt).received,false);
 guest[9]=false;
 weddingBuild_(book);
 assert.equal(sheets[2].find(r=>r[14]===uid)[13],'新留言');
 raw.push([new Date(Date.now()+90000),'測試','肯定去的辣','Pass',
   '【出席人數】6 位\n【葷素人數】5 葷、1 素\n【基隆遊覽車】自行前往\n【邀請 ID】'+uid]);
 weddingBuild_(book);
 assert.equal(greeting().reply.guestCount,6);
 assert.equal(greeting().reply.vegetarianCount,1);
 assert.equal(sheets[5].find(r=>r[0]==='出席人數')[1],7); // 6 plus one legacy guest
 const render=html.split(/(<\?[\s\S]*?\?>)/).map(v=>v.startsWith('<?=')?'s+=('+v.slice(3,-2)+');':v.startsWith('<?')?v.slice(2,-2):'s+='+JSON.stringify(v)+';').join('\n');
 const tpl=new Function('display','note','token','count','bus','let s="";'+render+';return s');
 const sample=tpl('測試','你好',uid,3,true);
 assert(sample.includes('name="out"'));assert(!tpl('測試','你好',uid,3,false).includes('name="out"'));
 if(process.argv[2])require('fs').writeFileSync(process.argv[2],sample);
}
