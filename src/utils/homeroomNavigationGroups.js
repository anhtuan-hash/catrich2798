export const HOMEROOM_GROUPS = Object.freeze([
  { key:'overview', tabs:['overview'], labelVi:'Tổng quan', label:'Overview' },
  { key:'management', tabs:['classes','students','studentRecords'], labelVi:'Quản lý lớp', label:'Class management' },
  { key:'tracking', tabs:['attendance','conduct'], labelVi:'Theo dõi học sinh', label:'Student tracking' },
  { key:'admin', tabs:['safety'], labelVi:'Quản trị', label:'Administration' },
]);
export function groupHomeroomTabs(availableTabs) {
  return HOMEROOM_GROUPS.map(group=>({...group, items:group.tabs.map(key=>availableTabs.find(tab=>tab.key===key)).filter(Boolean)})).filter(group=>group.items.length);
}
