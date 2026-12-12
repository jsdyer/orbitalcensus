import {unpack,TYPES} from './model.mjs';
import {json,getReceipt} from './captures.mjs';
import {names,kinds,bands,summarize,circuits,groupCsv,earthObjects,findObjects} from './period-model.mjs';
const $=id=>document.getElementById(id);
const number=n=>n.toLocaleString('en-CA',{maximumFractionDigits:2});
const sides=['a','b'], fields=['owner','kind','from','to','duration'];
const defaults={kind:'PAY'};
const pairs={
  day:[{...defaults,duration:'0'},{...defaults,duration:'4'}],
  canada:[{...defaults,owner:'CA'},defaults],
  eras:[{...defaults,to:'1999'},{...defaults,from:'2020'}],
  debris:[defaults,{kind:'DEB'}],
};
const key=(side,field)=>side+'-'+field;
const name=code=>names[code]||code;
const text=(tag,label,style='')=>{
  const el=document.createElement(tag);
  el.textContent=label;el.className=style;return el;
};
function add(side,field,label,choices){
  const box=document.createElement('div');
  const id=key(side,field),title=text('label',label);
  title.htmlFor=id;
  const choose=document.createElement('select');choose.id=id;
  for(const [value,name] of choices)choose.add(new Option(name,String(value)));
  box.append(title,choose);$('select-'+side).append(box);
}
function values(side){
  return Object.fromEntries(fields.map(field=>[field,$(key(side,field)).value]));
}
function set(side,query){
  for(const field of fields){
    const select=$(key(side,field));
    select.value=query[field]??'';
    if(select.selectedIndex<0)select.selectedIndex=0;
  }
}
function summary({owner,kind,from,to,duration}) {
  const years=from&&to?(from===to?from:from+'–'+to):from?'Since '+from:to?'Through '+to:'';
  return [owner?name(owner):'Worldwide',kind?kinds[kind]:'All types',years,bands[duration]].filter(Boolean).join(' · ');
}
function minuteText(p){
  return p>=120?Math.floor(p/60)+' h '+number(Number((p%60).toFixed(2)))+' min':number(p)+' min';
}
function drawBar(box,side,result,index){
  const n=result.bins[index], pct=result.count?100*n/result.count:null;
  const code=side.toUpperCase();
  const bar=text('div','','group-bar bar-'+side);
  const rail=text('span','','rail'),fill=text('span','','fill');
  fill.style.width=(pct??0)+'%';
  rail.append(fill);
  bar.append(text('strong',code),rail,text('span',pct===null?'—':number(n)+' · '+(pct>0&&pct<.01?'<0.01':number(pct))+'%'));
  box.append(bar);
}

export async function start(){
  const response=await fetch('./data/periods.json');
  if(!response.ok)throw Error('No snapshot');
  const data=await response.json(), rows=data.rows;
  if(!rows.length||rows.reduce((acc,r)=>acc+r[4],0)!==data.objects)throw Error('Invalid snapshot');
  const ownerCodes=Array.from(new Set(rows.map(r=>r[0]))).sort((a,b)=>name(a).localeCompare(name(b)));
  const years=Array.from(new Set(rows.map(r=>r[2]).filter(Boolean))).sort().map(y=>[y,y]);
  const clock=$('clock-hours'),play=$('clock-play');
  const query=new URLSearchParams(location.search);
  const controls=fields.some(f=>sides.some(s=>query.has(key(s,f))));
  let frame=0, results;
  const edition=new Date(data.checkedAt).toLocaleString('en-CA',{timeZone:'UTC',dateStyle:'medium',timeStyle:'short'});
  let named=false, catalogue, published, pending;
  let ids=['objectA','objectB'].map((k,i)=>query.has(k)?
    (/^[1-9]\d{0,8}$/.test(query.get(k))?query.get(k):''):['25544','27632'][i]);
  let matches=[], page=0;
  const groupStatus=number(data.objects)+' objects · Saved '+edition+' UTC · USSPACECOM via Space-Track.org';
  $('period-edition').textContent='The daily check selects reference times (epochs) newer than ten days before collection, with a one-day allowance for forward-dated elements. This edition spans '+data.earliestEpoch.slice(0,10)+' to '+data.latestEpoch.slice(0,10)+' UTC. '+number(data.omitted)+' source rows were excluded by checks for date range, duplicate IDs or unusable values.';
  if(query.has('hours')&&Number.isFinite(Number(query.get('hours'))))clock.value=query.get('hours');
  for(const [i,side] of sides.entries()){
    add(side,'owner','Country or organization',[['','Worldwide'],...ownerCodes.map(k=>[k,names[k]?names[k]+' ('+k+')':k])]);
    add(side,'kind','Object type',[['','All types'],...Object.entries(kinds)]);
    add(side,'from','Launch year from',[['','Any year'],...years]);
    add(side,'to','Through',[['','Any year'],...years]);
    add(side,'duration','Time per orbit',[['','All orbit times'],...bands.map((label,i)=>[i,label])]);
    set(side,controls?Object.fromEntries(fields.map(f=>[f,query.get(key(side,f))])):pairs.canada[i]);
    $('select-'+side).addEventListener('change',update);
  }
  function links(){
    const params=new URLSearchParams({view:'periods',hours:clock.value});
    if(named){
      params.set('objectA',ids[0]);
      params.set('objectB',ids[1]);
    }else{
      for(const s of sides)for(const f of fields)params.set(key(s,f),$(key(s,f)).value);
    }
    const href='?'+params;
    $('period-share').href=href;
    $('period-tab').href=href;
  }
  function paint(hours){
    const minutes=Math.round(hours*60),h=Math.floor(minutes/60),m=minutes%60;
    $('elapsed').textContent=h+' h'+(m?' '+m+' min':'');
    clock.setAttribute('aria-valuetext',$('elapsed').textContent+' elapsed');
    for(const [i,s] of sides.entries()){
      const n=circuits(results[i].minutes,hours);
      const pointer=$('pointer-'+s);
      const hundredths=Math.round(n*100),whole=Math.floor(hundredths/100),partial=hundredths%100;
      $('progress-'+s).textContent=n!==null && partial?
        (whole?whole+' full '+(whole===1?'lap':'laps')+' and ':'')+partial+'% of the '+(whole?'next':'first')+' lap':'';
      pointer.style.display=n===null?'none':'';
      if(n!==null){
        const angle=(n%1)*Math.PI*2;
        const r=i?86:121;
        pointer.setAttribute('transform','translate('+(Math.sin(angle)*r)+' '+(r-Math.cos(angle)*r)+')');
      }
      $('laps-'+s).textContent=n===null?(named?'Unavailable':'No matching objects'):number(n)+(number(n)==='1'?' orbit':' orbits');
    }
  }
  function pause(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    play.textContent='Play one day';
    if(results)paint(+clock.value);
    links();
  }
  function update(){
    if(frame)pause();
    const filters=sides.map(values);
    results=filters.map(f=>{
      const group=summarize(rows,f);
      return {...group,minutes:group.median};
    });
    for(const [i,side] of sides.entries()){
      const r=results[i],f=filters[i];
      $('summary-'+side).textContent=summary(f);
      $('about-'+side).textContent=r.count?number(r.count)+(r.count===1?' object':' objects')+' · Median '+minuteText(r.median)+' per orbit'
        :f.from&&f.to&&f.from>f.to?'Start year must come first.':'Try all orbit times or a wider range of years.';
    }
    const [a,b]=results;
    $('group-hint').textContent=filters.every((f,i)=>f.kind==='PAY'&&f.owner===(i?'':'CA')&&!f.from&&!f.to&&!f.duration)?
      'A represents Canadian payloads. B represents payloads worldwide, including Canada. Each marker uses the middle orbit time (median) of its group. Payloads include satellites and space stations.':
      'A and B represent groups. Each marker uses its group’s middle orbit time (median). '+
        (filters.some(f=>f.kind==='PAY')?'Payloads include satellites and space stations. ':'')+
        (filters.some(f=>f.kind==='DEB')?'Debris includes fragments left in orbit.':'');
    const delta=Math.abs(a.median-b.median);
    $('period-difference').textContent=!a.count||!b.count?'Both groups need records for a comparison.':
      delta<.001?'The median periods match. The mix of objects can still differ.':
      'The median orbit in group '+(a.median<b.median?'A':'B')+' takes '+minuteText(delta)+' less than in group '+(a.median<b.median?'B':'A')+'.';
    const base=filters.map((f,i)=>f.duration?summarize(rows,{...f,duration:''}):results[i]);
    $('period-base').textContent='Bars show shares within each group before the time filter. A covers '+number(base[0].count)+' objects and B covers '+number(base[1].count)+'.';
    $('period-bins').replaceChildren();
    for(const [i,label] of bands.entries()){
      const row=text('div','','bin');
      const button=text('button',label,'secondary');
      button.type='button';
      button.setAttribute('aria-pressed',String(filters.every(f=>f.duration===String(i))));
      button.setAttribute('aria-label','Compare both groups within '+label);
      button.onclick=()=>{
        for(const s of sides)$(key(s,'duration')).value=String(i);
        update();clock.focus({preventScroll:true});$('period-clock').scrollIntoView({block:'center'});
      };
      row.append(button);
      const bars=text('div','','bar-stack');
      for(const [j,s] of sides.entries())drawBar(bars,s,base[j],i);
      row.append(bars);
      $('period-bins').append(row);
    }
    $('period-export').disabled=!(a.count+b.count);
    play.disabled=!(a.count+b.count);
    paint(+clock.value);links();
  }
  const familiarNames={'25544':'International Space Station','20580':'Hubble Space Telescope'};
  const title=r=>familiarNames[r.NORAD_CAT_ID]||r.OBJECT_NAME;
  function identity(r){
    return [familiarNames[r.NORAD_CAT_ID]&&r.OBJECT_NAME,'NORAD '+r.NORAD_CAT_ID,
      TYPES[r.OBJECT_TYPE],r.OWNER&&name(r.OWNER)!==title(r)&&name(r.OWNER),minuteText(+r.PERIOD)+' per orbit'].filter(Boolean).join(' · ');
  }
  function showPicks(){
    if(frame)pause();
    results=ids.map((id,i)=>{
      const row=catalogue.find(r=>r.NORAD_CAT_ID===id);
      $('summary-'+sides[i]).textContent=row?title(row):id?'NORAD '+id:'Missing selection';
      $('about-'+sides[i]).textContent=row?identity(row):'No eligible period in this edition. Choose a replacement below.';
      return {minutes:row?+row.PERIOD:null};
    });
    const [a,b]=results.map(r=>r.minutes);
    $('named-hint').textContent=(!a||!b)?'Each marker needs an object with a saved period in Earth orbit.':
      'A · '+$('summary-a').textContent+' B · '+$('summary-b').textContent+' — The markers use each object’s saved orbit time and start together for comparison.';
    $('period-difference').textContent=(!a||!b)?'Choose two objects with saved Earth orbit times.':
      ids[0]===ids[1]?'Both markers represent the same object. Choose a different object below to compare.':
      a===b?'The two saved orbit times match.':
      Math.max(a,b)/Math.min(a,b)<1.01?'One orbit takes '+number(Math.abs(a-b)*60)+' seconds longer for '+(a>b?'A':'B')+'.':
      'While '+(a>b?'A':'B')+' makes one orbit, '+(a<b?'A':'B')+' makes about '+number(Math.max(a,b)/Math.min(a,b))+' orbits.';
    play.disabled=!(a||b);
    paint(+clock.value);links();
  }
  const perPage=5;
  function renderMatches(){
    const start=page*perPage, end=Math.min(matches.length,start+perPage);
    $('match-count').textContent=matches.length?number(start+1)+'–'+number(end)+' of '+number(matches.length)+' objects · Choose which marker to change.':
      'No match with a saved Earth orbit time. Try another name or catalogue number.';
    $('object-matches').replaceChildren();
    $('objects-prev').hidden=$('objects-next').hidden=matches.length<=perPage;
    $('objects-prev').disabled=!page;
    $('objects-next').disabled=end===matches.length;
    for(const row of matches.slice(start,end)){
      const item=text('div','','match-row'),info=text('div','');
      info.append(text('strong',title(row)),text('small',identity(row)));
      item.append(info);
      for(const [i,letter] of ['A','B'].entries()){
        const button=text('button','Use as '+letter,'secondary');
        button.type='button';
        button.setAttribute('aria-label','Use as '+letter+' · '+title(row)+' · NORAD '+row.NORAD_CAT_ID);
        button.onclick=()=>{
          ids[i]=row.NORAD_CAT_ID;
          showPicks();
          clock.focus({preventScroll:true});$('period-clock').scrollIntoView({block:'center'});
        };
        item.append(button);
      }
      $('object-matches').append(item);
    }
  }
  function searchObjects(){
    matches=findObjects(catalogue,$('object-search').value);page=0;renderMatches();
  }
  $('object-search').oninput=searchObjects;
  $('objects-prev').onclick=()=>{page--;renderMatches();};
  $('objects-next').onclick=()=>{page++;renderMatches();};
  for(const b of document.querySelectorAll('[data-objects]'))b.onclick=()=>{
    ids=b.dataset.objects.split(',');showPicks();
  };
  async function loadObjects(){
    const index=await json('./data/index.json'),entry=index.captures[0];
    const capture=await getReceipt({...entry,key:entry.file});
    catalogue=earthObjects(unpack(capture));
    published=new Date(capture.sourceUpdatedAt).toLocaleString('en-CA',{timeZone:'UTC',dateStyle:'medium',timeStyle:'short'});
    searchObjects();
  }
  async function chooseMode(isNamed){
    if(frame)pause();
    named=isNamed;
    $('groups-mode').setAttribute('aria-pressed',String(!named));
    $('named-mode').setAttribute('aria-pressed',String(named));
    for(const id of ['group-examples','group-hint','group-settings','group-distribution','group-method','group-json','period-export'])$(id).hidden=named;
    for(const id of ['named-hint','named-method','object-picker'])$(id).hidden=!named;
    $('named-examples').hidden=true;
    $('period-display').hidden=named;
    if(!$('period-explorer').hidden)$('edition-credit').textContent='Orbital Census · '+(named?'CelesTrak source data':'USSPACECOM via Space-Track.org');
    if(!named){
      $('period-status').textContent=groupStatus;
      update();return;
    }
    $('named-hint').textContent='Choose two objects to compare their saved orbit times.';
    $('period-status').textContent='Opening the latest saved CelesTrak catalogue…';
    try{
      pending??=loadObjects();
      await pending;
      if(!named)return;
      $('period-status').textContent=number(catalogue.length)+' objects with Earth orbit times · CelesTrak SATCAT edition '+published+' UTC';
      $('named-examples').hidden=$('period-display').hidden=false;
      showPicks();
    }catch{
      pending=null;
      if(named)$('period-status').textContent='Catalogue unavailable. Select Compare named objects to retry, or use Compare groups.';
    }
  }
  $('groups-mode').onclick=()=>chooseMode(false);
  $('named-mode').onclick=()=>chooseMode(true);
  function randomGroup(){
    const row=rows[Math.floor(Math.random()*rows.length)];
    return {owner:row[0],kind:row[1]};
  }
  for(const b of document.querySelectorAll('[data-pair]'))b.onclick=()=>{
    const pair=pairs[b.dataset.pair]||[randomGroup(),randomGroup()];
    if(pair[0].owner && pair[0].owner===pair[1].owner && pair[0].kind===pair[1].kind)
      pair[1]={kind:pair[0].kind};
    sides.forEach((s,i)=>set(s,pair[i]));update();
  };
  $('all-periods').onclick=()=>{
    for(const s of sides)$(key(s,'duration')).value='';
    update();
  };
  $('period-export').onclick=()=>{
    const url=URL.createObjectURL(new Blob([groupCsv(...results,data.checkedAt)],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;link.download='orbit-times-'+data.checkedAt.slice(0,10)+'.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  clock.oninput=pause;
  $('clock-reset').onclick=()=>{clock.value='8';pause();};
  play.onclick=()=>{
    if(frame){pause();return;}
    if(document.hidden)return;
    const start=performance.now();
    play.textContent='Pause';
    function tick(now){
      const hours=Math.max(0,Math.min(24,(now-start)/1000));
      clock.value=hours;
      paint(hours);
      if(hours<24)frame=requestAnimationFrame(tick);else pause();
    }
    frame=requestAnimationFrame(tick);
  };
  $('period-share').addEventListener('click',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  chooseMode(query.has('objectA')||query.has('objectB'));
  $('period-ready').hidden=false;
  return {pause};
}
