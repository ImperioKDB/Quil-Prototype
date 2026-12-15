import { createHash } from 'node:crypto';

const accepted='If this address can join, look for a confirmation email. If you are already confirmed, no further action is needed.';
const response=(status,message)=>({status,body:{message}});
const invalid=()=>response(400,'Enter a valid email address and agree to receive launch updates.');
const unavailable=()=>response(503,'Registration is temporarily unavailable. Please try again later.');
const digest=value=>createHash('sha256').update(value).digest('hex');
const positive=value=>/^[1-9]\d*$/.test(String(value||''))&&Number.isSafeInteger(Number(value));
export function emailAddress(value){
  if(typeof value!=='string')return null;
  const email=value.trim().toLowerCase();
  return email.length<=254&&email.split('@')[0].length<=64&&/^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(email)&&!email.includes('..')&&!email.startsWith('.')&&!email.split('@')[0].endsWith('.')?email:null;
}
export function config(env={},demo=false){
  if(demo){
    if(env.WAITLIST_ENABLED==='1')throw Error('Demo and live modes must not be combined.');
    return {mode:'demo',origin:'http://127.0.0.1:'+(env.PORT||4180)};
  }
  if(env.WAITLIST_ENABLED!=='1')return {mode:'disabled'};
  const need=['WAITLIST_PUBLIC_ORIGIN','WAITLIST_OPERATOR','WAITLIST_CONTACT','WAITLIST_RETENTION','BREVO_API_KEY','BREVO_LIST_ID','BREVO_DOI_TEMPLATE_ID','TURNSTILE_SITE_KEY','TURNSTILE_SECRET_KEY'];
  if(need.some(key=>!env[key]?.trim())||!positive(env.BREVO_LIST_ID)||!positive(env.BREVO_DOI_TEMPLATE_ID)||!emailAddress(env.WAITLIST_CONTACT)||env.WAITLIST_EDGE_PROTECTED!=='1')throw Error('Live waitlist configuration incomplete; edge protection and owner-approved privacy details are required.');
  const origin=new URL(env.WAITLIST_PUBLIC_ORIGIN);
  if(origin.protocol!=='https:'||origin.origin!==env.WAITLIST_PUBLIC_ORIGIN||origin.username||origin.password)throw Error('WAITLIST_PUBLIC_ORIGIN must be an exact HTTPS origin without trailing slash.');
  return {mode:'live',origin:origin.origin,hostname:origin.hostname,operator:env.WAITLIST_OPERATOR,contact:env.WAITLIST_CONTACT,retention:env.WAITLIST_RETENTION,sitekey:env.TURNSTILE_SITE_KEY,secret:env.TURNSTILE_SECRET_KEY,apiKey:env.BREVO_API_KEY,listId:Number(env.BREVO_LIST_ID),templateId:Number(env.BREVO_DOI_TEMPLATE_ID)};
}
export function publicConfig(c){
  return {mode:c.mode,...(c.mode==='live'?{operator:c.operator,contact:c.contact,retention:c.retention,sitekey:c.sitekey}:{})};
}
// Single-process bounded backstop; a production deployment must also configure edge rate limits.
export function createLimiter(now=Date.now,max=10000){
  const records=new Map();
  return (key,limit,windowMs)=>{
    const time=now();
    for(const [k,v] of records)if(v.until<=time)records.delete(k);
    let v=records.get(key);
    if(!v){
      if(records.size>=max)return false;
      v={count:0,until:time+windowMs};records.set(key,v);
    }
    if(v.count>=limit)return false;
    v.count++;return true;
  };
}
export function createWaitlist(c,{fetcher=fetch,limit=createLimiter()}={}){
  const request=(url,options={})=>fetcher(url,{...options,redirect:'error',signal:AbortSignal.timeout(6500)});
  const success=()=>response(202,accepted);
  return async function submit(body,{origin,ip='unknown'}={}){
    if(c.mode==='disabled')return unavailable();
    if(origin!==c.origin)return response(403,'Registration request rejected.');
    if(!limit('ip:'+digest(ip),8,60000))return response(429,'Too many requests. Please try again in a minute.');
    if(!body||typeof body!=='object'||Array.isArray(body))return invalid();
    const email=emailAddress(body.email);
    if(!email||body.consent!==true||body.website!=='')return invalid();
    if(c.mode==='demo'){
      if(!email.endsWith('.test'))return response(400,'Use a fictional .test address for this local preview.');
      return response(200,'Preview complete. No registration was saved and no email was sent.');
    }
    if(typeof body.token!=='string'||!body.token||body.token.length>2048)return response(400,'Complete the security verification and try again.');
    try{
      const verify=await request('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({secret:c.secret,response:body.token})
      });
      if(!verify.ok)return unavailable();
      const token=await verify.json();
      if(!token.success||token.hostname!==c.hostname||token.action!=='quil_waitlist')return response(400,'Security verification failed. Please try again.');
      // Reserve before provider operations to stop concurrent duplicate submissions in this process.
      if(!limit('email:'+digest(email),1,900000))return response(429,'A request was recently received. Check your inbox or try again in 15 minutes.');
      const headers={'api-key':c.apiKey,'Accept':'application/json'};
      const existing=await request('https://api.brevo.com/v3/contacts/'+encodeURIComponent(email),{headers});
      if(existing.ok){
        const contact=await existing.json();
        if(typeof contact.emailBlacklisted!=='boolean'||!Array.isArray(contact.listIds))return unavailable();
        if(contact.emailBlacklisted||contact.listIds.includes(c.listId))return success();
      }else if(existing.status!==404){return unavailable();}
      const doi=await request('https://api.brevo.com/v3/contacts/doubleOptinConfirmation',{
        method:'POST',headers:{...headers,'Content-Type':'application/json'},
        body:JSON.stringify({email,includeListIds:[c.listId],templateId:c.templateId,redirectionUrl:c.origin+'/#confirmation',contactPixelTrackingConsent:false})
      });
      if(doi.status===429)return response(429,'Registration is busy. Please try again later.');
      return doi.status===201?success():unavailable();
    }catch{return unavailable();}
  };
}
