import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { config, publicConfig, createWaitlist } from './waitlist.mjs';

const headers={
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin',
  'X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':"default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
};
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',woff2:'font/woff2',webp:'image/webp',svg:'image/svg+xml'};
const json=(res,status,body)=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
const MAX_BODY=4096;
function readBody(req){
  return new Promise((resolve,reject)=>{
    let size=0,chunks=[],done=false;
    const fail=code=>{if(!done){done=true;chunks=[];reject(code);}};
    if(Number(req.headers['content-length'])>MAX_BODY)fail(413);
    req.on('data',chunk=>{if(done)return;size+=chunk.length;if(size>MAX_BODY){fail(413);return;}chunks.push(chunk);});
    req.on('end',()=>{if(!done){done=true;try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));}catch{reject(400);}}});
    req.on('error',()=>fail(400));req.on('aborted',()=>fail(400));
  });
}
export async function start({env=process.env,demo=false,port=Number(env.PORT||4180),host='127.0.0.1',fetcher=fetch}={}){
  if(demo&&host!=='127.0.0.1')throw Error('Demo is restricted to loopback.');
  const c=config(env,demo);
  const handler=createWaitlist(c,{fetcher});
  const server=createServer(async(req,res)=>{
    try{
      const path=new URL(req.url,'http://local.invalid').pathname;
      if(path==='/api/waitlist/config'){
        if(req.method!=='GET')return json(res,405,{message:'Method not allowed.'});
        return json(res,200,publicConfig(c));
      }
      if(path==='/api/waitlist'){
        if(req.method!=='POST')return json(res,405,{message:'Method not allowed.'});
        if(c.mode==='disabled')return json(res,503,{message:'Registration is not open yet.'});
        if(req.headers.origin!==c.origin)return json(res,403,{message:'Registration request rejected.'});
        if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return json(res,415,{message:'Unsupported request.'});
        let body;
        try{body=await readBody(req);}catch(code){return json(res,code===413?413:400,{message:'Invalid registration request.'});}
        // Ignore client-supplied forwarding headers. For live hosting, the edge must enforce per-IP limits
        // independently. A loopback reverse proxy may share this conservative local backstop.
        const result=await handler(body,{origin:req.headers.origin,ip:req.socket.remoteAddress||'unknown'});
        return json(res,result.status,result.body);
      }
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,headers).end();return;}
      const asset=/^\/assets\/(?:images\/portrait-(?:480|768|1200)\.webp|type\/[\w-]+\.(?:css|woff2)|icons\/quil\.svg)$/.test(path);
      let file=path==='/'||path==='/index.html'?new URL('./site.html',import.meta.url):path==='/waitlist.js'?new URL('./client.js',import.meta.url):asset?new URL('..'+path,import.meta.url):null;
      if(!file){res.writeHead(404,headers).end();return;}
      let data=await readFile(file);
      if(path==='/'||path==='/index.html'){
        if(c.mode==='live')data=Buffer.from(data.toString().replace('<meta name="robots" content="noindex, nofollow">','<meta name="robots" content="index, follow"><link rel="canonical" href="'+c.origin+'/"><meta property="og:url" content="'+c.origin+'/">'));
      }
      const ext=file.pathname.split('.').pop();
      const compressed=/\bgzip\b/.test(req.headers['accept-encoding']||'')&&['html','css','js','svg'].includes(ext);
      res.writeHead(200,{...headers,'Content-Type':types[ext]||'application/octet-stream','Cache-Control':asset?'public, max-age=3600':'no-cache',Vary:'Accept-Encoding',...(compressed?{'Content-Encoding':'gzip'}:{})});
      res.end(req.method==='HEAD'?undefined:compressed?gzipSync(data):data);
    }catch{if(!res.headersSent)res.writeHead(404,headers);res.end();}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,host,resolve));
  const url='http://127.0.0.1:'+server.address().port;
  if(demo)c.origin=url;
  return {url,mode:c.mode,close:()=>new Promise(resolve=>server.close(resolve))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const site=await start({demo:process.argv.includes('--demo')});
  console.log('Quil pre-launch at '+site.url+' ('+site.mode+' mode)');
}