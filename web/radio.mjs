// A radio observation is fixed in time. The observing forecast is a separate lookup.
const $=id=>document.getElementById(id);
const anchor=(text,href)=>Object.assign(document.createElement('a'),{textContent:text,href});
const path=obs=>'./?norad='+obs.norad_cat_id+'#radio';
export function startRadio(records) {
  const pick=$('radio-object'), plot=$('radio-plot'), audio=$('radio-clip');
  const requested=new URLSearchParams(location.search).get('norad');
  const byId=new Map(records.map(r=>[String(r.norad_cat_id),r]));
  pick.replaceChildren(...records.map(r=>new Option(r.name+' · '+r.label,r.norad_cat_id)));
  if(byId.has(requested))pick.value=requested;
  function showPlot(){
    const r=byId.get(pick.value);
    if(!plot.open||!r)return;
    const img=document.createElement('img');
    img.src='./radio/'+r.id+'.png';
    img.alt='SatNOGS waterfall for '+r.name+' at '+r.station_name+' on '+r.start.slice(0,10)+'. Colour shows radio power by frequency and time.';
    const full=anchor('',img.src);full.append(img);
    $('radio-image').replaceChildren(full);
  }
  plot.addEventListener('toggle',showPlot);
  function render(){
    const r=byId.get(pick.value);
    audio.pause();
    audio.src='./radio/'+r.id+'.mp3';
    audio.setAttribute('aria-label','18 seconds of '+r.name+' at '+r.station_name);
    $('radio-name').textContent=r.name+' · NORAD '+r.norad_cat_id+' · '+r.transmitter_mode;
    $('radio-date').textContent='Recorded from '+r.start.slice(0,19).replace('T',' ')+' UTC. Clip begins '+r.offset+' seconds into the audio.';
    $('radio-credit').replaceChildren(
      anchor('SatNOGS observation '+r.id,'https://network.satnogs.org/observations/'+r.id+'/'),' · ',
      anchor(r.station_name+' (station '+r.ground_station+')','https://network.satnogs.org/stations/'+r.ground_station+'/'),
      ' · Audio and original waterfall under ',anchor('CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/'),
      '. CoolCode clipped, volume-adjusted and converted the audio to MP3. ',
      anchor('Full audio',r.payload),' · ',anchor('Source plot',r.waterfall));
    $('radio-pass').textContent='Find a local '+r.name+' pass →';
    $('radio-pass').href='https://coolcode.ca/satpasses/?norad='+r.norad_cat_id;
    $('radio-share').href=path(r);
    $('radio-image').replaceChildren();
    showPlot();
  }
  pick.onchange=render;
  render();
  $('radio').hidden=false;
  $('radio-open').hidden=false;
  if(location.hash==='#radio')$('radio').scrollIntoView();
  document.getElementById('period-tab').addEventListener('click',()=>audio.pause());
  return byId;
}
