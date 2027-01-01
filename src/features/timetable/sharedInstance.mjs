import {createSharedCache,indexedSnapshotStorage} from './sharedCache.mjs';
import {validateSnapshot} from './model.mjs';
import {dateAt,dateKey,preferredEntity} from './syncClient.mjs';
export const sharedCache=createSharedCache({storage:indexedSnapshotStorage,validate:validateSnapshot});
// Only already-authorized, fresh RAM snapshots. No IndexedDB/network fallback.
// Never fall back to another teacher when the account cannot be matched exactly.
export function personalAgenda(user,date){
 if(!user?.id)return null;
 const entries=sharedCache.peek(user.id).sort((a,b)=>Date.parse(b.exportedAt)-Date.parse(a.exportedAt));
 for(const snapshot of entries){
  const covered=[2,3,4,5,6,7].map(d=>dateKey(dateAt(snapshot.week.name,d))).filter(Boolean);
  if(!covered.includes(date))continue;
  const id=preferredEntity(snapshot.entities.filter(e=>e.kind==='teacher'),user);
  if(!id)return null;
  const slots=snapshot.records.filter(r=>r.kind==='teacher'&&r.entityId===id&&!r.empty).map(r=>({date:dateKey(dateAt(snapshot.week.name,r.day)),session:r.session,period:r.period,title:r.raw})).sort((a,b)=>a.date.localeCompare(b.date)||b.session.localeCompare(a.session)||a.period-b.period);
  return {covered,slots,exportedAt:snapshot.exportedAt};
 }
 return null;
}
