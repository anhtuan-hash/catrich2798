import { assessmentText } from './assessmentBilingual.js';
import { LEGACY_SITE_EN } from './legacySiteTranslations.js';
import { GALLERY_CREATOR_EN } from './galleryCreatorTranslations.js';
import { JUDGING_UI_EN } from './judgingTranslations.js';

const WEEKLY_DAILY_EN = Object.freeze({
  "Nhập lại dữ liệu đã xuất của đúng bài đang chọn. Bản ghi nhập không thay thế bài nộp xác thực hoặc ảnh minh chứng.": "Re-import exported data for the selected lesson. Imported records do not replace verified submissions or evidence.",
  "Chọn file CSV": "Choose CSV file",
  "Xác nhận import": "Confirm import",
  "Kho dữ liệu Import CSV": "CSV import archive",
  "bản ghi nhập lại": "imported records",
  "Phân tích &amp; tiến độ": "Analytics & progress",
  "Phân tích & tiến độ": "Analytics & progress",
  "Tiến độ nộp bài trong tuần": "Weekly submission progress",
  "Theo ngày học · số bài nộp / sĩ số được giao": "By study day · submissions / assigned students",
  "Tỷ lệ nộp trên thiết bị đã mở": "Submission rate among devices that opened the lesson",
  "Bài và bộ lọc đang chọn": "Selected lesson and filters",
  "Đã nộp:": "Submitted:",
  "Chưa nộp:": "Not submitted:",
  "Dữ liệu bị giới hạn; số liệu phản ánh phần đã tải.": "Data is limited; figures reflect the loaded records.",
  "Bộ lọc dữ liệu": "Data filters",
  "Phân tích và tiến độ": "Analytics and progress",
  "Tỷ lệ nộp từng ngày trong tuần": "Daily submission rates for the week",
  "Chưa có dữ liệu": "No data available",
  "Đang tải thống kê tuần…": "Loading weekly statistics…",
  "Chưa có dữ liệu tuần.": "No weekly data available.",
  "Chưa có lượt mở": "No recorded opens",
  "Chưa nộp": "Not submitted",
  'Xác nhận đã theo dõi':'Confirm viewed',
  'Đã theo dõi':'Viewed',
  'Nộp bài ngay':'Submit now',
  'Chưa chấm':'Not graded',
  "Nộp sớm":"Submit early",
  "Nộp bài sớm":"Early submission",
  "Nhập mật khẩu do giáo viên cung cấp.":"Enter the password provided by your teacher.",
  "Mật khẩu":"Password",
  "Hủy":"Cancel",
  "Xác nhận":"Confirm",
  "Được phép nộp sớm":"Early submission allowed",
  "Bài tập tiếng Anh hằng tuần":"Weekly English practice",
  "Hướng dẫn làm bài":"Practice instructions",
  "Thời lượng khuyến nghị":"Recommended duration",
  "Tiến độ bài tập":"Lesson progress",
  "Hình thức":"Format",
  "Bài tập thực hành":"Practice exercise",
  "Số lượng":"Quantity",
  "Theo nội dung bài":"Depends on lesson",
  "Điều kiện nộp":"Submission requirement",
  "Tối thiểu 20 phút":"At least 20 minutes",
  "Xác nhận thông tin để bắt đầu làm bài":"Confirm details to start",
  "Không cần đăng nhập tài khoản.":"No account login required.",
  'Đang khôi phục tiến độ…':'Restoring progress…',
  'Luyện tập':'Practice',
  'tiếng Anh':'English',
  'Thống kê tuần':'Weekly statistics',
  'Tiến độ · Điểm trung bình':'Progress · Average score',
  'Bài nộp học sinh':'Student submissions',
  'Điểm · Minh chứng · CSV':'Scores · Evidence · CSV',
  'Chọn bài để xem kết quả chi tiết':'Select a lesson to view detailed results',
  'Điểm /10':'Score /10',
  'Đã nộp trên máy':'Submitted on device',
  'Đã nộp (máy này)':'Submitted (device)',
  'Tìm bài luyện tập':'Search lessons',
  'Bài sắp mở: ':'Next: ',
  'Import nhanh · Không giới hạn':'Quick import · Unlimited files',
  'Kéo thả toàn bộ file HTML vào đây':'Drag all HTML files here',
  'Không giới hạn số file':'No file-count limit',
  "Thiết lập 5 ngày học":"Set up five study days",
  "Quản lí bài tập":"Manage lessons",
  "Công bố · Ẩn · Lưu trữ":"Publish · Hide · Archive",
  "Thống kê & báo cáo":"Statistics & reports",
  "Tiến độ · Kết quả · Xuất file":"Progress · Results · Export",
  "Tổng bài đã công bố":"Total published lessons",
  "Toàn hệ thống":"All grades and terms",
  "Lượt nộp bài":"Submissions",
  "Tuần đang chọn":"Selected week",
  "Tỉ lệ hoàn thành":"Completion rate",
  "Tiến độ tuần":"Weekly progress",
  "Xem lịch tuần":"View weekly schedule",
  "Công bố tuần này":"Publish this week",
  "Đã công bố đủ 5 bài.":"All five lessons are published.",
  "Cần đủ 5 bản nháp để công bố cả tuần.":"Five draft lessons are required to publish the week.",
  "Xuất CSV":"Export CSV",
  "Tiến độ chi tiết":"Detailed progress",
  "Kéo thả tối đa 50 file HTML vào đây":"Drag up to 50 HTML files here",
  "Chọn file từ máy tính":"Choose files from your computer",
  "✓ Nhận diện thông minh":"✓ Smart detection",
  "✓ Tạo metadata tự động":"✓ Automatic metadata",
  "✓ Kiểm tra trùng và hợp lệ":"✓ Duplicate and validity checks",
  "Chưa có bài trong tuần này.":"No lessons this week.",
  "TRANG CHỦ / WEEKLY PRACTICE STUDIO":"HOME / WEEKLY PRACTICE STUDIO",
  "← Trở về trang chủ":"← Back to Home",
  "Giao bài":"Assign lessons",
  "theo tuần":"by week",
  "Thiết lập giao bài":"Set up weekly lessons",
  "05 bài · độc lập từng ngày":"05 lessons · independent daily submissions",
  "Mở từng ngày từ thứ Hai đến thứ Sáu":"Open one lesson per day from Monday to Friday",
  "Lịch bài tập trong tuần":"Weekly lesson schedule",
  "Google Drive · tối thiểu 20 phút/bài · kết quả độc lập":"Google Drive · at least 20 minutes per lesson · independent results",
  "Tỉ lệ nộp bài":"Submission rate",
  "Lượt bắt đầu":"Started attempts",
  "Bài trong tuần":"Lessons this week",
  "Tiến độ theo ngày":"Daily progress",
  "Đang tải thống kê…":"Loading statistics…",
  "Chưa có bài để thống kê.":"No lessons available for statistics.",
  "Thư viện tuần":"Weekly library",
  "Chức năng Weekly Practice":"Weekly Practice features",
  "Chọn công cụ":"Select a tool",
  "Làm mới thống kê":"Refresh statistics",
  "Tỉ lệ nộp bài mỗi ngày":"Daily submission rates",
  "Import nhanh":"Quick import",
  "Tối đa 50 file HTML":"Up to 50 HTML files",
  "Lịch học từng ngày":"Daily lesson schedule",
  "Kết quả và thư viện":"Results and library",
  "Đã công bố":"Published",
  "Nháp":"Draft",
  "Chọn file HTML":"Select an HTML file",
  "Điểm trung bình":"Average score",
  "Giao bài tuần này":"Assign this week",
  "Xem tất cả →":"View all →",
  'Xóa tất cả bài đã công bố':'Delete all published lessons',
  'Toàn bộ khối, học kỳ và tuần. Không phụ thuộc bộ lọc. Bảo toàn kết quả học sinh.':'All grades, terms and weeks, regardless of filters. Student results are preserved.',
  "Xóa sạch bài đã công bố":"Clear published lessons",
  "Bảo toàn kết quả và phiên làm bài đã ghi nhận.":"Preserve recorded results and attempts.",
  "Phạm vi":"Scope",
  "Khối, học kỳ và tuần đang chọn":"Selected grade, term and week",
  "Toàn bộ khối đang chọn":"Entire selected grade",
  "Tất cả khối và học kỳ":"All grades and terms",
  "Import nhanh · 50 file":"Quick import · 50 files",
  "Giao 5 bài theo tuần":"Assign five lessons",
  "Quản lí và thống kê":"Manage and statistics",
  "Kéo thả nhiều file từ Finder vào đây":"Drag multiple files from Finder here",
  "Tự nhận diện khối, học kỳ, tuần, ngày học và lịch mở.":"Automatically detect grade, term, week, day and release date.",
  "Theo ngày trong tên file":"Use date in filename",
  "Lưu bản nháp":"Save draft",
  "Tự nhận diện giao thức HTML":"Detect HTML integration automatically",
  "Thu điểm và câu trả lời":"Collect scores and answers",
  "Xác nhận hoàn thành":"Confirm completion",
  "Thu kết quả":"Result collection",
  "Ngày học":"Lesson date",
  "Chưa thấy bridge":"Bridge not detected",
  "Xóa danh sách":"Clear list",
  "Trạng thái":"Status",
  "Công bố":"Publish",
  "HK":"Term",
  'Mở từng ngày từ thứ Hai đến thứ Sáu (giờ Việt Nam)':'Open each day from Monday to Friday (Vietnam time)',
  'Mỗi ngày có tiến độ, điểm và bài nộp độc lập.':'Each day has independent progress, score and submission.',
  'Quản lí bài hiện có':'Manage existing lessons',
  'Giao bài theo tuần':'Assign weekly lessons',
  'Kiểu thu kết quả':'Result collection mode',
  'Xác nhận hoàn thành (HTML bất kỳ)':'Completion confirmation (any HTML)',
  'Thu điểm và câu trả lời (HTML tích hợp)':'Collect scores and answers (integrated HTML)',
  'Mỗi ngày có tiến độ và bài nộp độc lập; điểm số tùy kiểu thu kết quả.':'Each day has independent progress and submission; scores depend on the collection mode.',
  'Mã học sinh':'Student code',
  'Thống kê tuần':'Weekly statistics',
  'Xem thống kê 5 ngày':'View five-day statistics',
  'Lưu trữ':'Archive',
  'Tải lên và công bố 5 bài':'Upload and publish five lessons',
  'Hoàn thành tất cả câu hỏi trước':'Complete all questions first',
  'Chưa công bố':'Not published',
  'Đã nộp':'Submitted',
  'Thứ Hai':'Monday','Thứ Ba':'Tuesday','Thứ Tư':'Wednesday','Thứ Năm':'Thursday','Thứ Sáu':'Friday',
});

const COUNT_TERMS = Object.freeze({
  'học sinh':'students', 'giáo viên':'teachers', 'lớp':'classes',
  'hoạt động':'activities', 'yêu cầu':'requests', 'sự kiện':'events',
  'nhiệm vụ':'tasks', 'câu hỏi':'questions', 'bài kiểm tra':'assessments',
});

// Strictly anchored status strings. Captured names, file paths, class names and
// counts are reused unchanged; unknown user-authored text is never translated.
const DYNAMIC_UI = [
  [/^Đã nhận diện (\d+) câu hỏi( và 1 chùm ngữ liệu)?\. Hãy kiểm tra bản xem trước rồi lưu\.$/, m => 'Detected '+m[1]+' questions'+(m[2]?' and 1 shared passage':'')+'. Review before saving.'],
  [/^Đã lưu: (\d+) câu mới · (\d+) câu đã có( · 1 đề thi)?( · 1 chùm bài)?\.$/, m => 'Saved: '+m[1]+' new questions · '+m[2]+' existing questions'+(m[3]?' · 1 test':'')+(m[4]?' · 1 question set':'')+'.'],
  [/^Bản ráp hiện còn (\d+) lỗi bắt buộc\. Chưa thể lưu đề\.$/, m => 'The assembled test has '+m[1]+' critical errors and cannot be saved.'],
  [/^Đã tạo đề (\d+) câu từ ma trận “(.+)”, không gọi AI và không phát sinh phí AI\.$/, m => 'Created a '+m[1]+'-question test using blueprint “'+m[2]+'” with no AI calls or fees.'],
  [/^Chưa thể phát hành: còn (\d+) lỗi bắt buộc trong Quality Audit\.$/, m => 'Cannot publish: '+m[1]+' critical Quality Audit errors remain.'],
  [/^Đã phát hành đề sau khi Quality Audit đạt yêu cầu\. Còn (\d+) cảnh báo tham khảo\.$/, m => 'Test published after passing Quality Audit. '+m[1]+' advisory warnings remain.'],
  [/^Đã xuất Word (bản giáo viên|bản học sinh)\.$/, m => 'Exported the '+(m[1]==='bản giáo viên'?'teacher':'student')+' Word version.'],
  [/^Đã tạo (\d+) mã đề: (.+)\. Câu hỏi gốc không bị nhân bản\.$/, m => 'Created '+m[1]+' test codes: '+m[2]+'. Original questions were not duplicated.'],
  [/^Kiểm tra kết nối thất bại: (.+)$/, m => 'Connection check failed: '+m[1]],
  [/^Đã tạo lớp (.+)\. Hãy nhập danh sách học sinh để bắt đầu\.$/, m => 'Created class '+m[1]+'. Import the student roster to begin.'],
  [/^Đã mở Sổ điểm lớp (.+) · (.+)\.$/, m => 'Opened Gradebook for class '+m[1]+' · '+m[2]+'.'],
  [/^Đã khởi tạo Sổ điểm (.+) · (.+) từ phân công TTCM\.$/, m => 'Created Gradebook '+m[1]+' · '+m[2]+' from department assignments.'],
  [/^Đã nhập (\d+) mục vào lịch làm việc dùng chung\.$/, m => 'Imported '+m[1]+' entries into the shared work schedule.'],
  [/^Đã nhận diện và đồng bộ (\d+) hoạt động vào lịch chung toàn hệ thống\.$/, m => 'Detected and synced '+m[1]+' activities to the shared calendar.'],
  [/^(\d+) hoạt động mới từ file (.+)$/, m => m[1]+' new activities from file '+m[2]],
  [/^(\d+) ngày trước$/, m => m[1]+' days ago'],
  [/^Còn (\d+) ngày$/, m => m[1]+' days left'],
  [/^Còn (\d+) giờ$/, m => m[1]+' hours left'],
  [/^(\d+) đang làm việc$/, m => m[1]+' active staff'],
  [/^(\d+) việc trễ hạn$/, m => m[1]+' overdue tasks'],
  [/^(\d+) hồ sơ chưa nộp$/, m => m[1]+' pending documents'],
  [/^(\d+) chưa gửi$/, m => m[1]+' not submitted'],
  [/^(\d+) đã duyệt$/, m => m[1]+' approved'],
  [/^(\d+) báo cáo cần sửa$/, m => m[1]+' reports require revision'],
  [/^Còn (\d+) mục bắt buộc cần hoàn thiện\.$/, m => m[1]+' required items remain incomplete.'],
  [/^Đã ghi nhận vi phạm và trừ (\d+) điểm rèn luyện\.$/, m => 'Violation recorded and '+m[1]+' conduct points deducted.'],
  [/^Đã cộng (\d+) điểm rèn luyện cho (.+)\.$/, m => 'Added '+m[1]+' conduct points for '+m[2]+'.'],
  [/^Đã thêm (.+) vào lớp (.+)\.$/, m => 'Added '+m[1]+' to class '+m[2]+'.'],
  [/^Đã hủy buổi học (.+) ngày (.+)\.$/, m => 'Canceled class session '+m[1]+' on '+m[2]+'.'],
  [/^Đã xử lý (\d+) học sinh từ (.+)\. Danh sách hiện có được giữ nguyên nếu không xuất hiện trong tệp\.$/, m => 'Processed '+m[1]+' students from '+m[2]+'. Existing students not in the file were preserved.'],
  [/^Đang xem ô điểm còn thiếu của (.+)\.$/, m => 'Viewing missing scores for '+m[1]+'.'],
];

// Translate only a known interface label, never arbitrary text or user data.
// Returning null tells the caller to preserve the original content untouched.
export function lookupLegacyUiEnglish(source) {
  if (!source || typeof source !== 'string') return null;
  if (Object.hasOwn(WEEKLY_DAILY_EN, source)) return WEEKLY_DAILY_EN[source];
  if (Object.hasOwn(JUDGING_UI_EN, source)) return JUDGING_UI_EN[source];
  if (Object.hasOwn(LEGACY_SITE_EN, source)) return LEGACY_SITE_EN[source];
  if (Object.hasOwn(GALLERY_CREATOR_EN, source)) return GALLERY_CREATOR_EN[source];
  // JSX source contains HTML entities; browser DOM exposes decoded text.
  // Do not decode via innerHTML: this is a pure, safe string lookup.
  if (source.includes('&') && !source.includes('&amp;')) {
    const encoded = source.replaceAll('&', '&amp;');
    if (Object.hasOwn(LEGACY_SITE_EN, encoded)) {
      return LEGACY_SITE_EN[encoded].replaceAll('&amp;', '&');
    }
  }
  const assessment = assessmentText(source, 'en');
  if (assessment !== source) return assessment;
  const count = /^(\d{1,6})\s+(học sinh|giáo viên|lớp|hoạt động|yêu cầu|sự kiện|nhiệm vụ|câu hỏi|bài kiểm tra)$/.exec(source);
  if (count) return count[1] + ' ' + COUNT_TERMS[count[2]];
  for (const [pattern, translate] of DYNAMIC_UI) {
    const match = pattern.exec(source);
    if (match) return translate(match);
  }
  return null;
}

export function translateLegacyUi(source, language='vi') {
  if (language !== 'en' || typeof source !== 'string') return source;
  return lookupLegacyUiEnglish(source) ?? source;
}
