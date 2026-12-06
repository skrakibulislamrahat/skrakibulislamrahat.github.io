import {TYPES,dayBonusPolicy,hasPayment,running,newDay,totals,localDate,uid,money,duration} from './core.mjs?v=16';

export function usualShift(date) {
  const dow=new Date(date+'T12:00:00').getDay();
  return {off:dow===2||dow===4,shop:dow===1?'ifix':'dayton',
    start:dow===0?'11:00':'10:00',end:dow===0?'17:00':dow===3?'14:00':'20:00'};
}

export function previousMonth(today=localDate()) {
  const d=new Date(today+'T12:00:00');
  return localDate(new Date(d.getFullYear(),d.getMonth()-1,1)).slice(0,7);
}

const timeOf=iso=>new Date(iso).toTimeString().slice(0,5);
const title=date=>new Date(date+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',day:'numeric',month:'short'});
const keys=TYPES.map(([key])=>key);
const labels=['Phone fixes','Cases','Other items','Device sales','Laptop / console','Lab drop-offs','Lab pickups'];


export function monthRows(ledger,month,today=localDate()){
  if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(month))throw Error('Choose a valid month.');
  const [year,m]=month.split('-').map(Number),last=new Date(year,m,0).getDate();
  const byDate=new Map(ledger.days.map(d=>[d.date,d]));
  return Array.from({length:last},(_,i)=>{
    const date=month+'-'+String(i+1).padStart(2,'0'),saved=byDate.get(date),usual=usualShift(date);
    const shift=saved?.shifts[0];
    const locked=saved?(hasPayment(saved)?'Payment recorded':running(saved)?'Clock running':
      saved.shifts.length>1?'Multiple shifts':shift&&(localDate(new Date(shift.start))!==date||localDate(new Date(shift.end))!==date)?'Overnight shift':'')
      :date>=today?'Use Workbench':'';
    return {date,saved,locked,off:!saved&&(usual.off||!!ledger.scheduleOff?.includes(date)),shop:saved?dayBonusPolicy(saved):usual.shop,
      start:shift?timeOf(shift.start):saved?'':usual.start,end:shift?.end?timeOf(shift.end):saved?'':usual.end,
      breakMinutes:shift?.breakMinutes??0,sales:saved?.sales??0,labTrips:{dropoff:saved?.labTrips?.dropoff??0,pickup:saved?.labTrips?.pickup??0},
      counts:Object.fromEntries(keys.map(k=>[k,saved?.counts[k]??0]))};
  });
}

function whole(value,max,label){
  const n=Number(value);
  if(!Number.isSafeInteger(n)||n<0||n>max)throw Error('Check '+label+'.');
  return n;
}
export function tallyValues(values){
  const amount=String(values.sales??'').trim();
  if(amount&&!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(amount))throw Error('Use dollars and cents for sales.');
  return {labTrips:{dropoff:whole(values.dropoff??0,100000,'lab drop-offs'),pickup:whole(values.pickup??0,100000,'lab pickups')},sales:whole(Math.round(Number(amount)*100),100000000,'sales'),
    counts:Object.fromEntries(keys.map(k=>[k,whole(values[k]??0,100000,'item counts')]))};
}


export function buildDay(row,rates){
  if(row.locked||row.off||row.saved&&(hasPayment(row.saved)||running(row.saved)||row.saved.shifts.length>1))throw Error('This date is unavailable.');
  if(!['dayton','ifix'].includes(row.shop)&&!(row.saved&&row.shop==='legacy'))throw Error('Choose a shop.');
  const d=row.saved?structuredClone(row.saved):newDay(row.date,rates,row.shop);
  if(!row.saved||dayBonusPolicy(d)!==row.shop){d.bonusPolicy=row.shop;d.bonusPolicyAutomatic=false;}
  d.sales=row.sales;d.counts={...row.counts};d.labTrips={...row.labTrips};
  const old=d.shifts[0];
  if(!old&&!row.start&&!row.end&&row.saved&&!Number(row.breakMinutes))return d;
  if(!row.start||!row.end)throw Error('Enter a start and end time.');
  const start=new Date(row.date+'T'+row.start),end=new Date(row.date+'T'+row.end);
  const mins=whole(row.breakMinutes,1440,'unpaid break minutes');
  if(!(end>start)||mins>=(end-start)/60000)throw Error('Check the shift times and break.');
  if(!old||timeOf(old.start)!==row.start||timeOf(old.end)!==row.end||old.breakMinutes!==mins){
    d.shifts=[{id:old?.id??uid(),start:old&&timeOf(old.start)===row.start?old.start:start.toISOString(),
      end:old&&timeOf(old.end)===row.end?old.end:end.toISOString(),breakMinutes:mins}];
  }
  return d;
}

export function saveMonthDays(next,days){
  for(const day of days){
    const index=next.days.findIndex(d=>d.date===day.date);
    if(index<0){next.days.push(day);continue;}
    const old=next.days[index];
    if(old.id!==day.id||hasPayment(old)||running(old)||old.shifts.length>1)throw Error('This workday has changed. Refresh and review it.');
    next.days[index]=day;
  }
}

export function tallyStep(value,delta){
  return Math.min(100000,Math.max(0,whole(value,100000,'item counts')+delta));
}
function tallyFields(r){
  const name=title(r.date);
  return [...keys,'dropoff','pickup'].map((k,i)=>{
    const value=r.counts[k]??r.labTrips[k],label=labels[i],desc=label+' '+name;
    return '<div class="me-counter'+(i>=5?' me-lab':'')+'"><label for="tally-'+r.date+'-'+k+'">'+label+'</label>'+
      '<div class="me-stepper"><button type="button" data-me="minus" aria-label="Subtract one '+desc+'">−</button>'+
      '<input id="tally-'+r.date+'-'+k+'" type="number" inputmode="numeric" min="0" max="100000" step="1" aria-label="'+desc+'" data-field="'+k+'" value="'+value+'">'+
      '<button type="button" data-me="plus" aria-label="Add one '+desc+'">+</button></div></div>';
  }).join('');
}
function rowHTML(r){
  const name=title(r.date),day=name.split(', ');
  const left='<div class="me-date"><strong>'+day[1]+'</strong><small>'+day[0]+'</small></div>';
  if(r.locked)return '<div class="me-rest">'+left+'<span>'+r.locked+'</span></div>';
  const shop='<label><span>Shop</span><select aria-label="Shop '+name+'" data-field="shop">'+
    [['dayton','Dayton Wireless'],['ifix','iFixandRepair'],...(r.shop==='legacy'?[['legacy','Original rule']]:[])].map(([k,label])=>'<option value="'+k+'"'+(r.shop===k?' selected':'')+'>'+label+'</option>').join('')+'</select></label>';
  const clock=['start','end','breakMinutes'].map((key,i)=>{
    const label=['Start','End','Break (min)'][i];
    return '<label><span>'+label+'</span><input type="'+(i===2?'number" inputmode="numeric" min="0" max="1440" placeholder="0':'time')+'" data-field="'+key+'" aria-label="'+label+' '+name+'" value="'+(r[key]||'')+'"></label>';
  }).join('');
  return '<section class="me-row" data-date="'+r.date+'" aria-label="'+name+'">'+
    '<div class="me-rest"'+(r.off?'':' hidden')+'>'+left+'<span>Off</span><button type="button" data-me="on" aria-label="Add shift '+name+'">+ Add shift</button></div>'+
    '<div class="me-line"'+(r.off?' hidden':'')+'><div class="me-info">'+left+shop+clock+
    '<label><span>Daily sales ($)</span><input type="number" inputmode="decimal" aria-label="Daily sales '+name+'" step="0.01" min="0" max="1000000" placeholder="0.00" data-field="sales" value="'+(r.sales?(r.sales/100).toFixed(2):'')+'"></label>'+
    '<div class="me-comm"><small>Commission</small><strong data-pay></strong><small data-bonus></small></div>'+
    '<div class="me-actions"><small data-state>'+(r.saved?'Saved':'Suggested')+'</small>'+
    (r.saved?'':'<button type="button" data-me="off" aria-label="Mark '+name+' off">Off</button>')+'</div></div>'+
    '<div class="me-tallies">'+tallyFields(r)+'</div></div></section>';
}
export function monthHTML(ledger,month){
  const rows=monthRows(ledger,month);
  const name=new Date(month+'-01T12:00:00').toLocaleDateString('en-US',{month:'long',year:'numeric'});
  return '<div class="page-head me-head"><div><p class="eyebrow">MONTHLY ENTRY</p><h1>'+name+'</h1>'+
    '<p class="muted">Tap + or − as you go. You can also type a count. Enter the day’s sales total once for the bonus.</p></div>'+
    '<label>Work month<input type="month" id="me-month" min="2000-01" max="'+localDate().slice(0,7)+'" value="'+month+'"></label></div>'+
    '<form id="month-form" autocomplete="off" novalidate><div class="me-summary"><div><strong id="me-hours"></strong><span id="me-income"></span></div>'+
    '<label><input type="checkbox" id="me-hide"> Hide days off</label></div>'+
    '<div class="me-table">'+rows.map(rowHTML).join('')+'</div>'+
    '<div class="me-dock"><div><strong id="me-status"></strong><small>Suggested shifts stay out of your pay and sheet until saved.</small></div>'+
    '<div><button type="button" data-me="edited">Save edits</button><button type="submit" class="primary" id="me-save">Save month</button></div></div></form>';
}

export function mountMonth(form,ledger,month,{changeMonth,markDirty,save,alert}){
  const rows=new Map(monthRows(ledger,month).map(row=>[row.date,row]));
  const edits=new Set(),all=[...form.querySelectorAll('.me-row')];
  const get=el=>rows.get(el.dataset.date);
  const input=(el,key)=>el.querySelector('[data-field="'+key+'"]');
  const changed=el=>{edits.add(el.dataset.date);markDirty();};
  const fields=el=>{
    const values={};
    for(const field of el.querySelectorAll('[data-field]')){
      if(!field.validity.valid)throw Error('Check the highlighted amount or count.');
      values[field.dataset.field]=field.value;
    }
    return values;
  };
  const read=el=>{
    const values=fields(el);
    return buildDay({...get(el),...values,...tallyValues(values)},ledger.settings.rates);
  };
  function update(){
    let days=0,minutes=0,commission=0,pending=0,invalid=0,trips=0;
    for(const r of rows.values())if(r.locked&&r.saved){
      const t=totals(r.saved);days++;minutes+=t.minutes;trips+=t.labDropoffs+t.labPickups;commission+=t.items+t.bonus;
    }
    for(const el of all){
      const r=get(el);
      el.classList.toggle('me-is-off',r.off);
      if(r.off)continue;
      const edited=edits.has(r.date),pay=el.querySelector('[data-pay]');
      if(!r.saved||edited)pending++;
      el.classList.toggle('me-edited',edited);
      el.querySelector('[data-state]').textContent=edited?'Edited':r.saved?'Saved':'Suggested';
      try{
        const t=totals(read(el));days++;minutes+=t.minutes;trips+=t.labDropoffs+t.labPickups;commission+=t.items+t.bonus;
        pay.textContent=money(t.items+t.bonus);
        el.querySelector('[data-bonus]').textContent=t.bonus?money(t.bonus)+' bonus incl.':'';
      }catch{invalid++;pay.textContent='Check row';el.querySelector('[data-bonus]').textContent='';}
    }
    form.querySelector('#me-hours').textContent=days+' workdays · '+duration(minutes);
    form.querySelector('#me-income').textContent=money(commission)+' commission incl. bonuses · '+trips+(trips===1?' lab trip (':' lab trips (')+duration(trips*30)+' extra)';
    const n=edits.size;
    form.querySelector('#me-status').textContent=invalid?'Check '+invalid+' date(s)':n?n+' edited '+(n===1?'date':'dates'):'Review the schedule before saving';
    const single=form.querySelector('[data-me="edited"]'),bulk=form.querySelector('#me-save');
    single.disabled=!n;single.textContent=n?'Save edits ('+n+')':'Save edits';
    bulk.disabled=!pending&&!n;bulk.textContent=pending?'Save all '+pending+' '+(pending===1?'day':'days'):'Save schedule';
  }
  async function submit(onlyEdits){
    const days=[],offChanges=[];
    for(const el of all){
      const r=get(el),edited=edits.has(r.date);
      if(!edited&&(onlyEdits||r.saved))continue;
      if(!r.saved&&edited)offChanges.push([r.date,r.off]);
      if(r.off)continue;
      try{days.push(read(el));}
      catch(e){el.scrollIntoView({block:'center'});alert(title(r.date)+' · '+e.message);return;}
    }
    if(!days.length&&!offChanges.length)return;
    const y=window.scrollY,hideOff=form.querySelector('#me-hide').checked;
    const ok=await save(next=>{
      saveMonthDays(next,days);
      const off=new Set(next.scheduleOff||[]);
      for(const [date,skip] of offChanges)if(skip)off.add(date);else off.delete(date);
      if(off.size)next.scheduleOff=[...off];else delete next.scheduleOff;
    },{message:days.length?days.length+' workday'+(days.length===1?'':'s')+' saved.':'Days off saved.'});
    if(ok){if(hideOff)document.querySelector('#me-hide')?.click();window.scrollTo(0,y);}
  }
  document.querySelector('#me-month').onchange=e=>{
    const value=e.target.value;
    if(!e.target.validity.valid||!value||!changeMonth(value))e.target.value=month;
  };
  form.addEventListener('submit',e=>{e.preventDefault();submit(false);});
  form.addEventListener('input',e=>{
    const el=e.target.closest('.me-row');
    if(!el)return;
    if(e.target.dataset.field){changed(el);update();}
  });
  form.addEventListener('change',e=>{
    if(e.target.id==='me-hide')form.classList.toggle('me-hide',e.target.checked);
  });
  form.addEventListener('click',e=>{
    const action=e.target.closest('[data-me]')?.dataset.me;
    if(!action)return;
    if(action==='edited'){submit(true);return;}
    const el=e.target.closest('.me-row'),r=get(el);
    try{
      if(action==='off'||action==='on'){
        if(action==='off'&&edits.has(r.date)&&!confirm('Skip '+title(r.date)+' and leave its unsaved entries out of the ledger?'))return;
        r.off=action==='off';el.querySelector('.me-line').hidden=r.off;el.querySelector('.me-rest').hidden=!r.off;
        changed(el);update();return;
      }
      if(action==='plus'||action==='minus'){
        const field=e.target.closest('.me-stepper').querySelector('input');
        const next=tallyStep(field.value,action==='plus'?1:-1);
        if(next===Number(field.value)&&field.value!=='')return;
        field.value=next;changed(el);update();
      }
    }catch(err){alert(err.message);}
  });
  form.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||e.target.tagName!=='INPUT')return;
    e.preventDefault();
    const el=e.target.closest('.me-row');if(!el)return;
    const next=all.slice(all.indexOf(el)+1).find(row=>!get(row).off);
    if(next){const field=input(next,e.target.dataset.field);field.focus();if(field.type==='number')field.select();}
  });
  form.addEventListener('focusin',e=>{if(e.target.type==='number')e.target.select();});
  update();
}
