// Keep one validated copy of each saved catalogue per tab, shared across views.
import {safeCapturePath,validateReceipt} from './model.mjs';
export const cache=new Map();
export async function json(url){const result=await fetch(url,{credentials:'omit',cache:'no-cache'});if(!result.ok)throw Error(`Saved data request failed (${result.status}).`);return result.json();}
export async function decode(blob){
 if(blob.size>30_000_000)throw Error('Capture file exceeds the 30 MB compressed/input limit.');
 const first=new Uint8Array(await blob.slice(0,2).arrayBuffer());
 let stream=blob.stream();
 if(first[0]===31&&first[1]===139){if(!('DecompressionStream'in window))throw Error('This browser cannot unpack compressed captures. Use a current browser or import a decompressed JSON file.');stream=stream.pipeThrough(new DecompressionStream('gzip'));}
 const reader=stream.getReader(),chunks=[];let bytes=0;
 while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>60_000_000){await reader.cancel();throw Error('Decoded capture exceeds 60 MB.');}chunks.push(value);}
 return validateReceipt(JSON.parse(await new Blob(chunks).text()));
}
export async function getReceipt(entry){if(cache.has(entry.key))return cache.get(entry.key);const response=await fetch(safeCapturePath(entry.file),{credentials:'omit'});if(!response.ok)throw Error(`Capture download failed (${response.status}).`);const data=await decode(await response.blob());if(data.rows.length!==entry.recordCount||data.sourceUpdatedAt!==entry.sourceUpdatedAt||data.sourceSha256!==entry.sourceSha256)throw Error('Capture metadata does not match the catalogue index.');cache.set(entry.key,data);return data;}
