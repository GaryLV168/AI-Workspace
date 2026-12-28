const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const config=path.join(__dirname,'private','postgres-bin.txt');
function find(){
 const paths=[process.env.WORKSTATION_PG_BIN];
 if(fs.existsSync(config))paths.push(fs.readFileSync(config,'utf8').trim());
 paths.push(path.join(process.env.ProgramFiles||'C:/Program Files','PostgreSQL','18','bin'),'D:/PostgreSQL/18/bin',...process.env.PATH.split(path.delimiter));
 const commands=['initdb','pg_ctl','pg_dump','pg_restore','psql','postgres'];
 for(const folder of paths.filter(Boolean)){
  if(!commands.every(name=>fs.existsSync(path.join(folder,name+'.exe'))))continue;
  const version=execFileSync(path.join(folder,'postgres.exe'),['--version'],{encoding:'utf8',windowsHide:true});
  if(/\b18\./.test(version))return path.resolve(folder)+path.sep;
 }
 throw Error('PostgreSQL 18 not found. Set WORKSTATION_PG_BIN to the bin directory.');
}
module.exports=find();
if(require.main===module)console.log(module.exports);
