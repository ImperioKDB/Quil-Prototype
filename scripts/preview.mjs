import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const types={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',woff2:'font/woff2',webp:'image/webp',svg:'image/svg+xml'};
const assetPath=/^\/assets\/(images|type|icons)\/[\w-]+\.(webp|woff2|css|svg)$/;
export async function preview(port=0){
  const server=createServer(async (req,res)=>{
    const path=req.url==='/'?'/index.html':req.url;
    if(!['GET','HEAD'].includes(req.method)||(!['/index.html','/app.js'].includes(path)&&!assetPath.test(path))){
      res.writeHead(404).end();return;
    }
    try{
      const data=await readFile(new URL('..'+path,import.meta.url));
      const etag='"'+createHash('sha256').update(data).digest('hex')+'"';
      const headers={'Content-Type':types[path.split('.').pop()],'Cache-Control':'no-cache',ETag:etag,Vary:'Accept-Encoding'};
      if(req.headers['if-none-match']===etag){res.writeHead(304,headers).end();return;}
      const gzip=/\bgzip\b/.test(req.headers['accept-encoding']||'')&&/\.(html|js|css|svg)$/.test(path);
      if(gzip)headers['Content-Encoding']='gzip';
      res.writeHead(200,headers).end(req.method==='HEAD'?undefined:gzip?gzipSync(data):data);
    }catch{res.writeHead(404).end();}
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve));
  return {url:'http://127.0.0.1:'+server.address().port,close:()=>server.close()};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const site=await preview(4173);console.log('Quil local preview at '+site.url);
}
