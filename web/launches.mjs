import {hasDecay, launchGroup} from './model.mjs';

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
    throw Error('Enter a launch ID such as 1962-049, a full international designator or a NORAD catalogue number.');
  }
  const members = id ? rows.filter(row => launchGroup(row.OBJECT_ID) === id) : [];
  if (!members.length) throw Error('No matching launch group was found in this capture. Check the identifier and capture coverage.');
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
