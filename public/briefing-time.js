"use strict";
// Server pinnedAt/expiresAt are Unix timestamps in milliseconds. Other
// versions may supply ISO date strings, so accept both formats safely.
function briefingTimestamp(value){
  if(typeof value==="number")return Number.isFinite(value)?value:NaN;
  if(typeof value==="string"){
    const trimmed=value.trim();
    if(/^\d{13}$/.test(trimmed))return Number(trimmed);
    const parsed=Date.parse(trimmed);
    return Number.isFinite(parsed)?parsed:NaN;
  }
  return NaN;
}
function activeBriefingEntries(entries,now=Date.now()){
  return Array.isArray(entries)?entries.filter(entry=>
    entry&&entry.article&&Number.isFinite(briefingTimestamp(entry.expiresAt))&&
    briefingTimestamp(entry.expiresAt)>now):[];
}
if(typeof module!=="undefined"&&module.exports){
  module.exports={briefingTimestamp,activeBriefingEntries};
}
