// EVOLUA 1.5.3 — fichas e agenda, persistidas somente no backend autenticado.
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id),uid=()=>crypto.randomUUID();
const dayNames=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const isoDate=d=>d.toISOString().slice(0,10);
const dateLabel=d=>d?d.split('-').reverse().join('/'):'—';
export const occurs=(s,date)=>date>=s.start&&(!s.end||date<=s.end)&&(s.mode==='once'?date===s.start:(s.weekdays||[]).includes(new Date(date+'T12:00:00Z').getUTCDay()));
export const occurrenceId=(id,date)=>'tp-'+id+'-'+date;
export function monthDates(month){const [y,m]=month.split('-').map(Number),last=new Date(Date.UTC(y,m,0)).getUTCDate();return Array.from({length:last},(_,i)=>month+'-'+String(i+1).padStart(2,'0'));}
export function agendaFor(rows,workouts,month,today){
 const logs=new Map(workouts.map(x=>[x.id,x])),skips=new Set(rows.filter(r=>r.type==='skip').map(r=>r.id)),slots=rows.filter(r=>r.type==='schedule');
 const out=[];
 for(const date of monthDates(month))for(const r of slots)if(occurs(r.data,date)){
 const log=logs.get(occurrenceId(r.id,date)),skip=skips.has('skip-'+r.id+'-'+date);
 let snapshot=r.data.snapshot;if(log?.plano_treino_json)try{snapshot=JSON.parse(log.plano_treino_json);}catch{}
 out.push({id:r.id,date,time:r.data.time||'',snapshot,log,status:log?'done':skip?'skip':date<today?'late':date===today?'today':'planned'});
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.snapshot.name.localeCompare(b.snapshot.name));
}
let env,rows=[],active=false,loaded=false,busy=false,generation=0,user='',section='agenda',agendaFilter='all',error='';
const row=id=>rows.find(r=>r.id===id),plans=()=>rows.filter(r=>r.type==='plan'),schedules=()=>rows.filter(r=>r.type==='schedule');
const button=(label,action,id='',primary=false)=>`<button type="button" class="${primary?'':'secondary'}" data-train="${action}" data-id="${esc(id)}">${esc(label)}</button>`;
const statusLabels={done:'Realizado',skip:'Dispensado',late:'Não registrado',today:'Hoje',planned:'Planejado'};
const op=(type,id,data)=>({type,id,data,rev:row(id)?.rev||0});
async function refresh(){const gen=generation,x=await env.api('trainingLoad');if(gen!==generation)return;rows=x.rows||[];loaded=true;error='';}
async function write(o){const gen=generation,x=await env.api('trainingWrite',{op:o});if(gen!==generation)return;rows=x.rows||[];error='';}
export function resetTraining(){generation++;rows=[];active=false;loaded=false;busy=false;error='';user='';section='agenda';agendaFilter='all';if($('training-dialog')?.open)$('training-dialog').close();}
export function unmountTraining(){active=false;}
export async function mountTraining(context){
 if(context.userId!==user){resetTraining();user=context.userId;}
 env=context;active=true;draw();if(loaded)return;
 const gen=generation;try{await refresh();}catch(e){if(gen===generation)error=e.message;}if(gen===generation)draw();
}
const itemTarget=(plan,item)=>plan.kind==='Musculação'?[item.series&&item.series+' séries',item.reps&&item.reps+' reps',item.load&&'Carga: '+item.load,item.rest&&'Descanso: '+item.rest,item.target].filter(Boolean).join(' · '):[item.target,item.rest&&'Recuperação: '+item.rest].filter(Boolean).join(' · ');
function planDetail(p){return `<div class="tr-planitems">${p.items.map((i,j)=>`<div class="tr-planitem"><span class="tr-item-index">${j+1}</span><div><b>${esc(i.name)}</b><small>${esc(itemTarget(p,i)||'Sem meta detalhada')}</small>${i.notes?`<small>${esc(i.notes)}</small>`:''}</div></div>`).join('')}</div>${p.notes?`<p class="muted">${esc(p.notes)}</p>`:''}`;}
function agendaView(){
 const list=agendaFor(rows,env.workouts,env.month,env.today()),done=list.filter(x=>x.status==='done').length,skip=list.filter(x=>x.status==='skip').length;
 const visible=list.filter(a=>agendaFilter==='all'||agendaFilter==='today'&&a.date===env.today()||agendaFilter==='next'&&a.date>=env.today()&&a.status!=='done'&&a.status!=='skip'||agendaFilter==='pending'&&['late','today','planned'].includes(a.status));const dateGroups=new Map();for(const a of visible){if(!dateGroups.has(a.date))dateGroups.set(a.date,[]);dateGroups.get(a.date).push(a);}
 return `<div class="grid tr-metrics"><div class="card"><small>Planejados</small><div class="metric">${list.length}</div></div><div class="card"><small>Realizados</small><div class="metric">${done}</div></div><div class="card"><small>Pendentes</small><div class="metric">${list.length-done-skip}</div></div><div class="card"><small>Dispensados</small><div class="metric">${skip}</div></div></div>
 <p class="muted">A agenda não soma dias ativos. Só os treinos confirmados entram na meta anual, junto dos registros avulsos.</p>
 <div class="tr-tabs">${[['all','Mês inteiro'],['today','Hoje'],['next','Próximos'],['pending','Pendentes']].map(([k,n])=>button(n,'filter',k,k===agendaFilter)).join('')}</div>
 ${visible.length?[...dateGroups.entries()].map(([date,items])=>`<section class="card tr-day"><div class="tr-dayhead"><h3>${esc(dayNames[new Date(date+'T12:00:00Z').getUTCDay()])}, ${dateLabel(date)}</h3>${date===env.today()?'<span class="tr-status today">Hoje</span>':''}</div>${items.map(a=>`<article class="tr-session"><div class="tr-sessionhead"><div><small>${esc(a.snapshot.kind)}${a.time?' · '+esc(a.time):''}</small><h3>${esc(a.snapshot.name)}</h3><small>${a.snapshot.items.length} ${a.snapshot.kind==='Corrida'?'etapas':'exercícios'}${a.snapshot.min!==''?' · '+esc(a.snapshot.min)+' min previstos':''}${a.snapshot.km!==''?' · '+esc(a.snapshot.km)+' km previstos':''}</small></div><span class="tr-status ${a.status}">${statusLabels[a.status]}</span></div>
 <details><summary>Ver ficha</summary>${planDetail(a.snapshot)}</details>
 <div class="actions">${a.status==='done'?button('Editar realizado','complete',a.id+'|'+date):a.status==='skip'?button('Reativar','unskip',a.id+'|'+date):((date<=env.today()?button('Registrar realizado','complete',a.id+'|'+date,true):'')+button('Dispensar este dia','skip',a.id+'|'+date))}</div></article>`).join('')}</section>`).join(''):list.length?'<section class="card"><p>Nenhum treino neste filtro.</p>'+button('Ver mês inteiro','filter','all')+'</section>':'<section class="card"><h3>Nenhum treino programado neste mês</h3><p>Crie uma ficha de musculação ou corrida e escolha os dias para treinar.</p>'+button('Programar treino','schedule','',true)+'</section>'}`;
}
function plansView(){const pp=plans();return `${pp.length?pp.map(r=>`<section class="card"><div class="tr-sessionhead"><div><small>${esc(r.data.kind)}${r.data.archived?' · Arquivada':''}</small><h3>${esc(r.data.name)}</h3></div>${button('Editar','plan',r.id)}</div>${planDetail(r.data)}<div class="actions">${r.data.archived?button('Reativar ficha','archive',r.id):button('Programar','schedule',r.id,true)+button('Arquivar ficha','archive',r.id)}${button('Duplicar','duplicate',r.id)}</div></section>`).join(''):'<section class="card"><h3>Nenhuma ficha criada</h3><p>Cadastre os exercícios ou as etapas do seu plano.</p></section>'}`;}
function schedulesView(){const ss=schedules();return ss.length?ss.map(r=>{const d=r.data;return `<section class="card"><div class="tr-sessionhead"><div><small>${esc(d.snapshot.kind)} · ${d.mode==='once'?'Data única':'Semanal'}</small><h3>${esc(d.snapshot.name)}</h3></div>${button('Editar','editSchedule',r.id)}</div><p>${dateLabel(d.start)}${d.mode==='weekly'?' até '+(d.end?dateLabel(d.end):'sem data final'):''}${d.time?' · '+esc(d.time):''}</p>${d.mode==='weekly'?'<p>'+d.weekdays.map(x=>dayNames[x]).join(' · ')+'</p>':''}<small>Esta programação mantém a ficha da época em que foi criada.</small><div class="actions">${button('Excluir programação','deleteSchedule',r.id)}</div></section>`;}).join(''):'<p class="muted">Nenhuma programação cadastrada.</p>';}
function draw(){if(!active||!$('training-root'))return;const el=$('training-root');
 if(!loaded){el.innerHTML='<section class="card"><h2>Planejamento de treinos</h2><p>'+esc(error||'Carregando fichas e agenda…')+'</p>'+(error?button('Tentar novamente','refresh'):'')+'</section>';return;}
 el.innerHTML=`<section class="card tr-header"><div><h2>Planejamento de treinos</h2><p class="muted">Organize fichas de musculação, corrida e dias de treino.</p></div><div class="actions">${button('+ Ficha','plan','',true)}${button('+ Programar','schedule')}${button('Sincronizar','refresh')}</div></section><div class="tr-tabs" role="navigation" aria-label="Planejamento de treino">${[['agenda','Agenda'],['plans','Minhas fichas'],['schedules','Programações']].map(([k,n])=>button(n,'section',k,k===section)).join('')}</div>${error?`<p class="fin-alert danger">${esc(error)}</p>`:''}${section==='agenda'?agendaView():section==='plans'?plansView():schedulesView()}`;
}
function field(name,label,type='text',value='',required=false,extra=''){return `<label>${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}" ${required?'required':''} ${extra}></label>`;}
function area(name,label,value='',max=2000){return `<label>${esc(label)}<textarea name="${name}" maxlength="${max}">${esc(value)}</textarea></label>`;}
function select(name,label,options,value){return `<label>${esc(label)}<select name="${name}" required>${options.map(([k,l])=>`<option value="${esc(k)}" ${k===value?'selected':''}>${esc(l)}</option>`).join('')}</select></label>`;}
function dialog(title,content,save,label='Salvar'){
 let d=$('training-dialog');if(!d){d=document.createElement('dialog');d.id='training-dialog';document.body.append(d);}if(d.open)d.close();
 d.innerHTML=`<form id="training-form"><h2>${esc(title)}</h2><div class="tr-formfields">${content}</div><p id="tr-error" class="fin-alert danger" role="alert" hidden></p><div class="actions"><button type="button" class="secondary" id="tr-cancel">Cancelar</button><button type="submit">${esc(label)}</button></div></form>`;$('tr-cancel').onclick=()=>d.close();
 const f=$('training-form');f.onsubmit=async ev=>{ev.preventDefault();if(busy)return;busy=true;const b=ev.submitter;b.disabled=true;try{await save(Object.fromEntries(new FormData(f)),f);d.close();draw();}catch(e){$('tr-error').hidden=false;$('tr-error').textContent=e.message;}finally{busy=false;b.disabled=false;}};d.showModal();return f;
}
function editPlan(id,duplicate=false){
 const old=row(id),p=old?.data||{kind:'Musculação',name:'',notes:'',min:'',km:'',items:[{}]};
 const f=dialog(duplicate?'Duplicar ficha':old?'Editar ficha':'Criar ficha',select('kind','Modalidade',[['Musculação','Musculação'],['Corrida','Corrida']],p.kind)+field('name','Nome da ficha','text',duplicate?p.name+' (cópia)':p.name,true,'maxlength="100"')+`<div class="tr-formgrid">${field('min','Duração prevista (min)','number',p.min,false,'min="0" max="1440" step="any"')}${field('km','Distância prevista (km)','number',p.km,false,'min="0" max="500" step="any"')}</div><div id="tr-items"></div><button type="button" class="secondary" id="tr-add-item">+ Adicionar exercício / etapa</button>`+area('notes','Orientações da ficha',p.notes),async(a,f)=>{
 const items=[...$('tr-items').querySelectorAll('.tr-edititem')].map(el=>Object.fromEntries([...el.querySelectorAll('[data-key]')].map(x=>[x.dataset.key,x.value])));
 if(!items.length||items.some(x=>!x.name.trim()))throw Error('Informe o nome de cada exercício ou etapa.');
 await write(op('plan',old&&!duplicate?old.id:uid(),{kind:a.kind,name:a.name,min:a.min,km:a.km,notes:a.notes,items,archived:old&&!duplicate?old.data.archived:false}));section='plans';
 });
 function add(item={}){
 if($('tr-items').children.length>=40){$('tr-error').hidden=false;$('tr-error').textContent='Máximo de 40 itens por ficha.';return;}
 const el=document.createElement('div');el.className='tr-edititem';const inp=(k,label,max,cls='')=>`<label class="${cls}">${label}<input data-key="${k}" value="${esc(item[k]||'')}" maxlength="${max}" ${k==='name'?'required':''}></label>`;
 el.innerHTML=`<div class="tr-sessionhead"><b class="tr-item-number"></b><button type="button" class="secondary tr-remove">Remover</button></div>${inp('name','Exercício / etapa',120)}<div class="tr-muscle tr-formgrid">${inp('series','Séries',30)}${inp('reps','Repetições',40)}${inp('load','Carga planejada',50)}${inp('rest','Descanso / recuperação',40)}</div>${inp('target','Meta da etapa (distância, tempo, ritmo ou outra)',150)}${inp('notes','Observação',250)}`;
 $('tr-items').append(el);el.querySelector('.tr-remove').onclick=()=>{if($('tr-items').children.length>1){el.remove();renumber();}};renumber();toggle();
 }
 function renumber(){[...$('tr-items').children].forEach((x,i)=>x.querySelector('.tr-item-number').textContent='Item '+(i+1));}
 function toggle(){for(const x of $('tr-items').querySelectorAll('.tr-muscle'))x.hidden=f.elements.kind.value==='Corrida';}
 f.elements.kind.onchange=toggle;$('tr-add-item').onclick=()=>add();for(const item of p.items)add(item);
}
function editSchedule(id,planId=''){
 const old=row(id),d=old?.data||{},pp=plans().filter(r=>!r.data.archived||r.id===d.planId);
 if(!pp.length){editPlan('');return;}
 const defaultDate=env.month===env.today().slice(0,7)?env.today():env.month+'-01',start=d.start||defaultDate;
 const f=dialog(old?'Editar programação':'Programar treino',select('planId','Ficha',pp.map(r=>[r.id,r.data.name+' · '+r.data.kind]),d.planId||planId||pp[0].id)+select('mode','Frequência',[['once','Data específica'],['weekly','Repetir semanalmente']],d.mode||'once')+`<div class="tr-formgrid">${field('start','Data inicial / dia do treino','date',start,true,'min="2026-12-01" max="2100-12-31"')}${field('time','Horário (opcional)','time',d.time||'')}</div><div id="tr-weekly">${field('end','Data final (opcional)','date',d.end||'',false,'min="2026-12-01" max="2100-12-31"')}<div class="tr-weekdays">${dayNames.map((n,i)=>`<label><input type="checkbox" name="day${i}" ${(d.weekdays||[]).includes(i)?'checked':''}>${n}</label>`).join('')}</div></div>${old?'<label class="tr-check"><input type="checkbox" name="updateSnapshot"> Usar a versão atual da ficha nesta programação</label><p class="muted">Treinos já realizados preservam a ficha que foi executada. Alterar as datas pode alterar o histórico ainda não registrado.</p>':''}`,async(a)=>{
 const weekdays=dayNames.map((_,i)=>i).filter(i=>a['day'+i]);if(a.mode==='weekly'&&!weekdays.length)throw Error('Escolha pelo menos um dia da semana.');
 if(a.mode==='weekly'&&a.end&&a.end<a.start)throw Error('Data final anterior ao início.');
 await write(op('schedule',old?.id||uid(),{planId:a.planId,mode:a.mode,start:a.start,end:a.end,weekdays,time:a.time,updateSnapshot:!!a.updateSnapshot}));section='agenda';
 });
 const toggle=()=>{$('tr-weekly').hidden=f.elements.mode.value!=='weekly';};f.elements.mode.onchange=toggle;toggle();
}
function complete(encoded){
 const [id,date]=encoded.split('|'),r=row(id);if(!r||date>env.today())throw Error('Treino não disponível para registro.');
 const log=env.workouts.find(x=>x.id===occurrenceId(id,date));let p=r.data.snapshot,oldItems=[];
 try{if(log?.plano_treino_json)p=JSON.parse(log.plano_treino_json);if(log?.execucao_treino_json)oldItems=JSON.parse(log.execucao_treino_json);}catch{}
 dialog('Realizado · '+p.name,`<p>${dateLabel(date)} · ${esc(p.kind)}</p><p class="muted">Informe o que realizou. O registro só entra na meta de dias ativos depois de confirmar.</p><div class="tr-formgrid">${field('duration','Duração real (min)','number',log?.duracao_min??'',false,'min="0" max="1440" step="any"')}${field('distance','Distância real (km)','number',log?.distancia_km??'',false,'min="0" max="500" step="any"')}</div>${p.items.map((i,j)=>`<div class="tr-edititem"><label class="tr-check"><input type="checkbox" name="done${j}" ${oldItems[j]?.done?'checked':''}> <b>${esc(i.name)}</b></label><small>${esc(itemTarget(p,i))}</small>${field('actual'+j,p.kind==='Musculação'?'Séries, repetições e carga realizadas':'Tempo, distância ou ritmo realizados','text',oldItems[j]?.actual||'',false,'maxlength="200"')}</div>`).join('')}${area('notes','Observações do treino realizado',log?.observacoes||'',3000)}`,async a=>{
 const actual={duration:a.duration,distance:a.distance,notes:a.notes,items:p.items.map((_,i)=>({done:!!a['done'+i],actual:a['actual'+i]}))};
 await env.api('trainingComplete',{scheduleId:id,date,actual,expectedRev:log?.treino_rev||0});await env.reload();section='agenda';
 },log?'Salvar realizado':'Confirmar realizado');
}
async function handle(action,id){
 if(action==='section'){section=id;draw();return;}if(action==='filter'){agendaFilter=id;draw();return;}if(action==='deleteSchedule'){const r=row(id);if(!r)return;if(!confirm('Excluir a programação inteira? Treinos realizados não serão apagados.'))return;await write({id,rev:r.rev,del:true});draw();return;}
 if(action==='refresh'){await refresh();draw();return;}
 if(action==='plan')return editPlan(id);if(action==='duplicate')return editPlan(id,true);if(action==='schedule')return editSchedule('',id);if(action==='editSchedule')return editSchedule(id);
 if(action==='complete')return complete(id);
 if(action==='archive'){const r=row(id);if(!r)return;if(!confirm(r.data.archived?'Reativar ficha?':'Arquivar ficha? As programações existentes serão mantidas.'))return;await write(op('plan',id,{...r.data,archived:!r.data.archived}));draw();return;}
 if(action==='skip'||action==='unskip'){const [slot,date]=id.split('|'),key='skip-'+slot+'-'+date,r=row(key);if(action==='skip'){if(!confirm('Dispensar somente este dia?'))return;await write(op('skip',key,{scheduleId:slot,date}));}else if(r)await write({id:key,rev:r.rev,del:true});draw();}
}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-train]');if(!b||!active||busy)return;e.preventDefault();try{await handle(b.dataset.train,b.dataset.id||'');}catch(e){error=e.message;draw();}});
