import {schoolWeek} from './calendar-model.mjs';
// Source health and date labels must not imply that an unverified old version is current.
export function timetableHealth(status, now=Date.now()) {
  const parse=value=>value?Date.parse(value):NaN;
  const success=parse(status?.last_success_at), failure=parse(status?.last_error_at);
  const failed=Number.isFinite(failure)&&(!Number.isFinite(success)||failure>success);
  const stale=!Number.isFinite(success)||now-success>36*3600_000;
  return {failed,stale,unverified:failed||stale};
}
export function timetableErrorText(error, vi=true) {
  if(error?.code==='PEK_SOURCE_ACCESS_DENIED')return vi?'Website trường từ chối yêu cầu đồng bộ (HTTP 403). Brian giữ nguyên lịch đã kiểm chứng; hãy đối chiếu nguồn trường.':'The school website denied the sync request (HTTP 403). Brian retained the verified timetable; check the school source.';
  if(error?.code==='PEK_SOURCE_UNAVAILABLE'||error?.message==='School source sync failed; the last valid timetable was retained.')return vi?'Không thể đọc dữ liệu từ website trường. Brian giữ nguyên lịch đã kiểm chứng.':'The school source could not be read. Brian retained the verified timetable.';
  return error?.message||(vi?'Không thể tải thời khóa biểu.':'Timetable unavailable.');
}

export function displayTimetableWeek(effectiveDate, unverified, now=new Date()) {
  const current=schoolWeek(now);
  const saved=effectiveDate?schoolWeek(new Date(effectiveDate+'T12:00:00Z')):current;
  const historical=!!unverified&&saved.dates[0].iso!==current.dates[0].iso;
  return {historical,week:historical?saved.dates:current.dates,weekday:historical?0:current.weekday};
}
