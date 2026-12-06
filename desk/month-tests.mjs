import test from 'node:test';
import assert from 'node:assert/strict';
import {monthRows,monthHTML,previousMonth,buildDay,saveMonthDays,tallyStep,tallyValues} from './month.mjs';
import {emptyLedger,sumDays,validateLedger,totals,markPaid,DEFAULT_RATES} from './core.mjs';
import {commissionPayload} from './sheet-sync.mjs';

const nov=data=>monthRows(data,'2026-11','2026-12-06');
const make=row=>buildDay(row,DEFAULT_RATES);
test('November 2026 has the expected 22 shifts and eight days off',()=>{
  const data=emptyLedger(),rows=nov(data);
  assert.equal(previousMonth('2026-12-06'),'2026-11');
  assert.equal(previousMonth('2027-01-01'),'2026-12');
  assert.equal(rows.length,30);
  assert.deepEqual(rows.filter(r=>r.off).map(r=>+r.date.slice(-2)),[3,5,10,12,17,19,24,26]);
  assert.deepEqual(rows.filter(r=>r.shop==='ifix').map(r=>+r.date.slice(-2)),[2,9,16,23,30]);
  const days=rows.filter(r=>!r.off).map(make);
  assert.equal(days.length,22);assert.equal(sumDays(days).minutes,176*60);
  assert.equal(sumDays(days).wages,176000);
  assert.equal(totals(days[0]).minutes,360);assert.equal(totals(days[1]).minutes,600);assert.equal(totals(days[2]).minutes,240);
  assert.equal(data.days.length,0);assert.throws(()=>make(rows[2]));
  saveMonthDays(data,days);validateLedger(data);
  const payload=commissionPayload(data,{shop:'Dayton Wireless',url:'https://script.google.com/macros/s/test/exec',key:'x'.repeat(36)});
  assert.deepEqual(payload.days.filter(d=>d.shop==='iFixandRepair').map(d=>d.date.slice(-2)),['02','09','16','23','30']);
  assert.equal(payload.days.length,22);assert.equal(payload.payments.length,0);
});
test('editing saved tallies keeps hours, notes, rates and ids intact and avoids duplicates',()=>{
  const data=emptyLedger(),day=make(nov(data)[1]);day.rates.hour=1200;day.note='Original';day.labTrips.pickup=2;
  data.days.push(day);const row=nov(data)[1];
  const merged=tallyValues({sales:'1000',repair:1,case:2,device:1,pickup:2,dropoff:1});assert.equal(merged.sales,100000);
  const edited=make({...row,...merged});assert.equal(totals(edited).bonus,500);assert.equal(totals(edited).items,550);
  saveMonthDays(data,[edited]);validateLedger(data);assert.equal(data.days.length,1);
  assert.equal(edited.id,day.id);assert.equal(edited.rates.hour,1200);assert.equal(edited.note,'Original');
  assert.deepEqual(edited.shifts,day.shifts);assert.deepEqual(edited.labTrips,{pickup:2,dropoff:1});assert.equal(totals(edited).labPay,1800);
  const exception=make({...nov(data)[1],shop:'dayton',start:'11:30',end:'17:00',breakMinutes:30});
  assert.equal(totals(exception).minutes,300);assert.equal(exception.bonusPolicy,'dayton');
  assert.throws(()=>make({...row,start:'21:00'}));assert.throws(()=>make({...row,breakMinutes:620}));
  assert.throws(()=>tallyValues({case:1.5}));assert.throws(()=>tallyValues({sales:'-1'}));assert.throws(()=>tallyValues({sales:'1.123'}));
});
test('paid, active and future shifts stay protected, and off days can be overridden',()=>{
  const data=emptyLedger();data.scheduleOff=['2026-11-02'];assert.equal(nov(data)[1].off,true);
  const day=make({...nov(data)[2],off:false});data.days.push(day);markPaid(data,[day.id],'Paid shift','2026-12-01T15:00:00.000Z','hours');
  assert.ok(nov(data)[2].locked);assert.throws(()=>make(nov(data)[2]));assert.throws(()=>saveMonthDays(data,[day]));
  const live=make(nov(data)[3]);live.shifts[0].end=null;data.days.push(live);assert.ok(nov(data)[3].locked);
  assert.ok(monthRows(data,'2026-12','2026-12-06')[5].locked);
  assert.equal(monthRows(data,'2028-02','2028-03-01').length,29);
  assert.match(monthHTML(data,'2026-11'),/November 2026/);
});

test('manual tally buttons add and subtract one unit per category without negative counts',()=>{
  assert.equal(tallyStep(0,-1),0);assert.equal(tallyStep('7',1),8);assert.equal(tallyStep(8,-1),7);
  assert.equal(tallyStep(100000,1),100000);
  const html=monthHTML(emptyLedger(),'2026-11');
  assert.doesNotMatch(html,/Add receipt|\+ Receipt/);
  for(const name of ['Phone fixes','Device sales','Laptop / console','Cases','Other items','Lab drop-offs','Lab pickups']){
    for(const direction of ['Add','Subtract'])assert.ok(html.includes(direction+' one '+name+' Mon, Nov 2'));
  }
});
