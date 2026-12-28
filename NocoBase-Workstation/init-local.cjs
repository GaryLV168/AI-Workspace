const fs = require('node:fs'), path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process');
process.chdir(__dirname);
const pg=require('./pg-bin.cjs');
const secret=()=>crypto.randomBytes(26).toString('base64url');
const run=(cmd,args,options={})=>cp.execFileSync(cmd,args,{stdio:'inherit',windowsHide:true,...options});
for (const name of ['logs','private'])fs.mkdirSync(name,{recursive:true});
if (!fs.existsSync('private/pg-key')){
 if (fs.existsSync('pgdata/PG_VERSION'))throw Error('Existing data directory');
 const db=secret(),pw='A9k!'+secret().slice(0,17);
 fs.writeFileSync('private/pg-key',secret()+'\n',{flag:'wx'});
 fs.writeFileSync('private/首次登录.txt','工作台    http://127.0.0.1:13080/\r\n后台      http://127.0.0.1:13081/admin/\r\n用户名    owner\r\n密码      '+pw+'\r\n\r\n首次登录后可在 NocoBase 后台修改密码。此文件仅记录初始密码，不会同步更新。请妥善保管。\r\n',{flag:'wx'});
 const env=fs.readFileSync('workbench/.env','utf8').split(/\r?\n/).filter(s=>s.startsWith('APP_KEY='))[0];
 if(!env)throw Error('Missing APP_KEY');
 fs.writeFileSync('private/postgres-bin.txt',pg);
 fs.writeFileSync('workbench/.env',[env,'APP_ENV=production','NODE_ENV=production','APP_PORT=13081','APP_HOST=127.0.0.1','HOST=127.0.0.1','API_BASE_PATH=/api/','DB_LOGGING=off','DB_DIALECT=postgres','DB_HOST=127.0.0.1','DB_PORT=15432','DB_DATABASE=workbench','DB_USER=workbench','DB_PASSWORD='+db,'INIT_ROOT_EMAIL=owner@workbench.local','INIT_ROOT_PASSWORD='+pw,'INIT_ROOT_NICKNAME=工作台管理员','INIT_ROOT_USERNAME=owner','APP_LANG=zh-CN','TZ=Asia/Shanghai',''].join('\n'));
}
const data=path.resolve('pgdata');
if(!fs.existsSync('pgdata/PG_VERSION')){
 run(pg+'initdb.exe',['-D',data,'-U','pgowner','--auth=scram-sha-256','--pwfile='+path.resolve('private/pg-key'),'-E','UTF8','--locale=C','--no-instructions']);
 fs.appendFileSync('pgdata/postgresql.conf',"\nlisten_addresses='127.0.0.1'\nport=15432\nmax_connections=65\nshared_buffers='96MB'\n");
}
if(!fs.existsSync('pgdata/postmaster.pid'))run(pg+'pg_ctl.exe',['start','-D',data,'-w','-l',path.resolve('logs/postgres.log')]);
const dbpw=fs.readFileSync('workbench/.env','utf8').match(/^DB_PASSWORD=(.+)$/m)[1];
const opts={env:{...process.env,PGPASSWORD:fs.readFileSync('private/pg-key','utf8').trim()},input:"SELECT 'CREATE ROLE workbench LOGIN PASSWORD ''"+dbpw+"''' WHERE NOT EXISTS(SELECT FROM pg_roles WHERE rolname='workbench')\\gexec\nSELECT 'CREATE DATABASE workbench OWNER workbench' WHERE NOT EXISTS(SELECT FROM pg_database WHERE datname='workbench')\\gexec\n",stdio:['pipe','inherit','inherit']};
run(pg+'psql.exe',['-X','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p','15432','-U','pgowner','-d','postgres'],opts);
