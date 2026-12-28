const fs = require('node:fs');
const path = require('node:path');
const endpoint = 'http://127.0.0.1:13081/api/';
let token='';
async function api(route,body) {
  const res=await fetch(endpoint+route,{method:body?'POST':'GET',
    headers:{'content-type':'application/json','X-Authenticator':'basic','X-Locale':'zh-CN',...(token?{Authorization:'Bearer '+token}:{})},
    body:body?JSON.stringify(body):undefined});
  const json=await res.json();
  if (!res.ok||json.errors)throw Error(route+' '+res.status+' '+JSON.stringify(json.errors)?.slice(0,360));
  return json.data;
}
async function login(){
 const password=fs.readFileSync(path.join(__dirname,'workbench/.env'),'utf8').match(/^INIT_ROOT_PASSWORD=(.+)$/m)[1].trim();
 const result=await api('auth:signIn',{account:'owner',password});
 token=result.token;
 if(!token)throw Error('Login failed');
 return token;
}
const schema={
 wProjects:['工作台 · 项目','title 项目名称','phase 当前阶段','status 状态','deadline 截止日期','owner 负责人','milestones 里程碑 text','detail 项目说明 text'],
 wTasks:['工作台 · 任务','title 任务名称','project 关联项目 bigInt','deadline 计划日期','priority 优先级','hours 投入小时 double','finished 完成日期','detail 任务说明 text'],
 wFiles:['工作台 · 资料','title 文件名','project 关联项目 bigInt','category 文件夹','tags 标签','attachment 文件编号 bigInt','fileUrl 文件地址 text','bytes 文件大小 bigInt','recent 最近访问','detail 备注 text'],
 wResults:['工作台 · 成果复盘','title 成果名称','project 关联项目 bigInt','category 成果分类','deadline 目标日期','finished 验收日期','good 做得好 text','lack 待改善 text','plan 下一步 text','priority 优先级','fileId 对应资料 bigInt'],
 wNotes:['工作台 · 笔记','title 笔记标题','project 关联项目 bigInt','detail 正文 text','deadline 记录日期']
};
const component={string:['input','Input'],text:['textarea','Input.TextArea'],bigInt:['integer','InputNumber'],double:['number','InputNumber']};
async function configure(){
 await login();
 const data=await api('collections:list?pageSize=500');
 for(const [name,[title,...fields]] of Object.entries(schema)){
  if(!data.some(row=>row.name===name)){
   const columns=fields.map(field=>{
    const [name,title,type='string']=field.split(' ');
    const [iface,widget]=component[type];
    return {name,type,interface:iface,uiSchema:{title,type:['bigInt','double'].includes(type)?'number':'string','x-component':widget}};
   });
   await api('collections:create',{name,title,template:'general',autoGenId:true,createdAt:true,updatedAt:true,createdBy:false,updatedBy:false,fields:columns});
  }
  const rows=await api(name+':list?pageSize=1');
  if(!Array.isArray(rows))throw Error('Invalid response '+name);
  console.log(name+' ready');
 }
}
module.exports={api,login,configure,schema};
if(require.main===module)configure().catch(err=>{console.error(err.message);process.exitCode=1});
