// Browser-only fallback for native media loading failures. No audio proxy.
import {driveApiAudioRequest} from './homeMusicConfig.js';
const MAX_AUDIO_BYTES=20*1024*1024;
export function driveAudioErrorCode(status,reason=''){
  const r=String(reason).toLowerCase();
  if(r.includes('referer')||r.includes('referrer')||r.includes('apikey')||r.includes('api_key')||r.includes('keyinvalid')||r.includes('accessnotconfigured')||r.includes('service_disabled'))return 'api-key';
  if(status===429||r.includes('quota')||r.includes('ratelimit')||r.includes('rate_limit'))return 'quota';
  if(status===404)return 'not-found';
  if(status===401||status===403)return 'permission';
  return 'http-'+status;
}
const fail=code=>Object.assign(new Error(code),{code});
export async function loadDriveAudioBlob(track,signal){
  const request=driveApiAudioRequest(track);
  if(!request)throw fail('invalid-link');
  const controller=new AbortController();
  const cancel=()=>controller.abort();
  if(signal?.aborted)controller.abort();
  else signal?.addEventListener('abort',cancel,{once:true});
  const timer=setTimeout(cancel,20000);
  try{
    const response=await fetch(request.url,{headers:request.headers,credentials:'omit',mode:'cors',referrerPolicy:'strict-origin-when-cross-origin',signal:controller.signal});
    if(!response.ok){
      let reason='';
      try{const json=await response.json();const e=json.error||{};reason=[e.status,...(e.errors||[]).map(x=>x.reason),...(e.details||[]).map(x=>x.reason)].filter(Boolean).join(' ');}catch{}
      throw fail(driveAudioErrorCode(response.status,reason));
    }
    const mime=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
    if(mime&&!mime.startsWith('audio/')&&!['application/octet-stream','application/binary','binary/octet-stream'].includes(mime)){await response.body?.cancel();throw fail('invalid-media');}
    if(Number(response.headers.get('content-length'))>MAX_AUDIO_BYTES||!response.body){await response.body?.cancel();throw fail('size-limit');}
    const reader=response.body.getReader(),chunks=[];let size=0;
    try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_AUDIO_BYTES){await reader.cancel();throw fail('size-limit');}chunks.push(value);}}finally{reader.releaseLock();}
    if(!size)throw fail('invalid-media');
    return new Blob(chunks,{type:mime.startsWith('audio/')?mime:'audio/mpeg'});
  }catch(error){
    if(error?.code)throw error;
    if(controller.signal.aborted)throw fail('aborted');
    throw fail('network');
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
}
export function describeDriveAudioError(code,vi=true){
  const messages={
    'api-key':['API key bị Google từ chối. Kiểm tra giới hạn tên miền và Google Drive API.','Google rejected the API key. Check website restrictions and Drive API access.'],
    quota:['Google Drive đang giới hạn lượt tải hoặc hạn mức API. Thử lại sau.','Google Drive download or API quota reached. Try later.'],
    'not-found':['Google không tìm thấy file hoặc file chưa cho phép khách truy cập. Kiểm tra link chia sẻ đầy đủ.','File unavailable to anonymous visitors. Check the full sharing link.'],
    permission:['Google từ chối tải file. Kiểm tra quyền Người xem và cho phép tải xuống.','Google denied the download. Check viewer and download permissions.'],
    'invalid-media':['Google không trả về dữ liệu âm thanh hợp lệ.','Google did not return valid audio.'],
    'size-limit':['File vượt giới hạn thử dự phòng 20 MB.','File exceeds the 20 MB fallback limit.'],
    decode:['Trình duyệt không giải mã được file âm thanh.','Browser could not decode the audio file.'],
    aborted:['Hết thời gian tải thử.','Audio request timed out.'],
    network:['Không nhận được âm thanh từ Google Drive. Kiểm tra link gốc, quyền xem công khai, quyền tải xuống và kết nối mạng; cấu hình đã lưu không đồng nghĩa với file phát được.','Browser could not connect to Google Drive (network or CORS).'],
    'invalid-link':['Link không hợp lệ hoặc thiếu cấu hình API.','Invalid link or missing API configuration.']
  };
  return (messages[code]||['Google Drive trả lỗi '+String(code)+'.','Google Drive returned '+String(code)+'.'])[vi?0:1];
}
