import test from 'node:test';
import assert from 'node:assert/strict';
import { config, publicConfig, createWaitlist, createLimiter, emailAddress } from './waitlist.mjs';
import { start } from './server.mjs';

const env={WAITLIST_ENABLED:'1',WAITLIST_EDGE_PROTECTED:'1',WAITLIST_PUBLIC_ORIGIN:'https://quil.example',WAITLIST_OPERATOR:'Quil test operator',WAITLIST_CONTACT:'privacy@example.test',WAITLIST_RETENTION:'Test retention statement',BREVO_API_KEY:'fake-api-key',BREVO_LIST_ID:'14',BREVO_DOI_TEMPLATE_ID:'7',TURNSTILE_SITE_KEY:'fake-public',TURNSTILE_SECRET_KEY:'fake-private'};
const c=config(env);
const ctx={origin:c.origin,ip:'127.0.0.1'};
const body={email:'  DESIGNER@EXAMPLE.TEST ',consent:true,website:'',token:'mock'};
const reply=(status,data)=>({status,ok:status>=200&&status<300,json:async()=>data});
const token=reply(200,{success:true,hostname:c.hostname,action:'quil_waitlist'});
function fake(sequence){
  const calls=[];
  return {calls,submit:createWaitlist(c,{fetcher:async(url,options)=>{calls.push({url,options});assert.ok(sequence.length,'Unexpected provider call');return sequence.shift();}})};
}
test('configuration fails closed, hides secrets and rejects simultaneous demo/live',()=>{
  assert.equal(config({}).mode,'disabled');
  assert.throws(()=>config({WAITLIST_ENABLED:'1'}));
  assert.throws(()=>config({...env,WAITLIST_PUBLIC_ORIGIN:'http://quil.example'}));
  assert.throws(()=>config({...env,WAITLIST_EDGE_PROTECTED:'0'}));
  assert.throws(()=>config(env,true));
  assert.deepEqual(Object.keys(publicConfig(c)).sort(),['contact','mode','operator','retention','sitekey']);
});
test('validates and normalizes addresses',()=>{
  assert.equal(emailAddress(body.email),'designer@example.test');
  for(const x of ['x@bad','a..b@x.test','a@-x.test',' x @example.test ','a'.repeat(65)+'@x.test',null])assert.equal(emailAddress(x),null);
});
test('origin, consent, honeypot and missing token fail without provider access',async()=>{
  const f=fake([]);
  assert.equal((await f.submit(body,{...ctx,origin:'https://wrong.test'})).status,403);
  for(const x of [{consent:false},{website:'spam'},{token:''}])assert.equal((await f.submit({...body,...x},ctx)).status,400);
  assert.equal(f.calls.length,0);
});
test('valid request uses DOI only, with a server-controlled list/template and redirect',async()=>{
  const f=fake([token,reply(404,{}),reply(201,{})]);
  assert.equal((await f.submit(body,ctx)).status,202);
  assert.equal(f.calls.length,3);
  assert.equal(f.calls[2].url,'https://api.brevo.com/v3/contacts/doubleOptinConfirmation');
  assert.deepEqual(JSON.parse(f.calls[2].options.body),{email:'designer@example.test',includeListIds:[14],templateId:7,redirectionUrl:'https://quil.example/#confirmation',contactPixelTrackingConsent:false});
  assert.equal(f.calls[2].options.headers['api-key'],'fake-api-key');
});
test('token replay/hostname/action rejection never reaches Brevo',async()=>{
  for(const v of [{success:false},{success:true,hostname:'bad.test',action:'quil_waitlist'},{success:true,hostname:c.hostname,action:'wrong'}]){
    const f=fake([reply(200,v)]);
    assert.equal((await f.submit(body,ctx)).status,400);
    assert.equal(f.calls.length,1);
  }
});
test('confirmed and suppressed contacts get generic responses without DOI',async()=>{
  for(const v of [{emailBlacklisted:true,listIds:[]},{emailBlacklisted:false,listIds:[14]}]){
    const f=fake([token,reply(200,v)]);
    assert.equal((await f.submit(body,ctx)).status,202);
    assert.equal(f.calls.length,2);
  }
});
test('provider failure and repeat submissions do not falsely succeed',async()=>{
  const f=fake([token,reply(404,{}),reply(500,{}),token]);
  assert.equal((await f.submit(body,ctx)).status,503);
  assert.equal((await f.submit(body,ctx)).status,429);
  const other=fake([token,reply(500,{})]);
  assert.equal((await other.submit(body,ctx)).status,503);
});
test('bounded rate limiter expires and rejects over capacity',()=>{
  let now=0;const limit=createLimiter(()=>now,2);
  assert.equal(limit('a',1,100),true);assert.equal(limit('a',1,100),false);
  assert.equal(limit('b',1,100),true);assert.equal(limit('c',1,100),false);
  now=100;assert.equal(limit('c',1,100),true);
});
test('HTTP demo serves public homepage only and never calls providers',async()=>{
  const site=await start({env:{},demo:true,port:0,fetcher:async()=>{throw Error('unexpected network');}});
  try{
    const h=await fetch(site.url);
    assert.equal(h.status,200);const page=await h.text();
    assert.match(page,/id="waitlist-form"/);
    assert.match(page,/noindex, nofollow/);
    assert.doesNotMatch(page,/src="app\.js"|href="#\//);
    assert.match(h.headers.get('content-security-policy'),/frame-ancestors 'none'/);
    for(const path of ['/app.js','/p/forma','/sign-in','/prelaunch/server.mjs','/package.json','/.git/config']){
      assert.equal((await fetch(site.url+path)).status,404,path);
    }
    for(const path of ['/waitlist.js','/assets/type/fonts.css','/assets/images/portrait-768.webp','/assets/icons/quil.svg'])assert.equal((await fetch(site.url+path)).status,200,path);
    const send=(payload,origin=site.url)=>fetch(site.url+'/api/waitlist',{method:'POST',headers:{origin,'content-type':'application/json'},body:typeof payload==='string'?payload:JSON.stringify(payload)});
    const r=await send(body);assert.equal(r.status,200);assert.match((await r.json()).message,/No registration was saved/);
    assert.equal((await send({...body,email:'real@example.com'})).status,400);
    assert.equal((await send(body,'https://wrong.test')).status,403);
    assert.equal((await send('x'.repeat(5000))).status,413);
  }finally{await site.close();}
});
test('HTTP default configuration has no email registration or provider access',async()=>{
  const site=await start({env:{},port:0,fetcher:async()=>{throw Error('unexpected network');}});
  try{
    const r=await fetch(site.url+'/api/waitlist/config');assert.deepEqual(await r.json(),{mode:'disabled'});
    const post=await fetch(site.url+'/api/waitlist',{method:'POST',headers:{origin:site.url,'content-type':'application/json'},body:JSON.stringify(body)});
    assert.equal(post.status,503);
  }finally{await site.close();}
});
