'use strict';
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const files={'/':['index.html','text/html'],'/desk.css':['desk.css','text/css'],'/desk.js':['desk.js','text/javascript']};
const origin='http://127.0.0.1:13080';
http.createServer((req,res)=>{
 const fail=(code,txt)=>{if(!res.headersSent)res.writeHead(code,{'Content-Type':'text/plain; charset=utf-8'});res.end(txt)};
 if(req.headers.host!=='127.0.0.1:13080'||(req.headers.origin&&req.headers.origin!==origin))return fail(403,'仅供本机访问');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors http://127.0.0.1:13081; object-src 'none'; base-uri 'none'; form-action 'self'");
 const key=req.url.split('?')[0];
 if(Object.hasOwn(files,key)){
  const [file,mime]=files[key];
  return fs.readFile(path.join(__dirname,'public',file),(err,buf)=>{
   if(err)return fail(404,'文件未找到');
   res.setHeader('Content-Type',mime+'; charset=utf-8');res.end(buf);
  });
 }
 if(key==='/health'){res.setHeader('Content-Type','text/plain');return res.end('workstation-2')}
 const isFile=key.startsWith('/storage/uploads/')||key.startsWith('/files/main/main/attachments/');
 if(!key.startsWith('/api/')&&!isFile)return fail(404,'没有此页面');
 if(isFile)res.setHeader('Content-Disposition','attachment');
 const headers={host:'127.0.0.1:13081','x-locale':'zh-CN','x-authenticator':'basic'};
 for (const name of ['content-type','content-length','authorization','accept'])if(req.headers[name])headers[name]=req.headers[name];
 function send(reply){
  for (const name of ['content-type','content-length'])if(reply.headers[name])res.setHeader(name,reply.headers[name]);
  res.writeHead(reply.statusCode);reply.pipe(res);
 }
 const proxy=http.request({hostname:'127.0.0.1',port:13081,path:req.url,method:req.method,headers},reply=>{
  if(isFile&&reply.statusCode===302&&reply.headers.location){
   reply.resume();
   const dest=new URL(reply.headers.location,'http://127.0.0.1:13081');
   if(dest.origin!=='http://127.0.0.1:13081'||!/^\/(files|storage|api)\//.test(dest.pathname))return fail(502,'仅可下载本地资料');
   return http.get(dest,{headers},send).on('error',()=>fail(502,'无法读取本地资料'));
  }
  send(reply);
 });
 proxy.on('error',()=>fail(502,'NocoBase 后台尚未就绪'));
 req.pipe(proxy);
}).listen(13080,'127.0.0.1',()=>console.log('工作台已启动 '+origin));
