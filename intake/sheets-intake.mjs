const tokenEndpoint='https://oauth2.googleapis.com/token';
const scope='https://www.googleapis.com/auth/spreadsheets';
const receiptKey='hfn_reader_challenge_receipt';
const utf8=new TextEncoder();
const as64=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const json64=value=>as64(utf8.encode(JSON.stringify(value)));
const textCell=value=>({userEnteredValue:{stringValue:value}});

const inboxHeader=['Received (UTC)','Receipt','Article','Comparison','Challenge','Source','May publish redacted excerpt'];
const validSlug=value=>typeof value==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const isReceipt=id=>typeof id==='string'&&/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(id);
const matchesReceipt=(m,id,value)=>m?.metadataId===id&&m.metadataKey===receiptKey&&m.metadataValue===value;
async function receiptIdentity({id,article,point,message,source,publicationConsent}){
  const raw=await crypto.subtle.digest('SHA-256',utf8.encode(id.toLowerCase()));
  const metadataId=new DataView(raw).getUint32(0)%2147483646+1;
  const digest=await crypto.subtle.digest('SHA-256',utf8.encode(JSON.stringify([article,point,message,source,publicationConsent])));
  return {metadataId,metadataValue:id.toLowerCase()+':'+as64(new Uint8Array(digest))};
}

export function createSheetsSink({spreadsheet,tab,credentials,send=fetch,clock=Date.now}){
  if(!/^[\w-]+$/.test(spreadsheet)||!Number.isSafeInteger(tab)||tab<0||
    !/^[^@\s]+@[^@\s]+\.iam\.gserviceaccount\.com$/.test(credentials?.client_email||'')||
    typeof credentials.private_key!=='string') throw new Error('Invalid private inbox configuration');
  const sheetUrl='https://sheets.googleapis.com/v4/spreadsheets/'+spreadsheet;
  let cachedToken;
  async function bearer(signal){
    const now=Math.floor(clock()/1000);
    if(cachedToken?.expires>now+45) return cachedToken.token;
    const pem=credentials.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'');
    const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),x=>x.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
    const input=json64({alg:'RS256',typ:'JWT',kid:credentials.private_key_id})+'.'+json64({
      iss:credentials.client_email,scope,aud:tokenEndpoint,iat:now,exp:now+3600
    });
    const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,utf8.encode(input));
    const res=await send(tokenEndpoint,{method:'POST',redirect:'manual',signal,
      body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:input+'.'+as64(new Uint8Array(sig))})});
    if(!res.ok) throw new Error('Inbox identity rejected');
    const token=await res.json();
    if(typeof token.access_token!=='string'||!token.access_token||
      !Number.isFinite(token.expires_in)||token.expires_in<=0) throw new Error('Invalid backend credential response');
    cachedToken={token:token.access_token,expires:now+Math.min(3600,token.expires_in)};
    return cachedToken.token;
  }
  async function store(body){
    const headers={Authorization:'Bearer '+await bearer(AbortSignal.timeout(5000)),'Content-Type':'application/json'};
    const {id,article,point,message,source,publicationConsent}=body;
    const {metadataId,metadataValue}=await receiptIdentity(body);
    const match=m=>matchesReceipt(m,metadataId,metadataValue);
    const request={requests:[
      {createDeveloperMetadata:{developerMetadata:{metadataId,metadataKey:receiptKey,metadataValue,visibility:'PROJECT',location:{spreadsheet:true}}}},
      {appendCells:{sheetId:tab,rows:[{values:[...[new Date(clock()).toISOString(),id,article,point,message,source].map(textCell),
        {userEnteredValue:{boolValue:publicationConsent}}]}],fields:'userEnteredValue'}}
    ]};
    // Never follow a redirect carrying credentials. 'manual' is also supported
    // on Workers whose compatibility date predates redirect:'error'.
    let res;
    try {
      res=await send(sheetUrl+':batchUpdate',{method:'POST',headers,body:JSON.stringify(request),
        redirect:'manual',signal:AbortSignal.timeout(5000)});
    } catch { /* A timed-out write might have succeeded; verify, never re-append. */ }
    if(res?.ok){
      const response=await res.json().catch(()=>null);
      if(match(response?.replies?.[0]?.createDeveloperMetadata?.developerMetadata)&&response.replies[1]?.appendCells){
        return {ok:true,id};
      }
    } else if(res&&res.status!==400&&res.status!==409&&res.status<500){
      throw new Error('Private inbox unavailable');
    }
    // The metadata key and row append are atomic. Verify the original payload, not
    // just the numeric metadata ID; its bounded address space can collide.
    const existing=await send(sheetUrl+'/developerMetadata/'+metadataId,{headers,redirect:'manual',signal:AbortSignal.timeout(5000)});
    if(!existing.ok||!match(await existing.json())) throw new Error('Private write unconfirmed');
    return {ok:true,id};
  }
  // Only a scheduled/operator invocation calls this. HTTP readers cannot request deletion.
  /** @param {{exactTest?: {id: string, message: string}}} options */
  async function prune({exactTest}={exactTest:undefined}){
    const headers={Authorization:'Bearer '+await bearer(AbortSignal.timeout(5000)),'Content-Type':'application/json'};
    const rowRange={sheetId:tab,startColumnIndex:0,endColumnIndex:7};
    const post=(suffix,body)=>send(sheetUrl+suffix,{method:'POST',headers,body:JSON.stringify(body),
      redirect:'manual',signal:AbortSignal.timeout(8000)});
    const read=async()=>{
      const response=await post('/values:batchGetByDataFilter',{dataFilters:[{gridRange:rowRange}],valueRenderOption:'UNFORMATTED_VALUE'});
      if(!response.ok) throw new Error('Retention read unconfirmed');
      const ranges=(await response.json()).valueRanges;
      const rows=ranges?.[0]?.valueRange?.values;
      if(ranges?.length!==1||!Array.isArray(rows)||JSON.stringify(rows[0])!==JSON.stringify(inboxHeader))
        throw new Error('Retention header mismatch');
      return rows;
    };
    const rows=await read(), age=30*24*60*60*1000;
    const seen=new Map();
    for(const row of rows.slice(1)) if(isReceipt(row?.[1])) {
      const id=row[1].toLowerCase();
      seen.set(id,(seen.get(id)||0)+1);
    }
    const ready=[];
    for(const [i,row] of rows.entries()){
      if(i===0||!isReceipt(row?.[1])||seen.get(row[1].toLowerCase())!==1) continue;
      const [when,id,article,point,message,source,publicationConsent]=row;
      // Expiry must keep working after a comparison is retired. A matching
      // receipt for the exact article, point and contents is still mandatory.
      if(!validSlug(article)||!validSlug(point)||typeof message!=='string'||!message||
          typeof source!=='string'||typeof publicationConsent!=='boolean') continue;
      if(exactTest ? id!==exactTest.id||message!==exactTest.message||source!==''||publicationConsent :
          !Number.isFinite(Date.parse(when))||new Date(when).toISOString()!==when||Date.parse(when)>clock()-age) continue;
      const {metadataId,metadataValue}=await receiptIdentity({id,article,point,message,source,publicationConsent});
      ready.push({i,metadataId,metadataValue});
      if(ready.length===50) break;
    }
    if(exactTest && ready.length!==1) throw new Error('Synthetic receipt is missing or ambiguous');
    if(!ready.length) return 0;
    const searches=await post('/developerMetadata:search',{dataFilters:ready.map(r=>({developerMetadataLookup:{
      metadataId:r.metadataId,metadataKey:receiptKey,metadataValue:r.metadataValue,visibility:'PROJECT'
    }}))});
    if(!searches.ok) throw new Error('Retention receipt search unconfirmed');
    const metadata=(await searches.json()).matchedDeveloperMetadata||[];
    const confirmed=ready.filter(r=>metadata.filter(item=>matchesReceipt(item.developerMetadata,r.metadataId,r.metadataValue)).length===1);
    if(confirmed.length!==ready.length) throw new Error('Retention receipts not verified');
    const current=await read();
    if(!confirmed.every(r=>JSON.stringify(rows[r.i])===JSON.stringify(current[r.i])))
      throw new Error('Inbox moved during retention');
    const requests=confirmed.flatMap(r=>[
      {updateCells:{range:{...rowRange,startRowIndex:r.i,endRowIndex:r.i+1},rows:[{values:Array.from({length:7},()=>({}))}],fields:'userEnteredValue'}},
      {deleteDeveloperMetadata:{dataFilter:{developerMetadataLookup:{metadataId:r.metadataId,metadataKey:receiptKey,
        metadataValue:r.metadataValue,visibility:'PROJECT'}}}}
    ]);
    const result=await post(':batchUpdate',{requests});
    if(!result.ok) throw new Error('Retention write unconfirmed');
    const replies=(await result.json()).replies;
    if(replies?.length!==requests.length||!confirmed.every((r,i)=>replies[i*2+1].deleteDeveloperMetadata?.deletedDeveloperMetadata?.length===1&&
      matchesReceipt(replies[i*2+1].deleteDeveloperMetadata.deletedDeveloperMetadata[0],r.metadataId,r.metadataValue)))
      throw new Error('Retention reply unconfirmed');
    const after=await read();
    if(confirmed.some(r=>after[r.i]?.some(x=>x!==''&&x!=null))) throw new Error('Inbox row clear unconfirmed');
    return confirmed.length;
  }
  return Object.assign(store,{prune});
}
