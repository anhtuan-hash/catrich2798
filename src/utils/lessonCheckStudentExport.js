// Student reports use only the already authorized result snapshot. No network data
// requests, storage uploads or per-student RPCs are made by this export.
export function buildStudentExportChoices(results, aliases = new Map()) {
  const map = new Map();
  for (const r of results) {
    const ref = aliases.get(r.studentRef) || r.studentRef || r.studentCode;
    if (!ref || !r.className) continue; // Never merge unidentified students by name.
    const key = JSON.stringify([r.className, ref]);
    let group = map.get(key);
    if (!group) {
      group = { key, ref, className:r.className, name:r.studentName, code:r.studentCode, results:[] };
      map.set(key,group);
    }
    group.results.push(r);
    if (!group.code && r.studentCode) group.code=r.studentCode;
  }
  return [...map.values()].sort((a,b)=>a.className.localeCompare(b.className,'vi',{numeric:true})||a.name.localeCompare(b.name,'vi')||a.key.localeCompare(b.key));
}
export function studentExportStats(group) {
  const grades=group.results.map(r=>r.grade10).filter(Number.isFinite);
  const sessions=new Set(group.results.map(r=>r.sessionId).filter(Boolean));
  return { attempts:sessions.size, graded:grades.length, average:grades.length?grades.reduce((a,b)=>a+b,0)/grades.length:null };
}
export function studentPdfFilename(group,index) {
  const part=v=>String(v??'').normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').replace(/[. ]+$/g,'').slice(0,90)||'HS';
  return part(group.className)+'/'+String(index+1).padStart(3,'0')+' - '+part(group.name)+(group.code?' - '+part(group.code):'')+'.pdf';
}
