import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

// This historical test path now verifies the approved Huế Digital Gallery layout.
// Check presentation contracts and preservation of existing application handlers.
const source = await readFile(new URL('../src/components/GlobalTtcmNavigationTab.jsx', import.meta.url), 'utf8');
const css = await readFile(new URL('../src/components/TtcmDigitalGallery.css', import.meta.url), 'utf8');
const feed = source.slice(source.indexOf('<div className="ttcm-gallery"'), source.indexOf(") : workspaceView === 'schedule'"));
let count = 0;
function check(condition, description) { assert.ok(condition, description); console.log(`[PASS] ${description}`); count++; }
check(feed.length > 1000, 'the gallery is the real feed view');
check(source.includes("import './TtcmDigitalGallery.css'"), 'loads gallery-only styles');
check(source.includes('className="ttcm-app-hero"') && source.includes('className="ttcm-app-metrics"'), 'keeps existing TTCM hero and live metrics');
check(source.includes('className="ttcm-app-art"') && source.includes('10-phu-van-lau.webp'), 'keeps approved original hero art');
check(feed.includes('visibleFeedItems.map(item') && feed.includes('item.title'), 'timeline renders actual filtered items and titles');
check(feed.includes('onClick={() => { setGalleryExpandedId') && feed.includes('openItem(item)'), 'selecting a message uses existing read/selection handler');
check(feed.includes('value={feedQuery}') && feed.includes('setFeedQuery(event.target.value)'), 'search remains functional');
check(feed.includes('value={feedSort}') && feed.includes('setFeedSort(event.target.value)'), 'sort remains functional');
check(feed.includes('value={filter}') && ['all','unread','action','due','done'].every(x => feed.includes(`['${x}',`)), 'all existing filters remain available');
check(feed.includes('onClick={markAllRead}') && feed.includes('setFeedExpanded'), 'preserves mark-all and show-all actions');
check(feed.includes('aria-pressed={active}') && feed.includes('type="button"'), 'native accessible navigation buttons');
check(feed.includes('aria-expanded={galleryExpandedId') && feed.includes('hidden={galleryExpandedId'), 'full message is disclosed on demand');
check(feed.includes('selectedItem.description') && feed.includes('selectedItem.title'), 'uses the actual unabridged description and title');
check(feed.includes('formatReaderTimestamp') && feed.includes('dueLabel(selectedItem.due_at)'), 'keeps actual timestamps and deadlines');
check(source.includes('function galleryItemStatus') && source.includes('isOverdueItem(item)'), 'uses real status predicates');
check(feed.includes('selectedAttachments.map') && feed.includes('attachment.name'), 'every actual attachment is represented');
check(feed.includes('downloadAllAttachments(selectedItem)') && feed.includes('downloadAttachment(selectedItem, attachment)'), 'existing ZIP and individual download handlers');
check(feed.includes('previewAttachment(selectedItem, attachment)') && feed.includes('editAttachment(selectedItem, attachment)'), 'existing file preview and edit handlers');
check(feed.includes('canManageSelected ? <button') && source.includes('manager && (selectedItem.created_by === currentUser?.id || selectedItem.owner_id === currentUser?.id)'), 'file/content management is permission-gated');
check(feed.includes('deleteCommunication(selectedItem)') && feed.includes('beginEdit(selectedItem)'), 'existing delete and edit handlers');
check(feed.includes('setResponseViewerItem(selectedItem)') && feed.includes('loadResponses()'), 'existing response viewer');
check(feed.includes('canActOnSelected') && feed.includes('acknowledge(selectedItem)') && feed.includes('beginResponse(selectedItem)'), 'teacher action and acknowledgement preserved');
check(feed.includes('selectedUnread') && feed.includes('markRead(selectedItem.id)'), 'keeps explicit read action');
check(feed.includes('counts.due') && feed.includes('departmentTeachers.length') && feed.includes('totalTeacherFiles'), 'dock counts use actual runtime values');
check(feed.includes("setWorkspaceView('schedule')") && feed.includes("setWorkspaceView('personnel')") && feed.includes("setWorkspaceView('history')"), 'dock opens actual destination tabs');
check(feed.includes('upcomingItems.slice(1)') && feed.includes('recentTeacherFiles.slice(1)'), 'preserves direct access to remaining recent entries');
check(feed.includes('departmentTeachers.slice(0, 4)') && feed.includes('person.name'), 'member initials reflect actual people');
check(source.includes('GlobalWorkScheduleCompatibleCenter') && source.includes('PersonnelLookup') && source.includes('ttcm-history-view'), 'other workspace routes stay intact');
check(css.includes("grid-template-areas: 'inbox reader' 'inbox dock'"), 'approved desktop layout');
check(css.includes("grid-template-areas: 'inbox' 'reader' 'dock'"), 'single-column mobile layout');
check(css.includes('overflow-x: auto') && css.includes('scroll-snap-type: x proximity'), 'all books remain reachable in scrollable shelf');
check(css.includes(':focus-visible') && css.includes('prefers-reduced-motion'), 'visible focus and reduced-motion support');
check(css.includes('.ttcm-gallery-fulltext[hidden]'), 'closed message content is visually and semantically hidden');
check(!css.includes('.ttcm-app-hero') && !css.includes('.brian-nav') && !css.includes('app-footer'), 'gallery stylesheet does not alter hero/header/footer');
for (const name of ['lacquer-notebook.webp', 'book-covers.webp']) {
  const bytes = await readFile(new URL(`../public/assets/hue-editorial/ttcm-gallery/${name}`, import.meta.url));
  check(bytes.subarray(0,4).toString() === 'RIFF' && bytes.subarray(8,12).toString() === 'WEBP' && bytes.length < 500_000, `${name} is optimized WebP artwork`);
}
console.log(`\nHuế Digital Gallery presentation contracts: ${count} passed.`);
