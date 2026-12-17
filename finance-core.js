export const cash=v=>Math.round((Number(v)||0)*100)/100;
export const brl=v=>cash(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export const monthAdd=(m,n)=>{const [y,x]=m.split('-').map(Number),a=new Date(Date.UTC(y,x-1+n,1));return a.toISOString().slice(0,7);};
export const diffMonth=(a,b)=>{const [y,m]=a.split('-').map(Number),[z,n]=b.split('-').map(Number);return (y-z)*12+m-n;};
export const dueDate=(m,d)=>{if(!d)return '';const [y,x]=m.split('-').map(Number),last=new Date(Date.UTC(y,x,0)).getUTCDate();return m+'-'+String(Math.min(last,Number(d))).padStart(2,'0');};
export const fifth=m=>{let c=0;for(let d=1;d<=12;d++){const w=new Date(dueDate(m,d)+'T12:00:00Z').getUTCDay();if(w!==0&&w!==6&&++c===5)return d;}};
export const fixed=[['energy','Energia'],['phone','Telefonia'],['hair','Corte de cabelo'],['isabella','Isabella']];
export const basePlan=m=>({month:m,salary:'',advance:'',energy:'',phone:'',hair:'',isabella:'',reserve:10,budget:'',salaryDay:fifth(m),advanceDay:17,energyDay:'',phoneDay:'',hairDay:'',isabellaDay:'',titheDay:''});
export const get=(rows,id)=>rows.find(r=>r.id===id)?.data;
export const records=(rows,t)=>rows.filter(r=>r.type===t);
export function planFor(rows,m){
 const own=get(rows,'plan-'+m);if(own)return own;
 const prev=records(rows,'plan').filter(r=>r.data.month<m&&(m<'2027-01'||r.data.month>='2027-01')).sort((a,b)=>b.data.month.localeCompare(a.data.month))[0]?.data;
 return {...basePlan(m),...(prev||{}),month:m,energy:'',salaryDay:fifth(m),advanceDay:prev?.advanceDay||17};
}
export function installment(t,m){
 if(t.method!=='Cartão'||!t.first||!t.count)return 0;
 const i=diffMonth(m,t.first);if(i<0||i>=t.count)return 0;
 const cents=Math.round(t.amount*100),q=Math.floor(cents/t.count);return (q+(i<cents%t.count?1:0))/100;
}
export const debtGroup=d=>d.group||(/mercado/i.test(d.name)?'Mercado Crédito':/ita[uú]/i.test(d.name)?'Itaú':/nubank/i.test(d.name)?'Nubank':d.name);
export const scheduleActive=(d,m)=>!!(d.start&&d.count&&(!d.stop||m<d.stop)&&diffMonth(m,d.start)>=0&&diffMonth(m,d.start)<d.count);
export const lineRemaining=l=>l.remaining??cash(Math.max(0,(l.amount||0)-l.paid));
export const settleCategory=k=>k==='salary'||k==='advance'?'Receita':k==='tithe'?'Dízimo':k.startsWith('card-')?'Cartões':k.startsWith('debt-')?'Dívidas':'Despesas fixas';
export function debtInstallment(rows,r,m){
 const d=r.data;if(!scheduleActive(d,m))return null;
 const override=get(rows,'part-'+m+'-'+r.id),amount=cash(override?override.amount:d.amount),due=override?.due||d.due;
 const legacy=get(rows,'pay-'+m+'-debt-'+r.id);
 const pays=records(rows,'debtpay').filter(x=>x.data.debt===r.id&&x.data.month===m);
 const credited=cash((legacy?.amount||0)+pays.reduce((a,x)=>a+x.data.credit,0)),paid=cash((legacy?.amount||0)+pays.reduce((a,x)=>a+x.data.actual,0)),discount=cash(pays.reduce((a,x)=>a+x.data.credit-x.data.actual,0));
 return {id:r.id,key:'debt-'+r.id,name:d.name,group:debtGroup(d),amount,paid,credited,discount,remaining:cash(Math.max(0,amount-credited)),confirmed:credited>=amount,paidDate:[legacy?.date,...pays.map(x=>x.data.date)].filter(Boolean).sort().pop()||'',due:dueDate(m,due),category:'Dívidas',number:Number(d.firstNumber||1)+diffMonth(m,d.start),count:Number(d.firstNumber||1)+Number(d.count)-1,month:m,legacy:!!legacy,pays};
}
export function debtSchedule(rows,r){const d=r.data;if(!d.start||!d.count)return [];return Array.from({length:Number(d.count)},(_,i)=>debtInstallment(rows,r,monthAdd(d.start,i))).filter(Boolean);}
export function financialCash(rows,m){
 const by={};const add=(k,v)=>by[k]=cash((by[k]||0)+Number(v||0));
 for(const r of [...records(rows,'settle'),...records(rows,'cashpay')])if(r.data.date?.startsWith(m))add(settleCategory(r.data.key),r.data.amount);
 for(const r of records(rows,'debtpay'))if(r.data.date?.startsWith(m))add('Dívidas',r.data.actual);
 return by;
}
export function summarize(rows,m,today){
 const p=planFor(rows,m), tx=records(rows,'txn').map(r=>({...r.data,id:r.id})),monthTx=tx.filter(t=>t.date.startsWith(m)),settle=k=>[...records(rows,'settle').filter(r=>r.data.month===m&&r.data.key===k),...records(rows,'cashpay').filter(r=>r.data.month===m&&r.data.key===k)],line=(key,name,amount,day,category)=>{const pay=settle(key);return {key,name,amount:amount===''||amount==null?null:cash(amount),paid:cash(pay.reduce((a,r)=>a+r.data.amount,0)),confirmed:pay.length>0,paidDate:pay.map(r=>r.data.date).sort().pop()||'',due:dueDate(m,day),category};};
 const income=['salary','advance'].map((k,i)=>line(k,['Salário líquido após adiantamento','Adiantamento'][i],p[k],p[k+'Day'],'Receita'));
 const extras=cash(monthTx.filter(t=>t.kind==='Extra').reduce((s,t)=>s+t.amount,0));
 const cashBy=financialCash(rows,m),received=cash((cashBy.Receita||0)+extras),expected=cash(received+income.reduce((s,l)=>s+lineRemaining(l),0));
 const fixedLines=fixed.map(([k,n])=>line(k,n,p[k],p[k+'Day'],'Despesas fixas'));
 const tithe=line('tithe','Dízimo (10%)',cash(expected*.1),p.titheDay,'Dízimo');
 const cards=records(rows,'card').filter(r=>r.data.start<=m).map(r=>{const items=tx.filter(t=>t.card===r.id&&installment(t,m)>0).map(t=>({...t,part:installment(t,m)}));const calc=cash(items.reduce((s,t)=>s+t.part,0)),manual=get(rows,'inv-'+m+'-'+r.id);return {...line('card-'+r.id,r.data.name,manual?manual.total:calc,r.data.due,'Cartões'),id:r.id,items,calc,manual:!!manual,budget:r.data.budget,limit:r.data.limit,closing:r.data.closing};});
 const debts=records(rows,'debt').map(r=>debtInstallment(rows,r,m)).filter(Boolean);
 const debtPayments=records(rows,'debtpay').filter(r=>r.data.date.startsWith(m));
 const discount=cash(debtPayments.reduce((a,r)=>a+r.data.credit-r.data.actual,0));
 const expenses=monthTx.filter(t=>t.kind==='Gasto'&&t.method!=='Cartão'),reserved=cash(monthTx.filter(t=>t.kind==='Reserva').reduce((s,t)=>s+t.amount,0)),direct=cash(expenses.reduce((s,t)=>s+t.amount,0));
 const lines=[...fixedLines,tithe,...cards,...debts],cost=l=>lineRemaining(l)+(l.paidDate?.startsWith(m)?l.paid:0);
 const pending=cash(lines.reduce((s,l)=>s+lineRemaining(l),0)),paid=cash(Object.entries(cashBy).filter(([k])=>k!=='Receita').reduce((a,[k,v])=>a+v,direct)),total=cash(paid+pending),free=cash(expected-total-reserved),actual=cash(received-paid-reserved);
 const categoryCost=Object.fromEntries(['Despesas fixas','Dízimo','Cartões','Dívidas'].map(k=>[k,cash((cashBy[k]||0)+lines.filter(l=>l.category===k).reduce((a,l)=>a+lineRemaining(l),0))]));
 const unknownCards=cards.filter(c=>!c.manual&&!c.items.length);
 const unknown=income.filter(l=>l.amount===null&&!l.confirmed).concat(fixedLines.filter(l=>l.amount===null&&!l.confirmed)).concat(unknownCards.map(c=>({...c,name:'Fatura '+c.name})));
 const unneg=records(rows,'debt').filter(r=>(!r.data.stop||m<r.data.stop)&&(!r.data.start||!r.data.count));
 const overdue=lines.filter(l=>l.due&&l.due<today&&lineRemaining(l)>0);
 const cat={};for(const t of expenses)cat[t.category]=cash((cat[t.category]||0)+t.amount);for(const c of cards){if(c.manual&&c.calc>c.amount){cat['Fatura sem detalhamento']=cash((cat['Fatura sem detalhamento']||0)+c.amount);continue;}for(const t of c.items)cat[t.category]=cash((cat[t.category]||0)+t.part);if(c.manual&&c.amount>c.calc)cat['Fatura sem detalhamento']=cash((cat['Fatura sem detalhamento']||0)+c.amount-c.calc);}
 const safe=unknown.length||unneg.length||overdue.length?0:Math.max(0,Math.min(actual-pending,free)),reserveGoal=cash(p.reserve),reservePossible=Math.min(Math.max(0,reserveGoal-reserved),safe);
 const cardRoom=Math.max(0,cash(Math.min(free,actual-pending)-Math.max(0,reserveGoal-reserved))),alerts=[];
 if(unknown.length)alerts.push(['warning','Orçamento incompleto: informe '+unknown.map(x=>x.name).join(', ')+'.']);
 if(unneg.length)alerts.push(['warning','Há dívidas sem acordo ou cronograma; as parcelas ainda não entram na previsão.']);
 if(overdue.length)alerts.push(['danger',overdue.length+' compromisso(s) vencido(s); confira valores e confirmações.']);
 if(free<0)alerts.push(['danger','Déficit previsto de '+brl(-free)+'.']);
 if(actual<0)alerts.push(['warning','Saídas registradas superam recebimentos confirmados em '+brl(-actual)+'.']);
 if(expected>0&&total/expected>=.85)alerts.push(['warning','Compromissos representam '+Math.round(total/expected*100)+'% da renda registrada.']);
 for(const c of cards){if(c.budget!==''&&c.amount>Number(c.budget))alerts.push(['warning',c.name+' acima do limite pessoal em '+brl(c.amount-c.budget)+'.']);if(c.manual&&c.calc>c.amount)alerts.push(['warning',c.name+': compras detalhadas superam o total informado da fatura; confira.']);}
 const top=Object.entries(cat).sort((a,b)=>b[1]-a[1])[0];if(top&&top[1]>0&&top[0]!=='Fatura sem detalhamento')alerts.push(['info','Maior categoria de gastos detalhados: '+top[0]+' ('+brl(top[1])+'). Revise os itens antes de decidir cortes.']);
 if(p.budget!==''&&direct+categoryCost.Cartões>Number(p.budget))alerts.push(['warning','Gastos avulsos e cartões acima do teto mensal planejado.']);
 if(!alerts.length)alerts.push(['ok','Nenhum alerta pelas regras e dados cadastrados.']);
 return {m,p,income,extras,cashBy,categoryCost,debtPayments,discount,received,expected,fixedLines,tithe,titheReceived:cash(received*.1),cards,debts,expenses,reserved,direct,lines,total,paid,pending,free,actual,unknown,unneg,overdue,cat,safe,reserveGoal,reservePossible,cardRoom,alerts,monthTx,complete:!unknown.length&&!unneg.length};
}
