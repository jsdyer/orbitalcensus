// Bins describe rounded orbital periods. Speed in space and position are not inferred.
import {OWNERS,clean,familiarId,hasDecay} from './model.mjs';

export const names={...OWNERS, '?':'Unknown',TBD:'To be determined',
 AB:'Arabsat',ABS:'Asia Broadcast Satellite',AC:'AsiaSat',AGO:'Angola',ALG:'Algeria',ARGN:'Argentina',
 ASRA:'Austria',AUS:'Australia',AZER:'Azerbaijan',BEL:'Belgium',BELA:'Belarus',BGD:'Bangladesh',
 BGR:'Bulgaria',BHR:'Bahrain',BOL:'Bolivia',BRAZ:'Brazil',BWA:'Botswana',CHBZ:'China / Brazil',
 CHLE:'Chile',COL:'Colombia',CZCH:'Czechia / former Czechoslovakia',CZE:'Czechia',DEN:'Denmark',
 DJI:'Djibouti',ECU:'Ecuador',EGYP:'Egypt',EST:'Estonia',EUME:'EUMETSAT',EUTE:'Eutelsat',
 FGER:'France / Germany',FIN:'Finland',FRIT:'France / Italy',GLOB:'Globalstar',GREC:'Greece',
 HRV:'Croatia',HUN:'Hungary',IM:'Inmarsat',INDO:'Indonesia',IRAN:'Iran',IRAQ:'Iraq',ISRA:'Israel',
 IT:'Italy',ITSO:'Intelsat',JOR:'Jordan',KAZ:'Kazakhstan',KWT:'Kuwait',LAOS:'Laos',LTU:'Lithuania',
 LUXE:'Luxembourg',MA:'Morocco',MALA:'Malaysia',MEX:'Mexico',NETH:'Netherlands',NICO:'New ICO',
 NIG:'Nigeria',NKOR:'North Korea',NOR:'Norway',NZ:'New Zealand',O3B:'O3b',ORB:'ORBCOMM',
 PAKI:'Pakistan',PER:'Peru',POL:'Poland',POR:'Portugal',QAT:'Qatar',RASC:'RascomStar',
 ROM:'Romania',RP:'Philippines',RWA:'Rwanda',SAFR:'South Africa',SAUD:'Saudi Arabia',
 SEAL:'Sea Launch',SING:'Singapore',SKOR:'South Korea',SLB:'Solomon Islands',SPN:'Spain',
 STCT:'Singapore / Taiwan',SVK:'Slovakia',SVN:'Slovenia',SWED:'Sweden',SWTZ:'Switzerland',
 THAI:'Thailand',TMMC:'Turkmenistan / Monaco',TURK:'Türkiye',TWN:'Taiwan',UAE:'United Arab Emirates',
 UKR:'Ukraine',URY:'Uruguay',USBZ:'United States / Brazil',VENZ:'Venezuela',VTNM:'Vietnam'
};
export const kinds={PAY:'Payloads',DEB:'Debris','R/B':'Rocket bodies',UNK:'Unclassified type'};
export const bands=['Under 2 h','2 to under 6 h','6 to under 18 h','18 h to under 23 h 50','23 h 50 to 24 h 10','Over 24 h 10'];
export function band(p) {
  return p<120?0:p<360?1:p<1080?2:p<1430?3:p<=1450?4:5;
}
export function summarize(rows, {owner='',kind='',from='',to='',duration=''}={}) {
  const groups=rows.filter(([code,k,year,p])=>
    (!owner || code===owner) && (!kind || k===kind) &&
    ((!from&&!to) || (year>0 && (!from||year>=+from) && (!to||year<=+to))) &&
    (duration==='' || band(p)===+duration)
  ).sort((a,b)=>a[3]-b[3]);
  const bins=bands.map(()=>0);
  let count=0;
  for(const [,,,period,n] of groups){bins[band(period)]+=n;count+=n;}
  // Every row is a group. Weight by its object count, including even-sized samples.
  const valueAt=rank=>{
    let running=0;
    for(const [,,,p,n] of groups){running+=n;if(running>rank)return p;}
    return null;
  };
  const median=count?(valueAt(Math.floor((count-1)/2))+valueAt(Math.floor(count/2)))/2:null;
  return {groups,count,median,bins};
}
export function circuits(median,hours){
  return median>0 ? 60*hours/median : null;
}
export function groupCsv(a,b,edition){
  const output=['group,owner,type,launchYear,periodMinutes,objects,checkedAt,source'];
  for(const [name,summary] of [['A',a],['B',b]]){
    for(const [o,k,year,p,n] of summary.groups){
      if(!/^[A-Z0-9?][A-Z0-9 /&-]{0,5}$/.test(o)||!Object.hasOwn(kinds,k))throw Error('Unknown classification');
      output.push([name,o,k,year||'',p,n,edition,'USSPACECOM via Space-Track.org GP - CoolCode analysis'].join(','));
    }
  }
  return output.join('\r\n')+'\r\n';
}

// Named comparisons use SATCAT periods directly. No individual GP records are used.
export function earthObjects(rows){
  return rows.filter(r=>r.ORBIT_CENTER==='EA' && r.ORBIT_TYPE==='ORB' &&
    !hasDecay(r) && Number.isFinite(+r.PERIOD) && +r.PERIOD>0);
}
export function findObjects(rows,value){
  const q=clean(value);
  if(!q)return rows;
  const alias=familiarId(q);
  const exact=[],others=[];
  for(const row of rows){
    if(row.NORAD_CAT_ID===alias||row.NORAD_CAT_ID===q||clean(row.OBJECT_ID)===q||clean(row.OBJECT_NAME)===q){
      exact.push(row);
    }else if(clean(row.OBJECT_NAME).includes(q)||clean(row.OBJECT_ID).includes(q)||row.NORAD_CAT_ID.includes(q)){
      others.push(row);
    }
  }
  return [...exact,...others];
}
