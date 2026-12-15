const tokenEndpoint='https://oauth2.googleapis.com/token';
const scope='https://www.googleapis.com/auth/spreadsheets';
const receiptKey='hfn_reader_challenge_receipt';
const utf8=new TextEncoder();
const as64=bytes=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const json64=value=>as64(utf8.encode(JSON.stringify(value)));
const textCell=value=>({userEnteredValue:{stringValue:value}});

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
  return async function store(body){
    const headers={Authorization:'Bearer '+await bearer(AbortSignal.timeout(5000)),'Content-Type':'application/json'};
    const {id,article,point,message,source,publicationConsent}=body;
    const rawId=await crypto.subtle.digest('SHA-256',utf8.encode(id.toLowerCase()));
    const metadataId=new DataView(rawId).getUint32(0)%2147483646+1;
    const digest=await crypto.subtle.digest('SHA-256',utf8.encode(JSON.stringify([article,point,message,source,publicationConsent])));
    const metadataValue=id.toLowerCase()+':'+as64(new Uint8Array(digest));
    const match=m=>m?.metadataId===metadataId&&m.metadataKey===receiptKey&&m.metadataValue===metadataValue;
    const request={requests:[
      {createDeveloperMetadata:{developerMetadata:{metadataId,metadataKey:receiptKey,metadataValue,visibility:'PROJECT',location:{spreadsheet:true}}}},
      {appendCells:{sheetId:tab,rows:[{values:[new Date(clock()).toISOString(),id,article,point,message,source].map(textCell)
        .concat({userEnteredValue:{boolValue:publicationConsent}})}],fields:'userEnteredValue'}}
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
  };
}
