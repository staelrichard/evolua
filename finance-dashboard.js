import {cash,brl,records,monthAdd,diffMonth,installment,debtSchedule,debtGroup,dueDate,lineRemaining,summarize,financialCash} from './finance-core.js?v=1.5.3';
const sum=(a,fn)=>cash(a.reduce((v,x)=>v+fn(x),0));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const months=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const label=m=>m?months[Number(m.slice(5,7))-1]+'/'+m.slice(0,4):'—';
const colors=['#398665','#bc8a40','#6685b5','#a476a7','#b9655b','#748c82','#cf9868','#568c9c','#8b8e56','#a06e83','#778295'];
const statusColors=['#398665','#bc8a40','#6685b5','#87938b'];
const pct=(n,d)=>d?Math.round(n/d*100):0;
const scope=m=>m<'2027-01'?'2026-12':'2027-01';
const safeMonth=m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m||'');
const positive=v=>Number.isFinite(Number(v))&&Number(v)>0;
// A single invoice total overrides itemized purchases in that competence.
export function knownCardSchedule(rows,card,from){
 const d=card.data,known=new Map(),payments=new Map();
 const entry=m=>{if(!known.has(m))known.set(m,{month:m,calc:0,manual:null,items:0});return known.get(m);};
 for(const r of records(rows,'txn')){
  const t=r.data;if(t.card!==card.id||t.method!=='Cartão'||t.kind!=='Gasto'||!safeMonth(t.first)||!Number.isInteger(Number(t.count))||!positive(t.count))continue;
  for(let i=0;i<Math.min(Number(t.count),1200);i++){const m=monthAdd(t.first,i);if(m<from||m<d.start)continue;const v=entry(m);v.calc=cash(v.calc+installment(t,m));v.items++;}
 }
 for(const r of records(rows,'invoice')){const t=r.data;if(!safeMonth(t.month)||t.month<from||t.month<d.start||r.id!=='inv-'+t.month+'-'+card.id)continue;entry(t.month).manual=cash(t.total);}
 for(const r of rows){const t=r.data;if(!['settle','cashpay'].includes(r.type)||t.key!=='card-'+card.id||!safeMonth(t.month)||t.month<from)continue;payments.set(t.month,cash((payments.get(t.month)||0)+Number(t.amount||0)));}
 return [...known.values()].map(v=>{const amount=v.manual===null?v.calc:v.manual,paid=payments.get(v.month)||0;return {...v,amount,paid,remaining:cash(Math.max(0,amount-paid)),mismatch:v.manual!==null&&v.calc>v.manual,due:dueDate(v.month,d.due)};}).sort((a,b)=>a.month.localeCompare(b.month));
}
export function dashboardData(rows,s,today){
 const from=scope(s.m),now=today.slice(0,7),anchor=s.m<now?now:s.m;
 const contracts=records(rows,'debt').map(r=>{
  const schedule=debtSchedule(rows,r).filter(x=>x.month>=from&&x.amount>0);
  const open=schedule.filter(x=>x.remaining>0),closed=schedule.filter(x=>x.remaining===0);
  const stopped=r.data.stop&&r.data.stop<=s.m,hasStop=!!r.data.stop;
  const state=stopped?'stopped':open.length?'open':schedule.length&&!hasStop?'paid':'unknown';
  return {id:r.id,name:r.data.name,group:debtGroup(r.data),state,schedule,open,closed,remaining:sum(open,x=>x.remaining),last:open.at(-1)?.month||'',previous:open.filter(x=>x.month<s.m).length,overdue:open.filter(x=>x.due&&x.due<today).length,hasStop};
 });
 const counts=['paid','open','unknown','stopped'].map(k=>contracts.filter(x=>x.state===k).length);
 const cards=records(rows,'card').map(r=>{
  const schedule=knownCardSchedule(rows,r,from),open=schedule.filter(x=>x.remaining>0),billed=schedule.filter(x=>x.amount>0),closed=billed.filter(x=>x.remaining===0);
  return {id:r.id,name:r.data.name,schedule,open,closed,billed,remaining:sum(open,x=>x.remaining),last:open.at(-1)?.month||'',previous:open.filter(x=>x.month<s.m).length,overdue:open.filter(x=>x.due&&x.due<today).length,mismatch:schedule.some(x=>x.mismatch)};
 });
 const outstanding=contracts.flatMap(x=>x.open),cardOpen=cards.flatMap(x=>x.open);
 const future=Array.from({length:12},(_,i)=>{const m=monthAdd(s.m,i);return {m,debt:sum(outstanding.filter(x=>x.month===m),x=>x.remaining),card:sum(cardOpen.filter(x=>x.month===m),x=>x.remaining)};});
 const history=Array.from({length:6},(_,i)=>monthAdd(s.m,i-5)).filter(m=>m>=from).map(m=>{
  const by=financialCash(rows,m),tx=records(rows,'txn').map(r=>r.data).filter(t=>t.date?.startsWith(m)),expenses=sum(tx.filter(t=>t.kind==='Gasto'&&t.method!=='Cartão'),t=>Number(t.amount||0)),extras=sum(tx.filter(t=>t.kind==='Extra'),t=>Number(t.amount||0));
  return {m,paid:cash(expenses+Object.entries(by).filter(([k])=>k!=='Receita').reduce((n,[,v])=>n+v,0)),received:cash(extras+(by.Receita||0))};
 });
 return {contracts,cards,counts,from,anchor,history,future,oldDebt:sum(outstanding.filter(x=>x.month<s.m),x=>x.remaining),oldCard:sum(cardOpen.filter(x=>x.month<s.m),x=>x.remaining),afterDebt:sum(outstanding.filter(x=>x.month>future.at(-1).m),x=>x.remaining),afterCard:sum(cardOpen.filter(x=>x.month>future.at(-1).m),x=>x.remaining)};
}
const go=(name,section)=>'<button type="button" class="secondary fin-dash-link" data-fin="section" data-id="'+esc(section)+'">'+esc(name)+'</button>';
function ring(items,center,sub,palette=colors){
 const total=sum(items,x=>x[1]);let pos=0;const stops=items.map((x,i)=>{const start=pos;pos+=total?x[1]/total*100:0;return palette[i%palette.length]+' '+start+'% '+pos+'%';});
 return '<div class="fin-donut-layout"><div class="fin-donut" style="--ring:'+ (total?'conic-gradient('+stops.join(',')+')':'var(--line)')+'" aria-hidden="true"><div><strong>'+esc(center)+'</strong><small>'+esc(sub)+'</small></div></div><div class="fin-legend">'+items.map((x,i)=>'<div><i style="--swatch:'+palette[i%palette.length]+'"></i><span>'+esc(x[0])+'</span><b>'+esc(x[2]??brl(x[1]))+'</b></div>').join('')+'</div></div>';
}
const meter=(items,total)=>'<div class="fin-meter" aria-hidden="true">'+items.map(([v,c])=>'<i style="width:'+Math.max(0,Math.min(100,total?v/total*100:0))+'%;background:'+c+'"></i>').join('')+'</div>';
function panel(title,body,action=''){return '<section class="card fin-dash-panel"><div class="fin-dash-heading"><h2>'+esc(title)+'</h2>'+action+'</div>'+body+'</section>';}
function barRows(items){const max=Math.max(1,...items.map(x=>x[1]));return items.map(([name,v],i)=>'<div class="fin-catrow"><div><span>'+esc(name)+'</span><b>'+brl(v)+'</b></div>'+meter([[v,colors[i%colors.length]]],max)+'</div>').join('');}
function series(rows,keys,palette){const max=Math.max(1,...rows.map(r=>keys.reduce((n,k)=>n+r[k],0)));return '<div class="fin-series">'+rows.map(r=>'<div class="fin-series-row"><span>'+label(r.m)+'</span><div class="fin-series-track">'+meter(keys.map((k,i)=>[r[k],palette[i]]),max)+'<small class="fin-series-detail">D: '+brl(r.debt)+' · C: '+brl(r.card)+'</small></div><b>'+brl(keys.reduce((n,k)=>n+r[k],0))+'</b></div>').join('')+'</div>';}
function timeText(last,anchor){if(!last)return '';const m=diffMonth(last,anchor);return m<0?'Última competência anterior ao mês de referência':m===0?'Última competência no mês de referência':m===1?'Última competência em 1 mês':'Última competência em '+m+' meses';}
function trackRows(items,kind,anchor){
 if(!items.length)return '<p class="muted">Nenhum '+(kind==='debt'?'contrato':'cartão')+' cadastrado.</p>';
 return items.map(x=>{
  const isDebt=kind==='debt',total=isDebt?x.schedule.length:x.billed.length,paid=x.closed.length,open=x.open.length;
  const text=isDebt?(x.state==='stopped'?'Acompanhamento encerrado — não equivale à quitação':x.state==='unknown'?'Sem cronograma conclusivo':x.state==='paid'?'Parcelas cadastradas quitadas':'Em andamento'):(open?'Faturas conhecidas pendentes':total?'Faturas conhecidas quitadas':x.schedule.length?'Fatura conhecida sem valor a pagar':'Sem fatura conhecida');
  return '<article class="fin-timeitem"><div class="fin-timehead"><div><b>'+esc(x.name)+'</b>'+(isDebt&&x.group!==x.name?'<small>'+esc(x.group)+'</small>':'')+'<small>'+esc(text)+'</small></div><div class="fin-time-amount"><small>Pendente conhecido</small><strong>'+ (total?brl(x.remaining):'—')+'</strong></div></div>'+
  (total?meter([[paid,statusColors[0]],[total-paid,statusColors[1]]],total)+'<div class="fin-timesub"><span>'+paid+'/'+total+' '+(isDebt?'parcelas':'faturas')+' quitadas</span><b>'+pct(paid,total)+'%</b></div>':'')+
  (open?'<p class="fin-timedate">Última pendente: <b>'+label(x.last)+'</b> · '+esc(timeText(x.last,anchor))+'</p>':'')+
  (x.overdue?'<p class="fin-dash-warning">'+x.overdue+' '+(isDebt?'parcela(s)':'fatura(s)')+' com vencimento anterior a hoje.</p>':'')+
  (!isDebt&&x.mismatch?'<p class="fin-dash-warning">Confira faturas: compras detalhadas acima do total informado.</p>':'')+
  (isDebt&&x.hasStop&&x.state!=='stopped'?'<small>Existe data de encerramento do acompanhamento.</small>':'')+'</article>';
 }).join('');
}
export function dashboardHTML(rows,s,today){
 const d=dashboardData(rows,s,today),n=d.contracts.length,paidParts=d.contracts.reduce((a,x)=>a+x.closed.length,0),allParts=d.contracts.reduce((a,x)=>a+x.schedule.length,0);
 const partsMonth=s.debts.filter(x=>x.amount>0),paidMonth=partsMonth.filter(x=>x.remaining===0).length;
 const obligations=[['Despesas fixas',s.categoryCost['Despesas fixas']],['Dízimo',s.categoryCost['Dízimo']],['Cartões',s.categoryCost.Cartões],['Dívidas',s.categoryCost.Dívidas],['Gastos avulsos',s.direct]].filter(x=>x[1]>0);
 const cat=Object.entries(s.cat).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
 const committed=s.expected>0?pct(s.total,s.expected):null;
 const projection=series(d.future,['debt','card'],[colors[1],colors[2]]);
 const historyMax=Math.max(1,...d.history.flatMap(x=>[x.received,x.paid]));
 const history=d.history.map(x=>'<div class="fin-histrow"><b>'+label(x.m)+'</b><div><div><span>Entradas</span><strong>'+brl(x.received)+'</strong></div>'+meter([[x.received,colors[0]]],historyMax)+'<div><span>Saídas</span><strong>'+brl(x.paid)+'</strong></div>'+meter([[x.paid,colors[4]]],historyMax)+'</div></div>').join('');
 return '<div class="fin-dash-grid">'+panel('Dinheiro do mês','<div class="fin-cash-hero"><div><small>Receita registrada / prevista</small><strong>'+brl(s.expected)+'</strong></div><div><small>Compromissos e gastos</small><strong>'+brl(s.total)+'</strong></div></div>'+meter([[Math.min(s.total,s.expected||s.total),committed!==null&&committed>100?colors[4]:colors[1]]],s.expected||s.total)+'<p class="fin-meter-caption">'+(committed===null?'Receita a definir':committed+'% da receita prevista comprometida')+'</p><div class="fin-cash-pair"><div><small>Saídas confirmadas</small><b>'+brl(s.paid)+'</b></div><div><small>A pagar</small><b>'+brl(s.pending)+'</b></div></div>'+meter([[s.paid,colors[0]],[s.pending,colors[1]]],s.paid+s.pending)+(s.complete?'':'<p class="fin-dash-warning">Dados incompletos: valores conhecidos, não saldo definitivo.</p>')+go('Receitas e contas','Receitas e contas'))+
 panel('Como o dinheiro está distribuído',obligations.length?ring(obligations,brl(sum(obligations,x=>x[1])),'compromissos e gastos')+'<p class="muted">Caixa efetivo e compromissos conhecidos ainda pendentes. Reserva registrada fica fora do consumo.</p>':'<p class="muted">Nenhum compromisso com valor conhecido neste mês.</p>')+
 panel('Dívidas acompanhadas',n?ring(['Quitadas','Em andamento','Sem cronograma conclusivo','Acompanhamento encerrado'].map((name,i)=>[name,d.counts[i],d.counts[i]]),n,'contratos',statusColors)+'<p><b>'+paidParts+' de '+allParts+'</b> parcelas conhecidas quitadas no cronograma</p>'+meter([[paidParts,colors[0]],[allParts-paidParts,colors[1]]],allParts)+'<p class="muted">Quitação significa todas as parcelas válidas do período cadastradas e confirmadas; encerrado não é quitado.</p><div class="fin-cash-pair"><div><small>Parcelas quitadas no mês selecionado</small><b>'+paidMonth+' de '+partsMonth.length+'</b></div><div><small>Parcelas pendentes no mês</small><b>'+ (partsMonth.length-paidMonth)+'</b></div></div>':'<p class="muted">Nenhuma dívida cadastrada.</p>',go('Ver dívidas','Dívidas'))+
 panel('Gastos por categoria',cat.length?barRows(cat)+'<p class="muted">Compras no cartão por competência e gastos avulsos; faturas sem detalhe aparecem separadamente.</p>':'<p class="muted">Cadastre gastos ou compras para identificar categorias.</p>',go('Ver gastos','Gastos'))+
 '</div><div class="fin-dash-grid">'+panel('Prazo dos contratos',trackRows(d.contracts,'debt',d.anchor)+'<p class="muted">Valores nominais conhecidos, não saldo bancário. Pagamentos antecipados já reduzem o saldo. Contagem a partir de '+label(d.anchor)+'.</p>',go('Ver cronogramas','Dívidas'))+
 panel('Prazo dos cartões',trackRows(d.cards,'card',d.anchor)+'<p class="muted">Última fatura pendente conhecida, não previsão definitiva de quitar o cartão. Compras futuras e faturas não informadas podem mudar o prazo.</p>',go('Ver cartões','Cartões'))+'</div>'+
 panel('Próximos 12 meses · parcelas e faturas pendentes','<div class="fin-inline-legend"><span><i style="--swatch:'+colors[1]+'"></i>Dívidas</span><span><i style="--swatch:'+colors[2]+'"></i>Cartões</span></div>'+projection+'<div class="fin-cash-pair"><div><small>Competências anteriores'+(s.m<'2027-01'?' (período de transição)':' (desde jan/2027)')+'</small><b>'+brl(d.oldDebt+d.oldCard)+'</b></div><div><small>Depois dos 12 meses</small><b>'+brl(d.afterDebt+d.afterCard)+'</b></div></div><p class="muted">Somente parcelas e faturas já cadastradas e não quitadas. Não inclui novos gastos ou dívidas sem cronograma. Dezembro e janeiro não são somados no orçamento mensal.</p>')+
 panel('Histórico de caixa · até 6 meses',history+'<p class="muted">Entradas recebidas e saídas confirmadas pela data real. Compras no cartão não são contadas novamente. Meses sem registro aparecem zerados, não necessariamente sem gastos.</p>');
}
export function dashboardPdf(rows,s,today){
 const d=dashboardData(rows,s,today),out=['','DASHBOARD - CRONOGRAMAS CONHECIDOS','Contratos: '+d.counts[0]+' quitados; '+d.counts[1]+' em andamento; '+d.counts[2]+' sem cronograma conclusivo; '+d.counts[3]+' encerrados (não significa quitados).'];
 for(const x of d.contracts)out.push(x.name+' | '+x.closed.length+'/'+x.schedule.length+' parcelas quitadas | Pendente '+brl(x.remaining)+(x.last?' | Última pendente '+x.last:'')+(x.state==='stopped'?' | Acompanhamento encerrado':x.state==='unknown'?' | Cronograma inconclusivo':''));
 out.push('Cartões: apenas faturas conhecidas, não saldo bancário.');
 for(const x of d.cards)out.push(x.name+' | '+x.closed.length+'/'+x.billed.length+' faturas quitadas | Pendente '+(x.billed.length?brl(x.remaining):'desconhecido')+(x.last?' | Última pendente '+x.last:''));
 out.push('Próximos 12 meses - pendências conhecidas:');
 for(const x of d.future)out.push(x.m+' | Dívidas '+brl(x.debt)+' | Cartões '+brl(x.card));
 out.push('Competências anteriores no período: '+brl(d.oldDebt+d.oldCard)+' | Após 12 meses: '+brl(d.afterDebt+d.afterCard));
 return out;
}
