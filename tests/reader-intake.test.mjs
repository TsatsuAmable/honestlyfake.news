import test from 'node:test';
import assert from 'node:assert/strict';
import { handleChallenge } from '../intake/challenge.mjs';
const url='https://honestlyfake.news/api/reader-challenges';
const payload={article:'venezuela',point:'rescue',message:'Look at the second source.',source:'',publicationConsent:false,id:'abcdabcd-abcd-4abc-8abc-abcdabcdabcd',company:''};
const env={SHEET_INGRESS:'https://script.google.com/macros/s/test/exec',INGRESS_SECRET:'test-only',CHALLENGE_LIMIT:{limit:async()=>({success:true})}};
const req=(body=payload,origin='https://honestlyfake.news')=>new Request(url,{method:'POST',headers:{origin,'content-type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(body)});
test('allows only known references and stores explicit privacy choice',async()=>{
 const calls=[];
 const send=async(_url,opts)=>{calls.push(JSON.parse(opts.body));return Response.json({ok:true,id:payload.id});};
 assert.equal((await handleChallenge(req({...payload,point:'unknown'}),env,send)).status,422);
 assert.equal((await handleChallenge(req({...payload,source:'http://example.org'}),env,send)).status,422);
 assert.equal((await handleChallenge(req({...payload,publicationConsent:'false'}),env,send)).status,422);
 assert.equal((await handleChallenge(req(payload,'https://other.example'),env,send)).status,403);
 assert.equal((await handleChallenge(req({...payload,company:'spam'}),env,send)).status,422);
 assert.equal(calls.length,0);
 const r=await handleChallenge(req(),env,send);
 assert.equal(r.status,201);
 assert.deepEqual(await r.json(),{ok:true,id:payload.id});
 assert.deepEqual(calls,[{secret:'test-only',id:payload.id,article:'venezuela',point:'rescue',message:payload.message,source:'',publicationConsent:false}]);
});
test('never claims success on unconfirmed writes and fails closed',async()=>{
 assert.equal((await handleChallenge(req(),env,async()=>Response.json({ok:true}))).status,503);
 assert.equal((await handleChallenge(req({...payload,message:'x'.repeat(9000)}),env)).status,413);
 assert.equal((await handleChallenge(req(),{...env,CHALLENGE_LIMIT:{limit:async()=>({success:false})}})).status,429);
 assert.equal((await handleChallenge(req(),{...env,CHALLENGE_LIMIT:null})).status,503);
});

test('private receiver records retries only once, stores text literally, and deletes expired rows',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {runInNewContext}=await import('node:vm');
 const rows=[['Received (UTC)', 'Receipt', 'Article', 'Comparison', 'Challenge', 'Source', 'May publish redacted excerpt']];
 const sheet={
   getLastRow:()=>rows.length,
   getRange:(start,col,count,width)=>({
     getValues:()=>rows.slice(start-1,start-1+count).map(row=>row.slice(col-1,col-1+(width??1))),
     createTextFinder:id=>({matchEntireCell:()=>({findNext:()=>rows.slice(start-1).find(row=>row[col-1]===id)})})
   }),
   appendRow:row=>rows.push(row),
   deleteRow:i=>rows.splice(i-1,1)
 };
 const secret='x'.repeat(32);
 const context={Date,PropertiesService:{getScriptProperties:()=>({getProperty:k=>({INGRESS_SECRET:secret,INBOX_SHEET_ID:'sheet-test'}[k])})},
   SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush(){}},
   LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
   ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})}};
 runInNewContext(await readFile(new URL('../intake/private-inbox.gs',import.meta.url),'utf8'),context);
 const input={...payload,secret,message:'=1+1'};
 const post=x=>context.doPost({postData:{contents:JSON.stringify(x)}});
 assert.equal(post({...input,secret:'incorrect'}).ok,false);
 assert.equal(post(input).id,payload.id);
 assert.equal(post(input).ok,true);
 assert.equal(rows.length,2);
 assert.equal(rows[1][4],"'=1+1");
 assert.equal(rows[1][6],false);
 rows[1][0]=new Date(Date.now()-31*86400000);
 context.expireNativeChallenges();
 assert.equal(rows.length,1);
});

test('preflight allows only the news site, no credentials',async()=>{
 const preflight=origin=>new Request(url,{method:'OPTIONS',headers:{origin,'access-control-request-method':'POST','access-control-request-headers':'content-type'}});
 const allowed=await handleChallenge(preflight('https://honestlyfake.news'),{});
 assert.equal(allowed.status,204);
 assert.equal(allowed.headers.get('access-control-allow-origin'),'https://honestlyfake.news');
 assert.equal(allowed.headers.get('access-control-allow-credentials'),null);
 assert.equal((await handleChallenge(preflight('https://other.example'),{})).status,403);
});
