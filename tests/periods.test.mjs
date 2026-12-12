import {test} from 'node:test';
import assert from 'node:assert/strict';
import {band, summarize, circuits, groupCsv, earthObjects, findObjects} from '../web/period-model.mjs';
const rows=[['CA','PAY',2000,90,3],['CA','PAY',2001,120,1],['CA','DEB',0,180,1],['US','DEB',1991,1436,3]];
test('weighted median and band totals count individual objects once',()=>{
  const all=summarize(rows),group=summarize(rows,{owner:'CA',kind:'PAY'});
  assert.equal(group.count,4);
  assert.equal(group.median,90);
  assert.equal(all.median,150);
  assert.deepEqual(all.bins,[3,2,0,0,3,0]);
  assert.equal(circuits(group.median,24),16);
  assert.equal(circuits(null,24),null);
});
test('period boundaries are inclusive for the day band only',()=>{
  assert.deepEqual([119.9,120,360,1080,1429.9,1430,1450,1450.1].map(band),[0,1,2,3,3,4,4,5]);
  assert.equal(summarize(rows,{duration:'0'}).count,3);
});
test('unknown dates are omitted from both one-sided and two-sided year filters',()=>{
  assert.equal(summarize(rows,{from:'1991'}).count,7);
  assert.equal(summarize(rows,{to:'2000'}).count,6);
  assert.equal(summarize(rows,{from:'2000',to:'2000'}).count,3);
  assert.equal(summarize(rows,{from:'2001',to:'1999'}).median,null);
});
test('grouped CSV names each sample and contains attribution with no personal query text',()=>{
  const a=summarize(rows,{kind:'DEB'}),b=summarize(rows,{owner:'US'});
  const csv=groupCsv(a,b,'2026-12-12T01:23:00Z');
  assert.match(csv,/A,CA,DEB,,180,1,2026-12-12T01:23:00Z,USSPACECOM/);
  assert.match(csv,/B,US,DEB,1991,1436,3/);
  assert.throws(()=>groupCsv({groups:[['=X','DEB',1991,123,1]]},b,'2026-12-12T01:23:00Z'));
});
test('named markers use only valid SATCAT periods for Earth orbit without reported decay',()=>{
  const base={NORAD_CAT_ID:'20580',OBJECT_NAME:'HST',OBJECT_ID:'1990-037B',PERIOD:'93.96',ORBIT_CENTER:'EA',ORBIT_TYPE:'ORB'};
  const fragment={...base,NORAD_CAT_ID:'102058',OBJECT_NAME:'TEST DEB',OBJECT_TYPE:'DEB'};
  const excluded=[{DECAY_DATE:'2025-01-02'},{OPS_STATUS_CODE:'D'},{ORBIT_CENTER:'EL2'},
    {ORBIT_TYPE:'DOC'},{PERIOD:''},{PERIOD:'Infinity'},{PERIOD:'abc'},{PERIOD:'0'},{PERIOD:'-1'}];
  const eligible=earthObjects([base,fragment,...excluded.map(mod=>({...base,...mod}))]);
  assert.deepEqual(eligible,[base,fragment]);
  assert.deepEqual(findObjects(eligible,'Hubble'),[base]);
  assert.deepEqual(findObjects(eligible,'20580'),[base]);
  assert.equal(findObjects(eligible,'1990-037B')[0],base);
  assert.deepEqual(findObjects(eligible,'test-deb'),[fragment]);
  assert.deepEqual(findObjects(eligible,'Webb'),[]);
  assert.equal(circuits(+base.PERIOD,8).toFixed(2),'5.11');
});
