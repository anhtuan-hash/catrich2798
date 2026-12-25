// Explicit one-time Preview-only smoke probe. No timetable contents are logged.
import {getCatalog,getBatch,pekErrorCode} from '../server/api/_pekSource.mjs';
const start=Date.now();
try{
  const catalog=await getCatalog();
  const batch=await getBatch(catalog,0);
  console.log('[pek-source-probe] OK',JSON.stringify({entities:catalog.entities.length,batchCells:batch.length,elapsedMs:Date.now()-start}));
}catch(error){
  console.warn('[pek-source-probe] FAILED',JSON.stringify({code:pekErrorCode(error),elapsedMs:Date.now()-start}));
}
