// Print-only document builder for Fun for Assessment.
// No effect on the dashboard, scoring workflow, access controls, or stored results.
const asText = (value, fallback = '') => String(value ?? '').trim() || fallback;
const safe = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

const fmtScore = (value, language='vi') => Number.isFinite(value) ? (language==='en' ? Number(value).toFixed(2) : Number(value).toFixed(2).replace('.', ',')) : '—';
const labelFocus = (name, language='vi') => ({
  vocabulary: 'Vocabulary', grammar: 'Grammar', reading: 'Reading',
  listening: 'Listening', speaking: 'Speaking', mixed: 'Mixed',
  unclassified: language==='en'?'Unclassified':'Chưa phân loại',
}[name] || name || (language==='en'?'Unclassified':'Chưa phân loại'));

const PRINT_CSS = "\n@page{size:A4 portrait;margin:0}\n:root{--ink:#101010;--red:#bf1018;--muted:#525252;--line:#bdbdbd;--soft:#f0f0f0}\n*{box-sizing:border-box;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}\nhtml,body{margin:0;padding:0;background:#ededed;color:var(--ink);font-family:Arial,Helvetica,sans-serif}\nbody{font-size:9pt;line-height:1.32}\n.sheet{width:210mm;min-height:296mm;margin:14px auto;padding:11mm 12mm 9mm;background:white;box-shadow:0 5px 24px #0002}\n.sheet.report-page{height:296mm;display:flex;flex-direction:column;gap:3mm;flex:none}\n.page-content{flex:1;min-height:0;overflow:visible;display:flow-root}\n.masthead{display:flex;align-items:flex-start;justify-content:space-between;gap:6mm;padding:0 0 3mm 4mm;border-bottom:1.5pt solid var(--ink);position:relative}\n.masthead:before{content:\"\";position:absolute;left:0;top:0;width:1.7mm;height:9mm;background:var(--red)}\n.school-name{font-size:10.5pt;font-weight:800;letter-spacing:-.025em}\n.school-dept{font-size:8pt;margin-top:1mm}\n.app-name{font-size:9pt;color:var(--red);font-weight:800;text-align:right;max-width:36mm}\nh1{font-size:22pt;line-height:1.08;margin:5mm 0 4mm;padding-left:4mm;border-left:3mm solid var(--red);font-weight:900;letter-spacing:-.045em}\n.title-rule{height:1.4pt;background:var(--ink);margin-bottom:2mm}\n.metadata{padding:2.5mm 0;display:grid;grid-template-columns:1fr 1fr;column-gap:6mm;row-gap:1.2mm;font-size:8.5pt;border-bottom:0.7pt solid var(--ink)}\n.metadata b{font-weight:800}\n.section{margin-top:4mm}\n.section-title{display:flex;align-items:center;gap:3mm;margin:0 0 2.5mm;padding-bottom:1.5mm;border-bottom:0.8pt solid var(--ink);font-size:11pt;line-height:1.16;font-weight:800;break-after:avoid;letter-spacing:-.018em}\n.number{display:inline-grid;place-items:center;min-width:11mm;height:8mm;background:var(--red);color:white;font-size:15pt;font-weight:800;flex-shrink:0;line-height:1}\n.kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin:3mm 0}\n.kpi{padding:0 3mm;min-height:18mm;border-left:0.7pt solid var(--ink);break-inside:avoid}\n.kpi:first-child{border-left:0;padding-left:0}\n.kpi-value{display:block;font-size:31pt;line-height:1;font-weight:900;letter-spacing:-.06em;color:var(--red);font-variant-numeric:tabular-nums}\n.kpi-caption{display:block;font-size:8pt;margin-top:1.5mm}\n.focus-summary{margin:2mm 0 1mm;font-size:8.3pt}\n.focus-bar{height:3mm;display:flex;margin:1.5mm 0;overflow:hidden;background:#eee}\n.focus-bar span:nth-child(odd){background:var(--red)}\n.focus-bar span:nth-child(even){background:#c8c8c8}\ntable{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8.1pt}\nthead{display:table-header-group}\nth{padding:1.65mm 1.3mm;background:#e6e6e6;color:var(--ink);border-top:0.7pt solid var(--ink);border-bottom:0.7pt solid var(--ink);font-weight:800;text-align:left}\ntd{padding:1.55mm 1.3mm;border-bottom:0.45pt solid var(--line);vertical-align:top;overflow-wrap:anywhere}\ntr{break-inside:avoid;page-break-inside:avoid}\n.student-name{font-weight:700}.center{text-align:center}.score{font-weight:800;color:#126b36;text-align:center;font-variant-numeric:tabular-nums}\n.thin-info{margin:0 0 2mm;padding:2.5mm 3mm;border-left:2mm solid var(--red);background:#f5eeee;font-size:8.7pt}\n.thin-info b{font-weight:800}\n.recorded{margin:1mm 0 2mm;padding-left:4mm}\n.recorded li{margin:1mm 0;break-inside:avoid;overflow-wrap:anywhere}\n.field{margin-top:3mm;break-inside:avoid}\n.field b{display:block;font-size:9pt;margin-bottom:1.5mm}\n.writing-line{height:7mm;border-bottom:0.6pt solid #777}\n.writing-line.compact{height:5mm}\n.value-note{padding:1.5mm 0;border-bottom:0.5pt solid var(--line);white-space:pre-wrap;overflow-wrap:anywhere;min-height:7mm}\n.signatures{display:grid;grid-template-columns:1fr 1fr;gap:0;margin-top:5mm;padding-top:3mm;border-top:0.8pt solid var(--ink);break-inside:avoid}\n.signature{text-align:center;min-height:22mm;font-weight:800;font-size:8pt;padding:0 2mm}\n.signature+ .signature{border-left:0.6pt solid #777}\n.signature-name{display:block;margin-top:13mm;font-weight:700}\n.print-footer{flex:none;break-inside:avoid;color:var(--ink);font-size:6.1pt;line-height:1.18}\n.print-footer .hue-footer{width:100%;margin:0;padding:0;background:white;color:var(--ink);font-family:Arial,Helvetica,sans-serif}\n.print-footer .hue-footer-grid{position:relative;display:grid;grid-template-columns:29.8% 35.8% 34.4%;border-top:1.2pt solid #181818;padding:2mm 0 2mm}\n.print-footer .hue-footer-grid::before{content:\"\";position:absolute;top:-1.5pt;left:0;width:14.6%;height:2pt;background:var(--red)}\n.print-footer .hue-partners{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));place-items:center;gap:1mm;padding:0 2mm}\n.print-footer .hue-partners img{display:block;width:100%;height:15mm;object-fit:contain}\n.print-footer .hue-partners .hue-cambridge-crest{border:0.45pt solid #222;border-radius:50%;height:auto;aspect-ratio:1;background:white}\n.print-footer .hue-footer-grid section{min-width:0;border-left:0.6pt solid #252525;padding:0 2mm}\n.print-footer .hue-footer h2{margin:0 0 0.7mm;font-size:7.3pt;font-weight:800;line-height:1.15;letter-spacing:-.03em}\n.print-footer .hue-footer ul{padding:0;margin:0;list-style:none}\n.print-footer .hue-footer li{display:flex;align-items:baseline;gap:1mm;border-top:0.4pt solid #bcbcbc;padding:0.55mm 0;overflow-wrap:anywhere}\n.print-footer .hue-profile li{display:grid;grid-template-columns:3mm 1fr;gap:0.8mm}\n.print-footer .hue-profile li svg{width:2.5mm;height:2.5mm;align-self:start}\n.print-footer .hue-profile li a{color:inherit;text-decoration:none}\n.print-footer .hue-qualifications li::before{content:\"\";width:0.9mm;height:0.9mm;flex:none;background:var(--red)}\n.print-footer .hue-credit{border-top:0.6pt solid #393939;text-align:center;padding-top:1.1mm;font-size:6.4pt}\n.print-footer .hue-credit button{font:inherit;background:none;border:0;padding:0;color:inherit}\n.print-footer .page-number{display:block;text-align:right;font-size:6.1pt;color:#555;font-variant-numeric:tabular-nums;margin-top:0.6mm}\n@media print{html,body{background:white;width:210mm}.sheet{margin:0;box-shadow:none}.report-page{break-after:page;page-break-after:always}.report-page:last-child{break-after:auto;page-break-after:auto}.sheet.report-page{width:210mm;height:296mm}}\n";


const sectionTitle = (number, title) => '<h2 class="section-title"><span class="number">' +
  number + '</span>' + safe(title) + '</h2>';

const blankField = (label, lines = 1) =>
  '<div class="field"><b>' + safe(label) + '</b>' +
  Array.from({ length: lines }, () => '<div class="writing-line"></div>').join('') +
  '</div>';

const recordedField = (label, content, lines = 1) =>
  content
    ? '<div class="field"><b>' + safe(label) + '</b><div class="value-note">' + safe(content) + '</div></div>'
    : blankField(label, lines);

export function buildLessonCheckA4Html({
  teacherName = '',
  reportClass = '',
  completedSessions = [],
  reportResults = [],
  studentReportRows = [],
  reportSummary = {},
  reportFeedback = [],
  printedAt = new Date(),
  language = 'vi',
} = {}) {
  const en=language==='en';
  const L=(viText,enText)=>en?enText:viText;
  const date = new Intl.DateTimeFormat(en?'en-GB':'vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
    .format(printedAt);
  const scope = asText(reportClass, L('Tất cả lớp','All classes'));
  const teacher = asText(teacherName, L('Giáo viên phụ trách','Teacher in charge'));

  const gradeResults = reportResults.filter((result) => Number.isFinite(result.grade10));
  const gradedStudents = new Set(gradeResults.map((result) => result.studentRef || result.studentName).filter(Boolean));
  const gradedSessionIds = new Set(gradeResults.map((result) => result.sessionId).filter(Boolean));
  const sessionsMissingGrade = completedSessions.filter((session) => !gradedSessionIds.has(session.id)).length;
  const average = Number.isFinite(reportSummary.average) ? reportSummary.average : null;

  const focusCounts = new Map();
  completedSessions.forEach((session) => {
    const focus = asText(session.focusArea, 'unclassified');
    focusCounts.set(focus, (focusCounts.get(focus) || 0) + 1);
  });
  const focusText = [...focusCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([focus, count]) => labelFocus(focus,language) + ' (' + count + L(' phiên)',' sessions)'))
    .join(' · ');

  const focusBar = completedSessions.length ? '<div class="focus-bar" aria-hidden="true">'+[...focusCounts.values()].map(count=>'<span style="flex:'+count+'"></span>').join('')+'</div>' : '';
  const studentsHtml = studentReportRows.map((student, index) => {
    const last = reportResults
      .filter((result) => (result.studentRef || result.studentName) === student.studentRef)
      .sort((a, b) => Date.parse(b.completedAt || 0) - Date.parse(a.completedAt || 0))[0] || {};
    const className = asText(last.className, asText(reportClass, '—'));
    return '<tr><td class="center">' + (index + 1) + '</td>' +
      '<td class="student-name">' + safe(student.studentName) + '</td>' +
      '<td>' + safe(className) + '</td>' +
      '<td class="center">' + (Number(student.sessionCount) || 0) + '</td>' +
      '<td class="score">' + fmtScore(student.average,language) + '</td>' +
      '<td>' + safe(student.focusText || '—') + '</td></tr>';
  }).join('');

  // Only notes actually entered by teachers are treated as pedagogical observations.
  const sessionNotes = completedSessions.map((session) => asText(session.notes)).filter(note=>note && !/^Nhập (?:kết quả kiểm tra từ bảng tính\.|từ báo cáo tổng hợp một lần; tên bài gốc không có trong file\.)$/u.test(note));
  const learnerNotes = reportResults
    .map((result) => asText(result.note)
      ? asText(result.studentName, L('Học sinh','Student')) + ': ' + asText(result.note)
      : '')
    .filter(Boolean);
  const classFeedback=reportFeedback.filter(r=>!r.studentRef&&(!reportClass||r.className===reportClass));
  const feedbackText=field=>classFeedback.filter(r=>asText(r[field])).map(r=>(reportClass?'':L('Lớp ','Class ')+r.className+': ')+asText(r[field])).join('\n');
  const teacherNotes = [...new Set([...classFeedback.filter(r=>asText(r.feedback)).map(r=>(reportClass?'':L('Lớp ','Class ')+r.className+': ')+asText(r.feedback)),...sessionNotes, ...learnerNotes])];
  const teacherAdjustments = [...new Set(
    [...(feedbackText('actions')?[feedbackText('actions')]:[]),...completedSessions.map((session) => asText(session.teachingAdjustment)).filter(Boolean)]
  )];
  const confirmedSupport = [...new Set(
    reportResults
      .filter((result) => asText(result.achievement).toLocaleLowerCase('vi') === 'cần hỗ trợ')
      .map((result) => asText(result.studentName))
      .filter(Boolean)
  )];

  const observationsHtml = teacherNotes.length
    ? '<ul class="recorded">' + teacherNotes.map((note) => '<li>' + safe(note) + '</li>').join('') + '</ul>'
    : '<div class="writing-line"></div><div class="writing-line compact"></div>';
  const adjustmentsHtml = teacherAdjustments.length
    ? '<ul class="recorded">' + teacherAdjustments.map((note) => '<li>' + safe(note) + '</li>').join('') + '</ul>'
    : '<div class="writing-line"></div>';
  const dataFinding = gradedStudents.size + L(' học sinh có điểm /10',' students have scores /10') +
    (sessionsMissingGrade ? '; ' + sessionsMissingGrade + L(' phiên đã hoàn thành chưa ghi nhận điểm /10.',' completed sessions have no recorded scores /10.') : '.');

  return [
    L("<!doctype html><html lang=\"vi\"><head><meta charset=\"utf-8\">","<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\">"),
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    L("<title>Phiếu nhận xét kết quả đánh giá và điều chỉnh dạy học</title>","<title>Assessment Feedback and Teaching Adjustment Sheet</title>"),
    '<style>', PRINT_CSS, '</style></head><body><article class="sheet">',
    '<header class="masthead"><div><div class="school-name">PETRUS KY SCHOOL SYSTEM</div>',
    '<div class="school-dept">ENGLISH DEPARTMENT</div></div>',
    '<div class="app-name">FUN FOR ASSESSMENT</div></header>',
    L("<h1>PHIẾU NHẬN XÉT KẾT QUẢ ĐÁNH GIÁ<br>VÀ ĐIỀU CHỈNH DẠY HỌC</h1>","<h1>ASSESSMENT FEEDBACK<br>AND TEACHING ADJUSTMENTS</h1>"),
    '<div class="title-rule"></div>',
    L("<div class=\"metadata\"><div><b>Giáo viên:</b> ","<div class=\"metadata\"><div><b>Teacher:</b> "), safe(teacher), '</div>',
    L("<div><b>Ngày lập:</b> ","<div><b>Prepared on:</b> "), safe(date), '</div>',
    L("<div><b>Phạm vi:</b> ","<div><b>Scope:</b> "), safe(scope), '</div>',
    L("<div><b>Môn:</b> Tiếng Anh</div></div>","<div><b>Subject:</b> English</div></div>"),

    '<section class="section">', sectionTitle('01', L("KẾT QUẢ TỔNG QUAN","ASSESSMENT OVERVIEW")),
    '<div class="kpis">',
    '<div class="kpi"><span class="kpi-value">', String(completedSessions.length).padStart(2, '0'),
    L("</span><span class=\"kpi-caption\">Phiên đánh giá</span></div>","</span><span class=\"kpi-caption\">Assessment sessions</span></div>"),
    '<div class="kpi"><span class="kpi-value">', String(gradedStudents.size).padStart(2, '0'),
    L("</span><span class=\"kpi-caption\">Học sinh có điểm</span></div>","</span><span class=\"kpi-caption\">Students with scores</span></div>"),
    '<div class="kpi highlight"><span class="kpi-value">', fmtScore(average,language),
    L("</span><span class=\"kpi-caption\">Điểm trung bình /10</span></div>","</span><span class=\"kpi-caption\">Average /10</span></div>"),
    L("</div><p class=\"focus-summary\"><b>Chuyên đề đã thực hiện:</b> ","</div><p class=\"focus-summary\"><b>Topics covered:</b> "),
    safe(focusText || L("Chưa có dữ liệu","No data yet")), '</p>', focusBar, '</section>',

    '<section class="section">', sectionTitle('02', L("KẾT QUẢ THEO HỌC SINH","RESULTS BY STUDENT")),
    '<table><colgroup><col style="width:7%"><col style="width:29%"><col style="width:12%">',
    '<col style="width:12%"><col style="width:12%"><col style="width:28%"></colgroup>',
    L("<thead><tr><th>STT</th><th>Họ tên</th><th>Lớp</th>","<thead><tr><th>No.</th><th>Student name</th><th>Class</th>"),
    L("<th>Số lượt</th><th>TB /10</th><th>Nội dung đánh giá</th></tr></thead>","<th>Attempts</th><th>Avg. /10</th><th>Assessment focus</th></tr></thead>"),
    '<tbody>', studentsHtml || L("<tr><td colspan=\"6\">Chưa có kết quả học sinh trong phạm vi đã chọn.</td></tr>","<tr><td colspan=\"6\">No student results for the selected scope.</td></tr>"),
    '</tbody></table></section>',

    '<section class="section">', sectionTitle('03', L("NHẬN XÉT SƯ PHẠM","PEDAGOGICAL FEEDBACK")),
    L("<p class=\"thin-info\"><b>Ghi nhận từ dữ liệu:</b> ","<p class=\"thin-info\"><b>Data observations:</b> "), safe(dataFinding), '</p>',
    L("<div class=\"field\"><b>Nhận xét chuyên môn của giáo viên:</b>","<div class=\"field\"><b>Teacher feedback:</b>"),
    observationsHtml, '</div></section>',

    '<section class="section">', sectionTitle('04', L("ĐIỀU CHỈNH DẠY HỌC VÀ THEO DÕI","TEACHING ADJUSTMENTS AND FOLLOW-UP")),
    recordedField(L("Nội dung / kỹ năng cần củng cố:","Content / skills to reinforce:"),feedbackText('reinforcement'),2),
    recordedField(L("Học sinh / nhóm học sinh cần hỗ trợ:","Students / groups needing support:"),
      [feedbackText('support'),confirmedSupport.join(', ')].filter(Boolean).join('\n'),2),
    L("<div class=\"field\"><b>Biện pháp và thời điểm thực hiện:</b>","<div class=\"field\"><b>Actions and implementation dates:</b>"),
    adjustmentsHtml, '</div>',
    recordedField(L("Cách / thời điểm đánh giá lại:","Reassessment method / date:"),feedbackText('reassessment'),2),
    '</section>',
    L("<section class=\"signatures\"><div class=\"signature\">GIÁO VIÊN THỰC HIỆN","<section class=\"signatures\"><div class=\"signature\">TEACHER"),
    '<span class="signature-name">', safe(teacher), '</span></div>',
    L("<div class=\"signature\">TỔ TRƯỞNG CHUYÊN MÔN (NẾU CẦN)</div></section>","<div class=\"signature\">DEPARTMENT HEAD (IF REQUIRED)</div></section>"),
    '<footer class="print-footer">Fun for Assessment · Petrus Ky School System · English Department</footer>',
    '</article></body></html>',
  ].join('');
}

// Keep the exact website identity, including real SVG icons and the three
// original logo files. The fallback uses the same canonical labels and paths.
function reportFooter(doc, sourceFooter, assetBase){
  const footer=doc.createElement('footer');
  footer.className='print-footer';
  let identity;
  if(sourceFooter?.querySelector('.hue-footer-grid') && sourceFooter.querySelectorAll('.hue-partners img').length===3){
    identity=doc.importNode(sourceFooter,true);
    const sourceImages=[...sourceFooter.querySelectorAll('img')];
    [...identity.querySelectorAll('img')].forEach((img,i)=>{
      img.src=sourceImages[i].currentSrc||sourceImages[i].src;
      img.loading='eager';img.removeAttribute('srcset');
    });
  }else{
    const wrap=doc.createElement('div');
    const logos=[
      ['so-gddt-tphcm.jpg','Sở Giáo dục và Đào tạo Thành phố Hồ Chí Minh'],
      ['petrus-ky.webp','Pétrus Ký School'],
      ['cambridge-crest.png','University of Cambridge']
    ];
    const profile=['Pétrus Ký Primary and Secondary School','Head of the English Department','0339 270798','Cambridge English Exam Centre VN070','Speaking Examiner for Cambridge English Qualifications'];
    const qualifications=['BA in English Language','Postgraduate Diploma in Educational Management and Leadership (UK)','Master’s in TESOL','Master’s in Educational Management','Master’s in English Language Studies (in progress)'];
    wrap.innerHTML='<div class="hue-footer" lang="en"><div class="hue-footer-grid"><div class="hue-partners">'+logos.map(([file,alt],i)=>'<img '+(i===2?'class="hue-cambridge-crest" ':'')+'src="'+safe(new URL('/assets/login-editorial/partners/'+file,assetBase).href)+'" alt="'+safe(alt)+'">').join('')+'</div><section class="hue-profile"><h2>Mr Nguyễn Anh Tuấn</h2><ul>'+profile.map(value=>'<li><span aria-hidden="true">·</span><span>'+safe(value)+'</span></li>').join('')+'</ul></section><section class="hue-qualifications"><h2>Academic Qualifications</h2><ul>'+qualifications.map(value=>'<li>'+safe(value)+'</li>').join('')+'</ul></section></div><div class="hue-credit">Designed &amp; developed by <strong>Nguyễn Anh Tuấn</strong></div></div>';
    identity=wrap.firstElementChild;
  }
  identity.removeAttribute('id');identity.removeAttribute('data-app-shell-footer');
  identity.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
  identity.querySelectorAll('button,a').forEach(node=>{
    const span=doc.createElement('span');while(node.firstChild)span.append(node.firstChild);node.replaceWith(span);
  });
  footer.append(identity);
  const pageNumber=doc.createElement('small');pageNumber.className='page-number';footer.append(pageNumber);
  return footer;
}

// Physical A4 pages are measured using the same fixed-width layout in preview
// and print. Repeat the original footer, running head and table headings.
// A long note is split into smaller units, never truncated.
export function paginateLessonCheckReport(doc,{sourceFooter=null,assetBase='https://esl-brian.vercel.app/',branding=null}={}){
  const original=doc.querySelector('.sheet');
  if(!original || original.classList.contains('report-page'))return [];
  const masthead=original.querySelector('.masthead');
  const sections=[...original.querySelectorAll(':scope > .section')];
  if(sections.length!==4 || !masthead)return [];
  const footerTemplate=branding?.footer?.url?doc.createElement('footer'):reportFooter(doc,sourceFooter,assetBase);
  if(branding?.footer?.url){
    footerTemplate.className='print-footer';
    const img=doc.createElement('img');img.className='report-web-footer';img.src=branding.footer.url;
    img.alt='Original website footer';img.width=branding.footer.width;img.height=branding.footer.height;
    footerTemplate.append(img);
    const n=doc.createElement('small');n.className='page-number';footerTemplate.append(n);
  }
  if(branding?.mark?.svgUrl){
    const style=doc.createElement('style');
    style.textContent='.report-page{position:relative;isolation:isolate}.report-page .report-watermark{position:absolute;z-index:0;left:50%;top:49%;transform:translate(-50%,-50%);width:75.3%;height:auto;opacity:.09;pointer-events:none}.report-page>.masthead,.report-page>.page-content,.report-page>.print-footer{position:relative;z-index:1}.report-web-footer{display:block;width:100%;height:auto;object-fit:contain}.report-page .masthead{padding:0 0 3mm 4mm}.report-page .school-name{font-size:12pt;letter-spacing:0}.report-page .school-dept{font-size:8pt;margin-top:0}.report-page .app-name{font-size:10pt;max-width:none;white-space:nowrap}.report-page .masthead:before{height:9mm}.report-page .page-number{margin-top:0}';
    doc.head.append(style);
  }
  const pages=[];let page,content;
  const makePage=()=>{
    page=doc.createElement('article');page.className='sheet report-page';
    if(branding?.mark?.svgUrl){
      const mark=doc.createElement('img');mark.className='report-watermark';mark.src=branding.mark.svgUrl;mark.alt='';mark.setAttribute('aria-hidden','true');page.append(mark);
    }
    page.append(masthead.cloneNode(true));
    content=doc.createElement('main');content.className='page-content';
    page.append(content,footerTemplate.cloneNode(true));doc.body.append(page);pages.push(page);
  };
  const fits=()=>content.scrollHeight<=content.clientHeight+1;
  const add=(node)=>{
    content.append(node);
    if(!fits()&&content.children.length>1){node.remove();makePage();content.append(node);}
    // No clipping if an exceptionally large item exceeds the physical page.
    if(!fits())page.style.height='auto';
  };
  const shell=(section,continued=false)=>{
    const copy=section.cloneNode(false);
    const heading=section.querySelector('.section-title').cloneNode(true);
    if(continued)heading.append(doc.createTextNode(doc.documentElement.lang==='en'?' (continued)':' (tiếp theo)'));
    copy.append(heading);return copy;
  };
  makePage();
  for(const node of [...original.children]){
    if(node===masthead||node===sections[0])continue;
    if(node===sections[1])break;
    if(node.matches('h1,.title-rule,.metadata'))content.append(node.cloneNode(true));
  }
  add(sections[0].cloneNode(true));

  const tableSource=sections[1].querySelector('table');
  const rows=[...tableSource.querySelectorAll('tbody > tr')];
  let tableSection,tbody;
  const startTable=(continued)=>{
    tableSection=shell(sections[1],continued);
    const table=tableSource.cloneNode(true);tbody=table.querySelector('tbody');tbody.replaceChildren();
    tableSection.append(table);content.append(tableSection);
  };
  startTable(false);
  for(const row of rows){
    const clone=row.cloneNode(true);tbody.append(clone);
    if(!fits()){
      clone.remove();
      const hadRows=tbody.children.length>0;
      if(!hadRows)tableSection.remove();
      makePage();startTable(hadRows||pages.length>2);
      tbody.append(clone);
      if(!fits())page.style.height='auto';
    }
  }

  // Start feedback on its own editorial page; preserve all actual teacher notes.
  makePage();
  const chunks=text=>{
    const values=[];let rest=String(text||'');
    while(rest.length>440){let cut=rest.lastIndexOf(' ',440);if(cut<220)cut=440;values.push(rest.slice(0,cut));rest=rest.slice(cut).trimStart();}
    values.push(rest);return values;
  };
  const splitBlock=block=>{
    const list=block.querySelector('.recorded');
    const value=block.querySelector('.value-note');
    if(list){
      return [...list.children].flatMap(li=>chunks(li.textContent).map(part=>{
        const unit=block.cloneNode(true),ul=unit.querySelector('.recorded');
        const item=doc.createElement('li');item.textContent=part;ul.replaceChildren(item);return unit;
      }));
    }
    if(value&&value.textContent.length>440)return chunks(value.textContent).map(part=>{
      const unit=block.cloneNode(true);unit.querySelector('.value-note').textContent=part;return unit;
    });
    return [block.cloneNode(true)];
  };
  for(const section of sections.slice(2)){
    let group=shell(section);content.append(group);let count=0;
    for(const block of [...section.children].filter(n=>!n.classList.contains('section-title'))){
      for(const unit of splitBlock(block)){
        group.append(unit);
        if(!fits()){
          unit.remove();if(!count)group.remove();
          makePage();group=shell(section,count>0);content.append(group);group.append(unit);
          if(!fits())page.style.height='auto';
        }
        count++;
      }
    }
  }
  const signatures=original.querySelector('.signatures');
  if(signatures)add(signatures.cloneNode(true));
  original.remove();
  pages.forEach((p,i)=>{p.querySelector('.page-number').textContent=String(i+1).padStart(2,'0')+' / '+String(pages.length).padStart(2,'0');});
  return pages;
}
