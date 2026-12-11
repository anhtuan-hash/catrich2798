export const NOTE_KINDS=[['general','Ghi chú chung','General'],['meeting','Biên bản họp','Meeting minutes'],['observation','Dự giờ','Lesson observation'],['lesson','Kế hoạch bài dạy','Lesson planning'],['research','Nghiên cứu','Research']];
export const noteKind=value=>NOTE_KINDS.some(([key])=>key===value)?value:'general';
export function noteTags(value){return [...new Set(String(value??'').split(/[,;\n]/).map(s=>s.trim().slice(0,60)).filter(Boolean))].slice(0,20);}
export function noteTemplate(kind,en=false){
 const headings=en?{meeting:['Date, time and location','Participants','Agenda','Discussion','Decisions','Follow-up and deadlines'],observation:['Date and class','Teacher and lesson','Teaching objectives','Observed evidence','Strengths','Areas for improvement','Follow-up'],lesson:['Class and unit','Learning outcomes','Materials','Teaching sequence','Assessment','Reflection'],research:['Research question','Sources','Method','Findings','Next steps']}:{meeting:['Thời gian và địa điểm','Thành phần tham dự','Nội dung họp','Thảo luận','Kết luận','Phân công và thời hạn'],observation:['Ngày dự giờ và lớp','Giáo viên và bài dạy','Mục tiêu bài học','Minh chứng quan sát','Ưu điểm','Nội dung cần cải thiện','Hướng hỗ trợ'],lesson:['Lớp và bài học','Yêu cầu cần đạt','Học liệu','Tiến trình dạy học','Đánh giá','Rút kinh nghiệm'],research:['Câu hỏi nghiên cứu','Nguồn tài liệu','Phương pháp','Kết quả','Công việc tiếp theo']};
 return (headings[noteKind(kind)]||[]).map(x=>'## '+x+'\n\n').join('\n');
}
export function noteExportText(note,kindLabel,documentName='',en=false,markdown=true){
 const lines=[(markdown?'# ':'')+note.title,'',(en?'Category: ':'Phân loại: ')+kindLabel];
 if(note.tags?.length)lines.push((en?'Tags: ':'Nhãn: ')+note.tags.join(', '));
 if(documentName)lines.push((en?'Linked document: ':'Tài liệu liên kết: ')+documentName);
 return [...lines,'',note.body||'',''].join('\n');
}
