'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 home:'M3 10 12 3l9 7v11h-6v-7H9v7H3z',
 check:'M4 4h11M4 4v16h16v-9M8 11l4 4L21 5',
 layers:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 file:'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h5',
 folder:'M2 19V5h8l2 3h10v11z M2 10h20',
 chart:'M3 20h18M5 16v-5h2v5zm6 0V6h2v10zm6 0V2h2v14z',
 cal:'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4m-9 7h3m4 0h3m-10 3h3',
 pen:'M4 16 16 4l4 4L8 20l-5 1zM13 7l4 4',
 gear:'M9 4 10 2h4l1 2 3 1 2 3-1 3 2 2-2 4-3 1-1 3H9l-1-3-3-1-2-4 2-2-1-3 2-3zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 find:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
 reload:'M20 10A8 8 0 1 0 19 17M20 4v6h-6',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 3',
 play:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 8l6 4-6 4z',
 star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
 tick:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 6-7',
 target:'M21 12a9 9 0 1 1-9-9M16 12a4 4 0 1 1-4-4m0 4 9-9m0 0v5m0-5h-5',
 trend:'M3 18l6-7 4 3 8-10m0 0v7m0-7h-7',
 plus:'M12 4v16M4 12h16',close:'M5 5l14 14M19 5 5 19',
 down:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',flag:'M4 22V4q4-3 8 0t9 0v10q-4 3-9 0t-8 0'
};
const icon=(n,s=17)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="${paths[n]}"/></svg>`;
const names={wProjects:'项目',wTasks:'任务',wFiles:'资料',wResults:'成果',wNotes:'笔记'};
const kinds=Object.keys(names), num=v=>Number(v)||0;
const local=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
const day=(offset=0,src=new Date())=>{const d=new Date(src);d.setDate(d.getDate()+offset);return local(d)};
const short=v=>v?String(v).slice(5,10):'—';
const monday=()=>day(-((new Date().getDay()+6)%7));
const month=()=>day().slice(0,7);
const percentage=(a,b)=>b?Math.round(100*a/b):0;
const group=(rows,key)=>{const m=new Map;for(const r of rows){const k=r[key]||'其他';m.set(k,(m.get(k)||0)+1)}return [...m].sort((a,b)=>b[1]-a[1])};
// The portable preview must never read a live session or call the NocoBase API.
const offline=location.protocol==='file:'||document.documentElement.hasAttribute('data-preview');
let token=offline?null:sessionStorage.getItem('work-token'),demo=false,scope='',projectTab=0,fileTab=0,folder='',data={},timer,epoch=0,currentList;
const db=key=>data[key]||[];
const scoped=key=>db(key).filter(r=>!scope||String(key==='wProjects'?r.id:r.project)===scope);
const related=(k,id)=>db(k).filter(x=>String(x.project)===String(id));
const projectName=id=>db('wProjects').find(p=>String(p.id)===String(id))?.title||'未关联项目';
const progress=p=>{const a=related('wTasks',p.id);return p.status==='已完成'?100:percentage(a.filter(t=>t.finished).length,a.length)};
const status=p=>p.status==='已完成'?'已完成':p.status==='阻滞'||p.deadline&&p.deadline<day()?'阻滞':p.status||'进行中';
const badge=s=>`<span class="tag ${({'高':'red','阻滞':'red','中':'gold','已完成':'done','已验收':'done','进行中':'green','待办':'gray','未开始':'gray','低':'gray','逾期':'red'})[s]||''}">${esc(s)}</span>`;
const btn=(action,body,cls='',title='')=>`<button type="button" class="${cls}" data-action="${esc(action)}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''}>${body}</button>`;
const clip=s=>`<span class="clip" title="${esc(s)}">${esc(s)}</span>`;
const empty=(s,act)=>`<div class="empty">${act?btn(act,esc(s),'text'):esc(s)}</div>`;
const titleBar=(ic,title,more='',to='')=>`<div class="hrow"><div class="lead">${icon(ic,16)}${clip(title)}</div>${more?btn(to,more+' ›','more'):''}</div>`;
const options=(arr,val)=>arr.map(x=>{const [v,text]=Array.isArray(x)?x:[x,x];return `<option value="${esc(v)}" ${String(v)===String(val)?'selected':''}>${esc(text)}</option>`}).join('');
const byDue=(a,b)=>(a.deadline||'9999').localeCompare(b.deadline||'9999');
function toast(text){clearTimeout(timer);$('toast').hidden=false;$('toast').textContent=text;timer=setTimeout(()=>$('toast').hidden=true,3600)}
function fail(e){const node=$('modal').open&&$('modal').querySelector('.err');if(node)node.textContent=e.message;else toast(e.message)}
async function request(route,body){
 if(offline)throw Error('离线预览仅使用示例数据。');
 const headers={'X-Authenticator':'basic','X-Locale':'zh-CN'};
 if(token)headers.Authorization='Bearer '+token;
 const form=body instanceof FormData;
 if(!form&&body)headers['Content-Type']='application/json';
 const res=await fetch('/api/'+route,{method:body?'POST':'GET',headers,body:form?body:body?JSON.stringify(body):undefined});
 const json=await res.json().catch(()=>({}));
 if(res.status===401&&!route.startsWith('auth:signIn'))logout();
 if(!res.ok||json.errors)throw Error(json.errors?.[0]?.message||'操作失败，请检查 NocoBase 服务（'+res.status+'）');
 return json;
}
async function loadAll(k){
 const rows=[];
 for(let page=1;;page++){
  const {data:part,meta}=await request(k+':list?sort=-id&pageSize=200&page='+page);
  if(!Array.isArray(part))throw Error('未取得'+names[k]+'记录');
  rows.push(...part);
  if(!part.length||!meta||page>=meta.totalPage||rows.length>=meta.count||!meta.totalPage&&!meta.count)break;
 }
 return rows;
}
async function refresh(){
 const n=++epoch;
 if(!demo){
  const rows=await Promise.all(kinds.map(loadAll));
  if(n!==epoch)return;
  data=Object.fromEntries(kinds.map((k,i)=>[k,rows[i]]));
 }
 if(!db('wProjects').some(x=>String(x.id)===scope))scope='';
 $('desk').hidden=false;$('login').hidden=true;render();
}
function logout(){
 epoch++;sessionStorage.removeItem('work-token');token=null;data={};demo=false;scope='';folder='';projectTab=fileTab=0;
 $('modal').close();$('desk').hidden=true;$('login').hidden=false;$('signin').reset();$('authErr').textContent='';
}
$('signin').onsubmit=async e=>{
 e.preventDefault();const form=e.target,submit=form.querySelector('.primary');submit.disabled=true;
 try{
  const {data:r}=await request('auth:signIn',Object.fromEntries(new FormData(form)));
  if(!r.token)throw Error('请检查账号或密码');
  token=r.token;sessionStorage.setItem('work-token',token);demo=false;form.reset();await refresh();
 }catch(err){$('authErr').textContent=err.message}finally{submit.disabled=false}
};
const examples=()=>{
 const wProjects=['产品迭代优化','用户调研项目','知识库建设','数据看板升级','流程优化专项'].map((title,i)=>({id:i+1,title,phase:['开发实现','数据分析','内容整理','上线发布','方案评审'][i],deadline:day([9,16,23,-3,-1][i]),status:['进行中','进行中','进行中','已完成','阻滞'][i],milestones:['需求确认','方案评审',['开发实现','数据分析','内容整理','开发实现','流程试行'][i],'测试验收','上线发布'].map((s,j)=>s+' '+day([9,16,23,-3,-1][i]-24+j*6)).join('\n')}));
 const wTasks=[],wFiles=[],wResults=[],wNotes=[];
 const titles=['完成项目方案优化','整理用户访谈记录','更新数据看板指标','撰写调研分析报告','确认跨部门协作计划','检查知识库目录'];
 for(const [i,q] of [8,6,5,10,3].entries()){
  for(let j=0;j<10;j++){
   const done=j<q,idx=[[0,3],[1,4],[2,5],[],[]][i][j-q];
   const d=done?day(-((i*4+j)%13)):idx!=null?day():day(3+j);
   wTasks.push({id:wTasks.length+1,title:!done&&idx!=null?titles[idx]:wProjects[i].title+' · 子任务 '+(j+1),project:i+1,finished:done?d:'',deadline:d,priority:j%3?'中':'高',hours:done?1.25:0})
  }
 }
 ;['项目方案 V2.1.pdf','用户调研问卷.xlsx','竞品分析报告.pdf','产品需求文档 PRD.docx','项目复盘模板.pptx','开发计划.xlsx','数据指标字典.docx','评审记录.pdf'].forEach((title,i)=>wFiles.push({id:i+1,title,category:['项目资料','调研数据','分析报告','学习笔记'][i%4],project:i%5+1,bytes:2100000+i*230000,tags:['方案','数据','分析','需求','模板'][i%5],updatedAt:day(-i),createdAt:day(-i)}));
 ;['项目 V1.0 成功上线','输出用户调研分析报告','完成知识库结构搭建','优化数据处理流程','编制产品需求文档','更新销售看板','完成访谈纪要','发布协作规范','推进项目进入测试阶段','完善资料库目录','跟进满意度反馈'].forEach((title,i)=>wResults.push({id:i+1,title,project:i%5+1,category:['项目交付','文档产出','流程优化','知识沉淀'][i%4],deadline:day(0),finished:i<8?day():null,good:'项目按期上线，目标达成情况良好。',lack:'前期需求确认时间偏长。',plan:'提前对齐关键需求，优化评审流程。',priority:['高','中','低'][i%3]}));
 const prior=day(-1,new Date(month()+'-01T12:00:00'));
 const next=new Date(month()+'-01T12:00:00');next.setMonth(next.getMonth()+1);
 wResults.slice(8).forEach((r,i)=>r.deadline=day(6+i*5,next));
 wResults.push({id:12,title:'完成多端适配验证',project:3,category:'项目交付',deadline:day(),priority:'中'});
 wTasks.push({id:51,title:'上月方案评估',finished:prior,deadline:prior,hours:18.9,project:1,priority:'中'});
 ['评审报告','访谈问卷','原型初稿'].forEach((title,i)=>wResults.push({id:13+i,title,project:1,deadline:prior,finished:prior,category:'项目交付'}));
 return {wProjects,wTasks,wFiles,wResults,wNotes}
};

function panel(cls,ic,title,k,html){
 return `<section id="${cls}" class="panel ${cls}"><h2 class="ribbon">${btn('list:'+k,icon(ic,21)+title)}</h2><div class="rtools">${btn('list:'+k,'全部'+names[k])}${btn('new:'+k,icon('plus',14)+(k==='wFiles'?'上传':'新增'))}</div>${html}</section>`;
}
const metrics=arr=>'<div class="metrics">'+arr.map(([ic,name,v])=>`<div class="metric">${icon(ic,24)}<div><small>${name}</small><b>${v}</b></div></div>`).join('')+'</div>';
const tabs=(arr,id,which)=>'<div class="tabs">'+arr.map((s,i)=>btn(which+':'+i,s,i===id?'on':'')).join('')+'</div>';
const ring=(txt,gradient,caption='')=>`<div class="ring" style="background:conic-gradient(${gradient})"><b>${txt}${caption?'<small>'+caption+'</small>':''}</b></div>`;
const legend=arr=>'<div class="legend">'+arr.map(([color,key,n])=>`<div><i style="background:${color}"></i>${clip(key)}<strong>${n}</strong></div>`).join('')+'</div>';
function trend(rows){
 const date=Array.from({length:7},(_,i)=>day(i-6));
 const counts=date.map(d=>rows.filter(t=>t.finished===d).length);
 const points=counts.map((v,i)=>[6+i*29,58-v*46/Math.max(...counts,1)]);
 const shape=points.map(p=>p.join(',')).join(' ');
 return `<svg viewBox="0 0 186 66" class="plot" role="img" aria-label="本周每日完成量 ${counts.join('，')}"><defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#a8d771" stop-opacity=".42"/><stop offset="1" stop-color="#a8d771" stop-opacity=".04"/></linearGradient></defs>
 <path d="M6 15H180M6 36H180M6 58H180" stroke="#e6eddf" stroke-dasharray="3 2"/>
 <polygon points="6,62 ${shape} 180,62" fill="url(#fade)"/><polyline points="${shape}" fill="none" stroke="#8ab250" stroke-width="2.3"/>
 ${points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="3" stroke="#88ad46" fill="white" stroke-width="2"><title>${date[i]} 完成 ${counts[i]} 项</title></circle>`).join('')}</svg><div class="days">${date.map(x=>'<span>周'+'日一二三四五六'[new Date(x+'T12:00:00').getDay()]+'</span>').join('')}</div>`;
}
function overview(ps,ts,rs){
 const today=day(),start=monday(),end=day(6,new Date(start+'T12:00:00'));
 const week=ts.filter(t=>t.deadline>=start&&t.deadline<=end);
 const count=week.filter(t=>t.finished).length,ratio=percentage(count,week.length);
 const active=ps.filter(p=>status(p)==='进行中').length;
 const finished=rs.filter(r=>r.finished).length;
 const current=week.slice().sort((a,b)=>Number(!!a.finished)-Number(!!b.finished)||byDue(a,b));
 const side=[['home','工作总览','home'],['check','任务管理','list:wTasks'],['layers','项目推进','list:wProjects'],['folder','资料管理','list:wFiles'],['chart','成果复盘','list:wResults'],['cal','日程日历','calendar'],['pen','笔记灵感','list:wNotes'],['gear','设置','settings']];
 const list=current.slice(0,6).map(t=>`<div class="line tiny ${t.finished?'finished':''}"><input aria-label="完成 ${esc(t.title)}" type="checkbox" data-task="${t.id}" ${t.finished?'checked':''}>${btn('edit:wTasks:'+t.id,clip(t.title),'grow')}<small>${short(t.deadline)}</small>${badge(t.finished?'已完成':t.deadline<today?'逾期':t.deadline===today?'进行中':'待办')}</div>`).join('');
 const focus=ts.filter(t=>!t.finished).sort((a,b)=>Number(b.priority==='高')-Number(a.priority==='高')||byDue(a,b)).slice(0,3);
 const recent=scoped('wFiles').sort((a,b)=>String(b.updatedAt).localeCompare(a.updatedAt)).slice(0,3);
 return panel('overview','grid','工作总览','wTasks',`<nav class="side"><div class="brand">${icon('grid',16)}个人工作台</div>${side.map(([ic,n,act],i)=>btn(act,icon(ic,16)+n,!i?'active':i===7?'last':'')).join('')}</nav>
 <div class="inside">${metrics([['cal','今日待办',ts.filter(t=>!t.finished&&t.deadline===today).length],['layers','进行中项目',active],['chart','本周完成',ts.filter(t=>t.finished>=start&&t.finished<=end).length],['target','本月目标',rs.length?percentage(finished,rs.length)+'%':'—']])}
 <div class="dual trend"><div>${titleBar('star','本周任务（'+week.length+' 项）')}${list||empty('添加本周任务','new:wTasks')}</div>
 <div>${titleBar('trend','近七日进展趋势')}${trend(ts)}${titleBar('target','本周任务进度')}<div class="pieGroup">${ring(ratio+'%',`#8ab548 ${ratio}%,#eaf0e3 0`)}${legend([['#8bb850','已完成',count],['#d4dfc6','待完成',week.length-count]])}</div></div></div>
 <div class="dual cut"><div>${titleBar('target','近期重点')}${focus.map(t=>`<div class="line tiny"><i class="dot"></i>${btn('edit:wTasks:'+t.id,clip(t.title),'grow')}<small>${short(t.deadline)}</small></div>`).join('')||empty('暂无待办')}</div><div>${titleBar('file','最近产出')}${recent.map(f=>`<div class="line tiny">${icon('file',13)}${btn('edit:wFiles:'+f.id,clip(f.title),'grow')}<small>${short(f.updatedAt)}</small></div>`).join('')||empty('暂无资料')}</div></div></div>`);
}
function road(p){
 if(!p)return empty('新建项目并设置阶段节点','new:wProjects');
 const steps=(p.milestones||'').split('\n').map(x=>x.trim()).filter(Boolean).map(x=>[x.replace(/\s*\d{4}-\d\d-\d\d$/,''),x.match(/\d{4}-\d\d-\d\d$/)?.[0]]);
 const index=steps.findIndex(([s])=>p.phase===s);
 if(!steps.length)return empty('为当前项目添加里程碑','edit:wProjects:'+p.id);
 return '<div class="road">'+steps.map(([s,date],i)=>`<div class="${p.status==='已完成'||index>i?'passed':index===i?'now':''}"><i></i>${clip(s)}<small>${short(date)}</small></div>`).join('')+'</div>';
}
function projects(ps){
 const focus=ps[0];
 const counts=['进行中','已完成','阻滞'].map(s=>ps.filter(p=>status(p)===s).length);
 const rows=ps.slice(0,5).map(p=>{
  const n=progress(p);
  return `<button class="tr ${scope===String(p.id)?'picked':''}" data-action="focus:${p.id}" title="选中项目，联动四区">${clip(p.title)}<span class="pct"><span class="track"><i class="${n===100?'full':''}" style="width:${n}%"></i></span><em>${n}%</em></span>${clip(p.phase||'待安排')}<span>${short(p.deadline)}</span>${badge(status(p))}</button>`;
 }).join('');
 const pages=[
  `<div class="table"><div class="tr head"><span>项目名称</span><span>进度</span><span>阶段</span><span>截止日期</span><span>状态</span></div>${rows||empty('创建第一个项目','new:wProjects')}</div>`,
  ps.slice(0,4).map(p=>titleBar('flag',p.title,'编辑','edit:wProjects:'+p.id)+road(p)).join(''),
  ps.slice(0,7).map(p=>`<div class="line">${btn('edit:wProjects:'+p.id,clip(p.title),'grow')}<span style="width:42%" class="pct"><span class="track"><i style="width:${progress(p)}%"></i></span><em>${progress(p)}%</em></span>${badge(status(p))}</div>`).join(''),
  ps.slice(0,6).map(p=>`<div class="line">${btn('edit:wProjects:'+p.id,clip(p.title),'grow')}<small>${esc(p.owner||'未指定负责人')}</small><span>${related('wTasks',p.id).length} 项任务</span><span>${related('wResults',p.id).filter(r=>r.finished).length} 项成果</span></div>`).join('')
 ];
 return panel('projects','layers','项目推进','wProjects',metrics([['folder','项目总数',ps.length],['play','进行中',counts[0]],['tick','已完成',counts[1]],['clock','阻滞',counts[2]]])+tabs(['项目列表','里程碑','进度看板','项目概览'],projectTab,'pt')+(pages[projectTab]||empty('请先新建项目','new:wProjects'))+(projectTab===1?'':`<div class="cut">${titleBar('cal','里程碑时间线'+(focus?' · '+focus.title:''),focus?'编辑':'',focus?'edit:wProjects:'+focus.id:'')}${road(focus)}</div>`));
}

const size=n=>n>1048576?(n/1048576).toFixed(1)+' MB':n?Math.ceil(n/1024)+' KB':'—';
function files(fs){
 const folders=group(fs,'category'),tags=[...new Set(fs.flatMap(f=>(f.tags||'').split(/[,，\s]+/).filter(Boolean)))];
 const visible=fs.filter(f=>!folder||(fileTab===2?f.tags?.split(/[,，\s]+/).includes(folder):f.category===folder)).filter(f=>fileTab!==3||f.recent).sort((a,b)=>String(fileTab===3?b.recent:b.updatedAt).localeCompare(fileTab===3?a.recent:a.updatedAt));
 const rows=visible.slice(0,5).map(f=>{
  const ext=f.title.split('.').pop().toUpperCase().slice(0,4);
  const color=ext==='PDF'?'#d64b45':ext.startsWith('XLS')?'#2b9960':ext.startsWith('PPT')?'#d88128':'#447cc5';
  return `<div class="tr file">${btn('edit:wFiles:'+f.id,`<span class="fileIcon" style="background:${color}">${esc(ext)}</span>${clip(f.title)}`,'grow')}${badge(f.category||'其他')}<span>${size(f.bytes)}</span><span>${short(f.updatedAt)}</span>${btn('download:'+f.id,icon('down',15),'','下载 '+f.title)}</div>`;
 }).join('');
 const nav=fileTab===2?tags:folders.map(([name])=>name);
 return panel('files','folder','资料管理','wFiles',metrics([['file','资料总数',fs.length],['folder','文件夹',folders.length],['star','本月新增',fs.filter(f=>f.createdAt?.startsWith(month())).length],['layers','标签',tags.length]])+
 tabs(['全部资料','按文件夹','按标签','最近使用'],fileTab,'ft')+
 ([1,2].includes(fileTab)?`<div class="tools" style="flex-wrap:wrap;margin:8px 0">${nav.map(name=>btn('filter:'+encodeURIComponent(name),esc(name),name===folder?'primary':'tag')).join('')}</div>`:'')+
 `<div class="table"><div class="tr file head"><span>文件名称</span><span>文件夹</span><span>大小</span><span>更新</span><span></span></div>${rows||empty(fs.length?'当前筛选没有资料':'上传第一份资料',fs.length?'':'new:wFiles')}</div>
 <div class="cut">${titleBar('folder','资料文件夹（'+folders.length+'）','查看更多','list:wFiles')}<div class="folderList">${folders.slice(0,4).map(([s,n])=>btn('folder:'+encodeURIComponent(s),icon('folder',20)+`<span class="clip">${esc(s)}<small>（${n}）</small></span>`)).join('')}</div>${folders.length?'':empty('上传时填写文件夹名称即可分类')}</div>`);
}
function results(rs,ts){
 const accepted=scoped('wResults').filter(r=>r.finished?.startsWith(month()));
 const planned=rs.filter(r=>r.finished),todo=scoped('wResults').filter(r=>!r.finished).sort(byDue);
 const hoursFor=m=>ts.filter(t=>(t.finished||t.deadline)?.startsWith(m)).reduce((s,t)=>s+num(t.hours),0);
 const currentStart=new Date(month()+'-01T12:00:00');
 const prev=day(-1,currentStart).slice(0,7);
 const nextDate=new Date(currentStart);nextDate.setMonth(nextDate.getMonth()+1);
 const future=todo.filter(t=>t.deadline?.startsWith(local(nextDate).slice(0,7)));
 const totalHours=hoursFor(month()),previousHours=hoursFor(prev);
 const lastAccepted=scoped('wResults').filter(r=>r.finished?.startsWith(prev)).length;
 const delta=totalHours>0&&previousHours>0&&lastAccepted?Math.round(100*(accepted.length*previousHours/(lastAccepted*totalHours)-1)):null;
 const efficiency=delta===null?'—':(delta>0?'+':'')+delta+'%';
 const last=accepted.find(r=>r.good||r.lack||r.plan)||accepted[0];
 const colors=['#d9b84b','#95b459','#62ad96','#ac92c7','#d78b4f','#6492bb'];
 let offset=0;
 const cats=group(accepted,'category');
 const gradient=cats.map(([,n],i)=>{const start=offset;offset+=100*n/accepted.length;return colors[i%6]+' '+start+'% '+offset+'%'}).join(',')||'#edece5 100%';
 const ratio=rs.length?percentage(planned.length,rs.length)+'%':'—';
 return panel('results','chart','成果复盘','wResults',metrics([['star','完成成果',accepted.length],['target','目标达成率',ratio],['trend','<span title="每小时验收成果数与上月相比的变化，缺少可比较数据时显示横线">效率提升</span>',efficiency],['clock','投入时长',Number(totalHours.toFixed(2))+' h']])+
 `<div class="dual"><div>${titleBar('star','关键成果清单','查看全部','list:wResults')}${accepted.slice(0,5).map(r=>`<div class="line">${icon('tick',16)}${btn('edit:wResults:'+r.id,clip(r.title),'grow')}<small>${short(r.finished)}</small></div>`).join('')||empty('记录成果或制定目标','new:wResults')}</div>
 <div>${titleBar('chart','成果分布（本月）')}<div class="pieGroup">${ring(accepted.length+' 项',gradient,'已验收')}${legend(cats.slice(0,5).map(([s,n],i)=>[colors[i],s,n+'项']))}</div></div></div>
 <div class="dual cut"><div class="review">${titleBar('pen','复盘总结',last?'详情':'',last?'edit:wResults:'+last.id:'')}${last?['good','lack','plan'].map((key,i)=>`<p class="clip" title="${esc(last[key])}"><b>${['优点','不足','改进'][i]}　</b>${esc(last[key]||'待补充')}</p>`).join(''):empty('验收成果后在此记录经验')}</div>
 <div>${titleBar('target',future.length?'下月目标与计划':'下阶段目标与计划')}${(future.length?future:todo).slice(0,4).map(r=>`<div class="line">${btn('edit:wResults:'+r.id,icon('flag',14)+clip(r.title),'grow')}<small>${short(r.deadline)}</small>${badge(r.priority||'中')}</div>`).join('')||empty('添加下一项目标','new:wResults')}</div></div>`);
}
function render(){
 const ps=scoped('wProjects'),ts=scoped('wTasks'),rs=scoped('wResults').filter(r=>r.deadline?.startsWith(month()));
 $('top').innerHTML=`<div class="lead">${btn('home','<span class="logo"></span>我的工作台','brand')}<span class="sub">${new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'})}</span>${demo?badge('示例预览'):''}</div>
 <div class="tools"><select id="scope" aria-label="项目筛选">${options([['','全部项目'],...db('wProjects').map(p=>[p.id,p.title])],scope)}</select>${btn('search',icon('find',19),'icon','搜索')+btn('refresh',icon('reload',19),'icon','刷新')+btn('full',icon('full',19),'icon','全屏')+btn('settings',icon('gear',19),'icon','设置')+btn(demo?'exitDemo':'create',demo?(offline?'重置示例':'退出示例'):icon('plus',17)+'新建','primary')}</div>`;
 $('main').innerHTML=overview(ps,ts,rs)+projects(ps)+files(scoped('wFiles'))+results(rs,ts);
 $('footer').innerHTML=`<span>${demo?'示例数据仅供体验，退出后清除':'NocoBase 2 · 本机工作空间　'+new Date().toLocaleTimeString('zh-CN')+' 已同步'}</span><span>${scope?'已筛选 '+esc(projectName(scope))+'　'+btn('home','清除筛选','text'):'点击项目行，查看关联任务、资料与成果'}</span>`;
 $('scope').onchange=e=>focusProject(e.target.value);
 fitScreen();
}
function fitScreen(){
 const desk=$('desk');
 desk.style.zoom='1';
 if(innerWidth>=1130&&!desk.hidden){
  const height=desk.getBoundingClientRect().height;
  desk.style.zoom=String(Math.min(1,Math.max(.8,(innerHeight-3)/height)));
 }
}
window.addEventListener('resize',fitScreen);
function focusProject(id){scope=String(id);folder='';fileTab=projectTab=0;render()}


const modal=$('modal');
function dialog(title,body,wide=false){
 modal.className=wide?'wide':'';
 modal.innerHTML=`<div class="row modalHead"><h2>${esc(title)}</h2>${btn('close',icon('close',20),'icon','关闭')}</div><div class="dialogBody">${body}<p class="err" role="alert"></p></div>`;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
const item=(k,id)=>db(k).find(r=>String(r.id)===String(id));
const labels={title:'名称',project:'所属项目',phase:'当前阶段',owner:'负责人',priority:'优先级',status:'项目状态',milestones:'里程碑 · 每行一个，阶段名称后可加日期',deadline:'计划日期',finished:'完成日期',hours:'实际投入（小时）',detail:'说明',category:'分类',tags:'标签 · 用空格或逗号分隔',good:'做得好',lack:'待改善',plan:'下一步行动',fileId:'关联资料',file:'选择文件'};
function edit(k,id){
 const orig=id?item(k,id):null;
 if(id&&!orig)throw Error('未找到记录，请刷新');
 const isFile=k==='wFiles',isResult=k==='wResults',isProject=k==='wProjects';
 const r=orig||{project:scope,deadline:day(),priority:'中',status:'进行中',category:isFile?(fileTab===1&&folder?folder:'项目资料'):'项目交付',hours:0};
 const fields=[];
 function field(key,type='text',opts={}){
  const v=r[key]??'';
  const props=`name="${key}" ${opts.required?'required':''} ${opts.placeholder?'placeholder="'+esc(opts.placeholder)+'"':''}`;
  const label=opts.label||labels[key];
  const input=Array.isArray(type)?`<select ${props}>${options(type,v)}</select>`:type==='area'?`<textarea rows="${opts.rows||3}" ${props}>${esc(v)}</textarea>`:`<input ${props} type="${type}" ${type==='number'?'min="0" step="0.01"':''} value="${esc(v)}" ${type==='text'?'maxlength="245"':''}>`;
  fields.push(`<label class="${opts.wide||type==='area'?'wideField':''}">${esc(label)}${input}</label>`);
 }
 if(isFile&&!orig)field('file','file',{wide:true,required:true});
 field('title','text',{wide:true,required:true,label:isFile?'资料名称':names[k]+'名称'});
 if(!isProject)field('project',[['','未关联项目'],...db('wProjects').map(p=>[p.id,p.title])]);
 if(isProject){
  field('owner');field('deadline','date',{label:'项目截止日期',required:true});
  field('phase','text',{placeholder:'例如 方案评审'});field('status',['进行中','未开始','阻滞','已完成']);
  field('milestones','area',{rows:4,placeholder:'需求确认 '+day()+'\n方案评审 '+day(4)+'\n上线发布 '+day(14)});
 }
 if(k==='wTasks'||isResult){
  field('priority',['高','中','低']);field('deadline','date',{label:isResult?'目标日期':'计划完成日期',required:true});
  field('finished','date',{label:isResult?'验收日期（留空为计划）':'完成日期（留空为待办）'});
  if(!isResult)field('hours','number',{wide:true});
 }
 if(isFile){field('category','text',{label:'文件夹名称',required:true});field('tags','text',{wide:true})}
 if(isResult){
  field('category','text',{label:'成果分类',required:true});
  field('fileId',[['','暂不关联'],...db('wFiles').map(f=>[f.id,f.title])]);
  field('good','area');field('lack','area');field('plan','area');
 }else{
  if(k==='wNotes')field('deadline','date',{label:'记录日期',required:true});
  field('detail','area',{label:k==='wNotes'?'笔记正文':'补充说明',rows:k==='wNotes'?7:3});
 }
 dialog((orig?'编辑':isFile?'上传':'新建')+names[k],`<form id="editor"><div class="form">${fields.join('')}</div><div class="actions">
 ${orig?btn('delete:'+k+':'+id,'删除','danger'):''}
 ${isFile&&orig?btn('download:'+id,'下载文件','soft'):''}
 ${isResult&&orig?.fileId?btn('download:'+orig.fileId,'关联资料','soft'):''}
 ${btn('close','取消','soft')}<button class="primary" type="submit">保存</button></div></form>`);
 const form=$('editor');
 if(form.elements.file)form.elements.file.onchange=e=>{const f=e.target.files[0];if(f)form.elements.title.value=f.name};
 if(form.elements.finished)form.elements.finished.max=day();
 form.onsubmit=async e=>{
  e.preventDefault();
  const save=form.querySelector('[type=submit]');save.disabled=true;
  try{
   const obj=Object.fromEntries(new FormData(form));
   const file=obj.file;delete obj.file;
   for(const [key,value] of Object.entries(obj)){
    obj[key]=value.trim();
    if(['project','fileId'].includes(key))obj[key]=value||null;
    if(key==='hours')obj.hours=num(value);
   }
   if(!obj.title)throw Error('请填写名称');
   if(file){
    const fd=new FormData();fd.append('file',file);
    if(demo){obj.fileUrl=URL.createObjectURL(file);obj.bytes=file.size}
    else{
     const {data:attached}=await request('attachments:create',fd);
     const a=Array.isArray(attached)?attached[0]:attached;
     if(!a?.id)throw Error('未取得附件编号');
     obj.attachment=a.id;obj.fileUrl=a.url||'/'+[a.path,a.filename].filter(Boolean).join('/');obj.bytes=file.size;
    }
   }
   await saveRow(k,obj,id);
   if(k==='wFiles'){folder='';fileTab=0}
   if(isProject&&!orig)scope='';
   if(obj.project&&scope&&String(obj.project)!==scope)scope='';
   modal.close();await refresh();toast(demo?'示例已更新':'已保存至 NocoBase');
  }catch(err){fail(err)}finally{save.disabled=false}
 };
}
async function saveRow(k,obj,id){
 if(demo){
  if(id)Object.assign(item(k,id),obj,{updatedAt:day()});
  else data[k].unshift({...obj,id:Date.now(),createdAt:day(),updatedAt:day()});
 }else await request(k+(id?':update?filterByTk='+id:':create'),obj);
}
function confirmDelete(k,id){
 const r=item(k,id);
 if(k==='wProjects'&&kinds.slice(1).some(key=>related(key,id).length))throw Error('该项目仍有关联记录，请先将任务、资料、笔记和成果移出。');
 if(k==='wFiles'&&db('wResults').some(t=>String(t.fileId)===id))throw Error('请先解除成果与这份资料的关联。');
 dialog('确认删除',`<p>确定删除“${esc(r.title)}”吗？${k==='wFiles'?'对应的附件也会从本机工作台移除。':'此操作无法撤销。'}</p><div class="actions">${btn('edit:'+k+':'+id,'返回','soft')}${btn('remove:'+k+':'+id,'确认删除','danger')}</div>`);
}
async function removeRow(k,id){
 const r=item(k,id);
 if(demo)data[k]=db(k).filter(o=>String(o.id)!==id);
 else{
  if(k==='wFiles'&&r.attachment)await request('attachments:destroy?filterByTk='+r.attachment,{});
  await request(k+':destroy?filterByTk='+id,{});
 }
 modal.close();await refresh();toast('已删除');
}
async function download(id){
 const f=item('wFiles',id);
 if(!f)throw Error('资料不存在');
 if(!f.fileUrl)throw Error('这是示例条目。登录后可上传和下载真实文件。');
 const path=new URL(f.fileUrl,location.origin);
 if(!demo&&!path.pathname.startsWith('/storage/uploads/')&&!path.pathname.startsWith('/files/main/main/attachments/'))throw Error('请在 NocoBase 后台查看该附件');
 const res=await fetch(demo?f.fileUrl:path.pathname+path.search,{headers:demo?{}:{Authorization:'Bearer '+token}});
 if(!res.ok)throw Error('下载失败，请检查附件存储');
 const a=document.createElement('a');a.href=URL.createObjectURL(await res.blob());a.download=f.title;a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 await saveRow('wFiles',{recent:new Date().toISOString()},f.id);await refresh();
}
function listRow(k,r){
 const info={
 wProjects:[r.phase,r.owner,r.deadline,status(r),progress(r)+'%'],
 wTasks:[projectName(r.project),r.deadline,r.priority,r.hours?r.hours+' h':'',r.finished?'已完成':'待办'],
 wFiles:[projectName(r.project),r.category,r.tags,size(r.bytes)],
 wResults:[projectName(r.project),r.category,r.deadline,r.finished?'已验收':'待验收'],
 wNotes:[projectName(r.project),r.deadline,r.detail?.slice(0,38)]
 };
 return `<div class="listRow">${k==='wTasks'?`<input type="checkbox" aria-label="完成 ${esc(r.title)}" data-task="${r.id}" ${r.finished?'checked':''}>`:badge(names[k])}
 ${btn('edit:'+k+':'+r.id,`<strong>${esc(r.title)}</strong><small>${esc(info[k].filter(Boolean).join(' · '))}</small>`,'grow')}
 ${k==='wProjects'?btn('focus:'+r.id,'查看项目','soft'):k==='wFiles'?btn('download:'+r.id,icon('down'),'icon','下载'):''}${btn('edit:'+k+':'+r.id,'编辑','soft')}</div>`;
}
function list(k,value=''){
 currentList=k;
 const heading=k?names[k]+'管理':'全局搜索';
 dialog(heading,`<div class="row"><input id="find" class="grow" value="${esc(value)}" placeholder="输入名称、标签、笔记或项目关键词" aria-label="搜索">${k?btn('new:'+k,'＋ 新建'+names[k],'primary'):''}</div>
 <div class="row" style="margin:12px 0"><span id="counter" class="sub"></span>${scope&&k&&k!=='wProjects'?btn('all:'+k,'取消项目筛选','text'):''}</div><div id="rows"></div>`,true);
 const update=()=>{
  const q=$('find').value.trim().toLowerCase();
  const entries=(k?[k]:kinds).flatMap(key=>(k&&key!=='wProjects'?scoped(key):db(key)).filter(r=>[...Object.values(r),projectName(r.project)].join(' ').toLowerCase().includes(q)).map(r=>[key,r]));
  $('counter').textContent=(scope&&k&&k!=='wProjects'?projectName(scope)+' · ':'')+'共 '+entries.length+' 条';
  $('rows').innerHTML=entries.map(a=>listRow(...a)).join('')||empty('暂无匹配记录');
 };
 update();$('find').oninput=update;$('find').focus();
}
function calendar(d=day()){
 const selected=new Date(d+'T12:00:00'),ym=d.slice(0,7),first=new Date(ym+'-01T12:00:00');
 const count=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
 const entries=['wTasks','wProjects','wResults'].flatMap(k=>scoped(k).map(r=>[k,r]));
 const days=Array.from({length:count},(_,i)=>{
  const date=day(i,first),n=entries.filter(([,r])=>r.deadline===date).length;
  return btn('calendar:'+date,String(i+1)+(n?'<small>'+n+'项</small>':''),(d===date?'focus ':'')+(n?'has':''));
 });
 dialog('日程日历',`<div class="row">${btn('calendar:'+day(-1,first),'‹ 上月','soft')}<b>${ym}</b>${btn('calendar:'+day(count,first),'下月 ›','soft')}</div>
 <div class="calendar">${[...'一二三四五六日'].map(s=>'<span>周'+s+'</span>').join('')}${'<i></i>'.repeat((first.getDay()+6)%7)}${days.join('')}</div>
 <div class="row"><strong>${d}</strong>${btn('schedule:'+d,'＋ 添加任务','text')}</div>${entries.filter(([,r])=>r.deadline===d).map(a=>listRow(...a)).join('')||empty('当天没有安排')}`,true);
}


function settings(){
 dialog('工作台设置',`<p class="sub">${demo?'当前为本地示例，退出后清除。':'本机工作空间 · NocoBase 2.2.66'}</p>
 <div class="choice" style="margin:16px 0">${demo?'':'<a href="http://127.0.0.1:13081/admin/" target="_blank" rel="noopener">打开 NocoBase 后台 ↗</a>'}
 ${btn('info','指标与使用说明')+btn('full','切换全屏')+btn(demo?'exitDemo':'demo',demo?(offline?'重置示例':'退出示例'):'查看示例大屏')+(demo?'':btn('logout','退出登录'))}</div>`);
}
async function action(cmd){
 const [act,k,id]=cmd.split(':');
 switch(act){
  case 'home':modal.close();focusProject('');break;
  case 'focus':modal.close();focusProject(scope===k?'':k);break;
  case 'search':list(null);break;
  case 'calendar':calendar(k);break;
  case 'schedule':edit('wTasks');$('editor').elements.deadline.value=k;break;
  case 'refresh':await refresh();toast('数据已刷新');break;
  case 'full':modal.close();if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();break;
  case 'settings':settings();break;
  case 'info':dialog('指标与使用说明','<div class="review"><p>选择项目行可联动四区。点击标题或“全部”进入管理列表。按 / 搜索，按 Esc 关闭弹窗。</p><p>本周从周一开始。任务列表按计划日筛选，折线图按实际完成日计数。项目进度为已完成任务数 ÷ 全部任务数。手动标记项目已完成后进度为 100%。</p><p>里程碑逐行填写，如“测试验收 2026-12-30”。当前阶段应与节点名称相同，之前的节点将显示为完成。过期且未完成的项目计入阻滞。</p><p>本月目标按目标日期归属，达成率为其中已验收的比例。完成成果按验收日期统计。工时按完成日归属，未完成的任务按计划日归属。</p><p>资料按文件夹和标签分类。成果可关联资料，验收日期留空即为后续目标。复盘摘要展示本月最近录入且填写过总结的已验收成果。</p></div>');break;
  case 'create':dialog('新建',`<div class="choice">${kinds.map((s,i)=>btn('new:'+s,icon(['layers','check','folder','star','pen'][i])+(s==='wFiles'?'上传':'新建')+names[s])).join('')}</div>`);break;
  case 'list':list(k);break;
  case 'all':focusProject('');list(k);break;
  case 'edit':case 'new':edit(k,id);break;
  case 'delete':confirmDelete(k,id);break;
  case 'remove':await removeRow(k,id);break;
  case 'download':await download(k);break;
  case 'pt':projectTab=Number(k);render();break;
  case 'ft':folder='';fileTab=Number(k);render();break;
  case 'folder':fileTab=1;folder=decodeURIComponent(k);render();break;
  case 'filter':folder=folder===decodeURIComponent(k)?'':decodeURIComponent(k);render();break;
  case 'close':modal.close();break;
  case 'demo':modal.close();demo=true;scope='';data=examples();folder='';projectTab=fileTab=0;await refresh();break;
  case 'exitDemo':
   modal.close();db('wFiles').forEach(f=>{if(f.fileUrl)URL.revokeObjectURL(f.fileUrl)});
   if(offline){await action('demo');toast('已重置示例数据');break}
   demo=false;scope='';data={};folder='';projectTab=fileTab=0;
   if(token)await refresh();else logout();break;
  case 'logout':try{await request('auth:signOut',{})}finally{logout()}break;
 }
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-action]');if(!button||button.disabled)return;
 button.disabled=true;
 action(button.dataset.action).catch(fail).finally(()=>button.disabled=false);
});
document.addEventListener('change',async e=>{
 const box=e.target;if(!box.dataset.task)return;
 box.disabled=true;const query=$('find')?.value;
 try{
  await saveRow('wTasks',{finished:box.checked?day():''},box.dataset.task);
  await refresh();
  if(modal.open&&query!==undefined)list(currentList,query);
 }catch(err){box.checked=!box.checked;fail(err)}finally{box.disabled=false}
});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!modal.open&&!$('desk').hidden){e.preventDefault();list(null)}});
if(offline)action('demo').catch(fail);
else if(token)refresh().catch(e=>{logout();$('authErr').textContent=e.message});else logout();
setInterval(()=>{
 if(token&&!demo&&!document.hidden&&!modal.open&&!document.activeElement?.matches('input,select,textarea')){
  refresh().catch(()=>toast('自动同步失败，稍后将重试'));
 }
},60000);
