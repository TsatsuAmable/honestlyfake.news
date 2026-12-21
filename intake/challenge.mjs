import { createSheetsSink } from './sheets-intake.mjs';

import targets from './targets.json' with { type: 'json' };

// The unused Apps Script fallback understands the original pilot target only.
const legacy = { venezuela: ['rescue'] };
const route='/api/reader-challenges';
const origin='https://honestlyfake.news';
const maxBytes=8192;
const cors={'Access-Control-Allow-Origin':origin,'Vary':'Origin'};
const reply=(status,body)=>Response.json(body,{status,headers:{...cors,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const error=(status)=>reply(status,{ok:false});

export async function readSmallJson(request) {
  const reader=request.body?.getReader();
  if(!reader) return null;
  const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:false});
  let total=0, text='';
  for (;;) {
    const {done,value}=await reader.read();
    if(done) break;
    total+=value.byteLength;
    if(total>maxBytes) { await reader.cancel(); return 'too-large'; }
    text+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(text+decoder.decode());
}

export async function handleChallenge(request,env,send=fetch) {
  if (new URL(request.url).pathname!==route) return error(404);
  if (request.headers.get('origin')!==origin) return error(403);
  if (request.method==='OPTIONS' && request.headers.get('access-control-request-method')==='POST')
    return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600'}});
  const direct=env.SHEETS_MODE==='direct';
  const allowed=direct ? targets : legacy;
  if (request.method==='GET') {
    // Public route names only. No reader data, Sheets traffic or writes.
    if (!direct || !env.CHALLENGE_LIMIT || !env.SHEETS_WORKBOOK_ID) return error(503);
    try { privateInbox(env,send); } catch { return error(503); }
    return reply(200,{targets:allowed});
  }
  if (request.method!=='POST') return error(405);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||'')) return error(415);
  if (Number(request.headers.get('content-length'))>maxBytes) return error(413);
  const ip=request.headers.get('CF-Connecting-IP');
  if (!ip||!env.CHALLENGE_LIMIT||
      (direct ? !env.SHEETS_SERVICE_ACCOUNT||!env.SHEETS_WORKBOOK_ID||!env.SHEETS_TAB_ID :
      !env.INGRESS_SECRET||!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(env.SHEET_INGRESS||''))) return error(503);
  try {
    if (!(await env.CHALLENGE_LIMIT.limit({key:ip})).success) return error(429);
  } catch { return error(503); }

  let data;
  try { data=await readSmallJson(request); } catch { return error(400); }
  if (data==='too-large') return error(413);
  if (!data || typeof data!=='object' || data.company!=='' ||
      typeof data.article!=='string'||typeof data.point!=='string'||
      !Object.hasOwn(allowed,data.article)||!allowed[data.article].includes(data.point)||
      typeof data.id!=='string'||!/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(data.id)||
      typeof data.message!=='string'||!data.message.trim()||data.message.length>1500||
      typeof data.source!=='string'||data.source.length>500||
      typeof data.publicationConsent!=='boolean') return error(422);
  if (data.source) {
    try {
      const url=new URL(data.source);
      if(url.protocol!=='https:'||url.username||url.password) return error(422);
    } catch { return error(422); }
  }
  const {id,article,point,publicationConsent}=data;
  try {
    if (direct) {
      const store=privateInbox(env,send);
      const receipt=await store({id,article,point,message:data.message.trim(),source:data.source,publicationConsent});
      return receipt.ok&&receipt.id===id ? reply(201,{ok:true,id}) : error(503);
    }
    const upstream=await send(env.SHEET_INGRESS,{
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({secret:env.INGRESS_SECRET,id,article,point,message:data.message.trim(),source:data.source,publicationConsent}),
      signal:AbortSignal.timeout(9000)
    });
    if(!upstream.ok) return error(503);
    const receipt=await upstream.json();
    if(receipt.ok!==true||receipt.id!==id) return error(503);
    return reply(201,{ok:true,id});
  } catch { return error(503); }
}
export function privateInbox(env,send=fetch){
  const credentials=JSON.parse(env.SHEETS_SERVICE_ACCOUNT);
  if(!env.SHEETS_EXPECTED_EMAIL||credentials.client_email!==env.SHEETS_EXPECTED_EMAIL||
    !/^\d+$/.test(env.SHEETS_TAB_ID)) throw new Error('Private inbox identity mismatch');
  return createSheetsSink({spreadsheet:env.SHEETS_WORKBOOK_ID,tab:Number(env.SHEETS_TAB_ID),credentials,send});
}
export default {
  fetch: (request,env) => handleChallenge(request,env),
  async scheduled(controller,env,ctx){
    if(env.SHEETS_MODE!=='direct') return;
    ctx.waitUntil(privateInbox(env).prune().then(count=>console.log('Reader challenge retention:',count)));
  }
};
