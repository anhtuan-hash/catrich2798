import {normalizeStudies} from './lesson-study.js';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export function sharedStudy(raw, id){
 if(!raw||typeof raw!=='object'||typeof raw.id!=='string'||!raw.id||typeof raw.title!=='string'||!raw.title.trim())throw Error('Chuyên đề không hợp lệ.');
 const [study]=normalizeStudies([raw]); if(!study)throw Error('Chuyên đề không hợp lệ.');
 if(id!==undefined){if(!uuid(id))throw Error('Mã chuyên đề cộng tác không hợp lệ.');study.id=id;}
 // Private observations and attachments are never transferred via a study.
 for(const cycle of study.cycles)cycle.sessionId='';
 if(new TextEncoder().encode(JSON.stringify(study)).length>480*1024)throw Error('Chuyên đề vượt dung lượng chia sẻ (480 KB).');
 return study;
}
export function importSharedStudy(studies,raw,id,replace=false){
 const study=sharedStudy(raw,id),idx=studies.findIndex(x=>x.id===id);
 if(idx>=0&&!replace)throw Error('Đã có bản làm việc trên thiết bị. Cần xác nhận thay thế.');
 if(idx<0&&studies.length>=500)throw Error('Đã đạt giới hạn 500 chuyên đề.');
 const result=[...studies];if(idx<0)result.push(study);else result[idx]=study;
 return result;
}
