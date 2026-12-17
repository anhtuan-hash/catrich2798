export function cleanRosterValue(v){return String(v??'').trim().normalize('NFC');}

export function rosterIdentityKey(year,cls,name){return JSON.stringify([cleanRosterValue(year),cleanRosterValue(cls),cleanRosterValue(name).toLowerCase()]);}

export function rosterActive(s){return s.active!==false&&s.active!=='false'&&!s.archivedAt&&!!cleanRosterValue(s.fullName);}

export function buildRosterIndex(rosters){
  const index=new Map();
  for(const r of rosters||[])for(const s of Array.isArray(r.students)?r.students:[]){
    if(!rosterActive(s))continue;
    const k=rosterIdentityKey(r.school_year,r.class_name,s.fullName);
    if(!index.has(k))index.set(k,{ids:new Set(),unidentified:false,name:cleanRosterValue(s.fullName),year:r.school_year,cls:r.class_name,grade:r.grade});
    const entry=index.get(k),id=cleanRosterValue(s.rosterStudentId),code=cleanRosterValue(s.code);
    if(id||code)entry.ids.add(id?'id:'+id:'code:'+code);else entry.unidentified=true;
  }
  return index;
}

export function isUniqueRosterEntry(entry){return !!entry&&!entry.unidentified&&entry.ids.size===1;}

export function isSimulationEvidence(value){return /^\s*SIM(?:[-_:]|\s|$)/i.test(String(value??''));}
