import {hasDecay, launchGroup, clean, familiarId} from './model.mjs';

function byName(rows, input) {
  const term=clean(input);
  if (familiarId(term)) return launchGroup(rows.find(r=>String(r.NORAD_CAT_ID)===familiarId(term))?.OBJECT_ID||'');
  if (!term || !/[A-Z]/.test(term) || /[<>]/.test(term) || /^\d{4}-\d/.test(input)) {
    throw Error('Enter a launch ID such as 1962-049, a satellite name such as Hubble, a full designator or a NORAD number.');
  }
  const exact=new Map(), partial=new Map();
  for (const row of rows) {
    const name=clean(row.OBJECT_NAME||'');
    if (!name.includes(term)) continue;
    const id=launchGroup(row.OBJECT_ID);
    if (!id) continue;
    const results=name===term?exact:partial;
    const old=results.get(id);
    if (!old || (old.OBJECT_TYPE!=='PAY' && row.OBJECT_TYPE==='PAY') ||
        (old.OBJECT_TYPE===row.OBJECT_TYPE && name.length<old.OBJECT_NAME.length)) results.set(id,row);
  }
  const choices=exact.size?exact:partial;
  if (choices.size>1) {
    const error=Error('That name matches '+choices.size.toLocaleString('en-CA')+' launches. Choose one below or enter a longer name.');
    error.choices=[...choices].sort(([a],[b])=>b.localeCompare(a)).slice(0,12);
    if (choices.size>12) error.message+=' Showing the 12 newest launch IDs.';
    throw error;
  }
  return choices.keys().next().value;
}

export function findLaunch(rows, input) {
  const value = input.trim().toUpperCase();
  let id;
  if (/^\d{4}-\d{3}$/.test(value)) {
    id = value;
  } else if (launchGroup(value)) {
    const match = rows.find(row => row.OBJECT_ID === value);
    if (match) id = launchGroup(match.OBJECT_ID);
  } else if (/^\d{1,9}$/.test(value)) {
    const match = rows.find(row => Number(row.NORAD_CAT_ID) === Number(value));
    if (match) id = launchGroup(match.OBJECT_ID);
  } else {
    id = byName(rows,value);
  }
  const members = id ? rows.filter(row => launchGroup(row.OBJECT_ID) === id) : [];
  if (!members.length) throw Error('No matching launch group was found in this capture. Try a shorter name, check the ID or search the catalogue below.');
  const types = {PAY: 0, 'R/B': 0, DEB: 0, UNK: 0};
  const owners = new Set();
  let decay = 0;
  for (const row of members) {
    types[row.OBJECT_TYPE]++;
    if (row.OWNER) owners.add(row.OWNER);
    if (hasDecay(row)) decay++;
  }
  return {id, count: members.length, types, decay, owners: [...owners].sort()};
}
