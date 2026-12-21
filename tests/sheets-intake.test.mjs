import assert from 'node:assert/strict';
import test from 'node:test';
import { generateKeyPairSync, verify } from 'node:crypto';
import { createSheetsSink } from '../intake/sheets-intake.mjs';

const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const creds={client_email:'test@fictional.iam.gserviceaccount.com',
 private_key:privateKey.export({type:'pkcs8',format:'pem'}),private_key_id:'mock-key'};
const sample={id:'abcdabcd-abcd-4abc-8abc-abcdabcdabcd',article:'venezuela',point:'rescue',
 message:'=not-a-formula',source:'https://example.test/source',publicationConsent:false};
const endpoint='https://oauth2.googleapis.com/token';
function mockGoogle(){
 const metadata=new Map(), writes=[];
 let deny=false;
 return {writes,disable:()=>{deny=true;},send:async(url,req)=>{
   if(url===endpoint){
     const assertion=req.body.get('assertion');
     const [h,p,s]=assertion.split('.');
     assert.equal(req.redirect,'manual');
     assert.ok(verify('RSA-SHA256',Buffer.from(h+'.'+p),publicKey,Buffer.from(s,'base64url')));
     const claims=JSON.parse(Buffer.from(p,'base64url'));
     assert.equal(claims.iss,creds.client_email);
     assert.equal(claims.scope,'https://www.googleapis.com/auth/spreadsheets');
     assert.equal(claims.aud,endpoint); assert.ok(!claims.sub);
     assert.ok(claims.exp-claims.iat<=3600);
     return Response.json({access_token:'synthetic',expires_in:3600});
   }
   assert.match(url,/^https:\/\/sheets\.googleapis\.com\/v4\/spreadsheets\/exampleSheet/);
   assert.equal(req.headers.Authorization,'Bearer synthetic');
   assert.equal(req.redirect,'manual');
   if(deny) return new Response('',{status:403});
   if(url.endsWith(':batchUpdate')){
     const {requests}=JSON.parse(req.body);
     const m=requests[0].createDeveloperMetadata.developerMetadata;
     if(metadata.has(m.metadataId)) return new Response('',{status:400});
     const cells=requests[1].appendCells.rows[0].values;
     assert.equal(requests[1].appendCells.sheetId,908);
     assert.deepEqual(cells[4],{userEnteredValue:{stringValue:sample.message}});
     assert.deepEqual(cells[6],{userEnteredValue:{boolValue:false}});
     metadata.set(m.metadataId,m);writes.push(cells);
     return Response.json({replies:[{createDeveloperMetadata:{developerMetadata:m}},{appendCells:{}}]});
   }
   const id=Number(url.split('/').at(-1));
   return metadata.has(id)?Response.json(metadata.get(id)):new Response('',{status:404});
 }};
}

test('an atomic Sheets write records literal text and repeats the receipt without duplicating the row',async()=>{
 const google=mockGoogle();
 const store=createSheetsSink({spreadsheet:'exampleSheet',tab:908,credentials:creds,send:google.send});
 assert.deepEqual(await store(sample),{ok:true,id:sample.id});
 assert.deepEqual(await store(sample),{ok:true,id:sample.id});
 await assert.rejects(store({...sample,source:'https://elsewhere.test'}));
 assert.equal(google.writes.length,1);
});
test('a permission denial does not yield a receipt',async()=>{
 const google=mockGoogle();google.disable();
 const store=createSheetsSink({spreadsheet:'exampleSheet',tab:908,credentials:creds,send:google.send});
 await assert.rejects(store(sample));
 assert.equal(google.writes.length,0);
});

test('the public handler uses only the configured account and never returns a credential',async()=>{
 const {handleChallenge}=await import('../intake/challenge.mjs');
 const google=mockGoogle();
 const req=()=>new Request('https://honestlyfake.news/api/reader-challenges',{
  method:'POST',headers:{Origin:'https://honestlyfake.news','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},
  body:JSON.stringify({...sample,company:''})});
 const env={SHEETS_MODE:'direct',SHEETS_SERVICE_ACCOUNT:JSON.stringify(creds),SHEETS_WORKBOOK_ID:'exampleSheet',
  SHEETS_TAB_ID:'908',SHEETS_EXPECTED_EMAIL:creds.client_email,CHALLENGE_LIMIT:{limit:async()=>({success:true})}};
 assert.equal((await handleChallenge(req(),{...env,SHEETS_EXPECTED_EMAIL:'other@example.test'},google.send)).status,503);
 assert.equal(google.writes.length,0);
 const res=await handleChallenge(req(),env,google.send);
 assert.equal(res.status,201);
 assert.deepEqual(await res.json(),{ok:true,id:sample.id});
 assert.equal(google.writes.length,1);
});


test('an ambiguous write gets a fresh read budget and is never re-appended',async()=>{
 const google=mockGoogle();
 let postSignal, writes=0;
 const send=async(url,req)=>{
   if(url.endsWith(':batchUpdate')){
     writes++;
     postSignal=req.signal;
     await google.send(url,req);
     throw new DOMException('Simulated connection dropped after append','TimeoutError');
   }
   if(url.includes('/developerMetadata/')) assert.notEqual(req.signal,postSignal);
   return google.send(url,req);
 };
 const store=createSheetsSink({spreadsheet:'exampleSheet',tab:908,credentials:creds,send});
 assert.deepEqual(await store(sample),{ok:true,id:sample.id});
 assert.equal(writes,1);
 assert.equal(google.writes.length,1);
});
test('a redirect on a Google write is not followed or reported as a success',async()=>{
 const google=mockGoogle();
 let sends=0;
 const send=async(url,req)=>{
   sends++;
   if(url.endsWith(':batchUpdate')){
     assert.equal(req.redirect,'manual');
     return new Response(null,{status:302,headers:{Location:'https://example.test/redirect'}});
   }
   return google.send(url,req);
 };
 const store=createSheetsSink({spreadsheet:'exampleSheet',tab:908,credentials:creds,send});
 await assert.rejects(store(sample));
 assert.equal(sends,2);
 assert.equal(google.writes.length,0);
});

function mockRetention({wrongHeader=false,move=false,duplicate=false,unmatched=false}={}){
 const headers=['Received (UTC)','Receipt','Article','Comparison','Challenge','Source','May publish redacted excerpt'];
 const old=['2026-10-01T00:00:00.000Z',sample.id,sample.article,sample.point,sample.message,sample.source,false];
 const fresh=['2026-12-15T00:00:00.000Z','00000000-0000-4000-8000-000000000001','venezuela','rescue','Untouched','',false];
 const data=[wrongHeader?['Another sheet']:headers,old,fresh,...(duplicate?[old]:[])];
 const writes=[];
 let reads=0;
 return {data,writes,send:async(url,req)=>{
   if(url===endpoint) return Response.json({access_token:'synthetic',expires_in:3600});
   const x=JSON.parse(req.body);
   if(url.endsWith('/values:batchGetByDataFilter')){
     assert.deepEqual(x.dataFilters,[{gridRange:{sheetId:908,startColumnIndex:0,endColumnIndex:7}}]);
     if(++reads===2&&move) [data[1],data[2]]=[data[2],data[1]];
     return Response.json({valueRanges:[{valueRange:{values:data}}]});
   }
   if(url.endsWith('/developerMetadata:search')){
     assert.equal(x.dataFilters.length,1);
     const m=x.dataFilters[0].developerMetadataLookup;
     assert.equal(m.visibility,'PROJECT');
     assert.match(m.metadataValue,new RegExp('^'+sample.id+':'));
     return Response.json({matchedDeveloperMetadata:unmatched?[]:[{developerMetadata:m}]});
   }
   assert.ok(url.endsWith(':batchUpdate'));
   const [row,del]=x.requests;
   writes.push(x.requests);
   assert.deepEqual(row.updateCells.range,{sheetId:908,startColumnIndex:0,endColumnIndex:7,startRowIndex:1,endRowIndex:2});
   assert.deepEqual(row.updateCells.rows,[{values:Array.from({length:7},()=>({}))}]);
   assert.equal(row.updateCells.fields,'userEnteredValue');
   const m=del.deleteDeveloperMetadata.dataFilter.developerMetadataLookup;
   data[1]=[];
   return Response.json({replies:[{updateCells:{}},{deleteDeveloperMetadata:{deletedDeveloperMetadata:[m]}}]});
 }};
}
const retentionStore=google=>createSheetsSink({spreadsheet:'exampleSheet',tab:908,credentials:creds,send:google.send,clock:()=>Date.parse('2026-12-16T00:00:00.000Z')});
test('retention clears only an expired row and its exact receipt atomically',async()=>{
 const google=mockRetention();
 assert.equal(await retentionStore(google).prune(),1);
 assert.equal(google.writes.length,1);
 assert.deepEqual(google.data[1],[]);
 assert.equal(google.data[2][4],'Untouched');
 assert.equal(google.data[0][0],'Received (UTC)');
});
test('retention refuses write after header mismatch, moved row or missing receipt',async()=>{
 for(const options of [{wrongHeader:true},{move:true},{unmatched:true}]){
  const google=mockRetention(options);
  await assert.rejects(retentionStore(google).prune());
  assert.equal(google.writes.length,0);
 }
});
test('duplicate receipt rows are quarantined rather than erased',async()=>{
 const google=mockRetention({duplicate:true});
 assert.equal(await retentionStore(google).prune(),0);
 assert.equal(google.writes.length,0);
});
test('operator test cleanup refuses a mismatched synthetic marker',async()=>{
 const google=mockRetention();
 await assert.rejects(retentionStore(google).prune({exactTest:{id:sample.id,message:'wrong'}}));
 assert.equal(google.writes.length,0);
});

test('only supported article and comparison pairs can reach the direct inbox',async()=>{
 const {handleChallenge}=await import('../intake/challenge.mjs');
 const {default:targets}=await import('../intake/targets.json',{with:{type:'json'}});
 const google=mockGoogle();
 const env={SHEETS_MODE:'direct',SHEETS_SERVICE_ACCOUNT:JSON.stringify(creds),SHEETS_WORKBOOK_ID:'exampleSheet',
  SHEETS_TAB_ID:'908',SHEETS_EXPECTED_EMAIL:creds.client_email,CHALLENGE_LIMIT:{limit:async()=>({success:true})}};
 const send=(body,config=env,origin='https://honestlyfake.news')=>handleChallenge(new Request('https://example.org/api/reader-challenges',{
   method:body?'POST':'GET',headers:{origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},
   body:body?JSON.stringify({...sample,company:'',...body}):undefined}),config,google.send);
 assert.equal((await send(null,env,'https://other.test')).status,403);
 assert.equal((await send(null,{})).status,503);
 assert.equal((await send(null,{...env,SHEETS_EXPECTED_EMAIL:'other@example.test'})).status,503);
 assert.deepEqual(await (await send()).json(),{targets});
 for(const article of ['unknown','__proto__','constructor',['venezuela'],'doha-cleaner-transfer']){
   assert.equal((await send({article})).status,422);
 }
 assert.equal(google.writes.length,0);
 for (const [article,points] of Object.entries(targets)) for (const point of points) {
   const id=crypto.randomUUID();
   const body={article,point,id};
   const before=google.writes.length;
   for(let i=0;i<2;i++) assert.deepEqual(await (await send(body)).json(),{ok:true,id});
   assert.equal(google.writes.length,before+1);
   assert.deepEqual(google.writes.at(-1).slice(2,4).map(cell=>cell.userEnteredValue.stringValue),[article,point]);
 }
});

test('verified expired rows can be removed after a comparison retires',async()=>{
 for (const pair of [['doha-cleaner-transfer','comparison'],['former-story','former-point']]){
   const google=mockRetention();
   google.data[1].splice(2,2,...pair);
   assert.equal(await retentionStore(google).prune(),1);
   assert.deepEqual(google.data[1],[]);
 }
});
