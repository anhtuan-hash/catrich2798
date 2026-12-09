import React,{useEffect,useMemo,useState} from 'react';
import {supabase} from '../../utils/supabase.js';
import {GradebookShell,GradebookHero,ScrollArea} from '../gradebook/shell/GradebookShell.jsx';
import GradebookOverview from '../gradebook/components/GradebookOverview.jsx';
import {normalizeGradebook} from '../../components/gradebook/GradebookMacEngine.jsx';
import {buildAssignedOverview} from '../../utils/gradebookOverview.js';
import {gradeRoundScore,gradeScoreNumber,gradeSemesterAverage} from '../../utils/homeroomGradebookExport.js';
import {semesterProgressSections} from '../../utils/gradebookSemesterMission.js';
import {currentSchoolYear,normalizeSchoolYear} from '../../utils/gradebookAssignmentLifecycle.js';
import {matchGradebookClassToAssignment} from '../../utils/gradebookTeachingAssignments.js';
import {readGradebookHero,normalizeGradebookHero,DEFAULT_GRADEBOOK_HERO} from '../../utils/gradebookHeroCms.js';
import '../gradebook/design-system/tokens.css';
import '../gradebook/design-system/shell.css';
import '../gradebook/design-system/workspace.css';

const demoEmail='demo@accounts.brianenglish.studio';
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-');
export function assignedObserverItems(snapshot,semesterId,year){
  const unique=new Map();
  for(const a of snapshot?.assignments||[]){
    const key=norm(a.className)+'::'+norm(a.subject);
    if(!unique.has(key))unique.set(key,{...a,key});
  }
  return [...unique.values()].sort((a,b)=>a.className.localeCompare(b.className,'vi',{numeric:true})||a.subject.localeCompare(b.subject,'vi')).map(a=>{
    const w=(snapshot?.workspaces||[]).filter(w=>normalizeSchoolYear(w.classProfile?.schoolYear)===year&&matchGradebookClassToAssignment({...w.classProfile,teachingSubject:w.teachingSubject},a))
      .sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
    const base={...a,workspaceId:w?.id||null,students:w?.students||[]};
    if(!w)return base;
    const book=normalizeGradebook(w.learningGradebook,[]);
    const subject=Object.entries(book.subjects).find(([k,v])=>norm(k)===norm(a.subject)||norm(v.name)===norm(a.subject))?.[1];
    return {...base,semester:subject?.semesters?.[semesterId],audit:[]};
  });
}
// First native presentation adapter. Reuses the production Gradebook shell and
// overview calculations, but never mounts the editable engine or its autosave.
export default function DemoNativeGradebook({actor,language='vi',onExit}){
  const vi=language!=='en',tr=(v,e)=>vi?v:e;
  const eligible=actor?.provider==='supabase'&&actor?.role==='teacher'&&String(actor.email||'').toLowerCase()===demoEmail;
  const [snapshot,setSnapshot]=useState(null),[error,setError]=useState(''),[semesterId,setSemesterId]=useState('semester1');
  const [screen,setScreen]=useState('overview'),[selected,setSelected]=useState('');
  const [hero,setHero]=useState(DEFAULT_GRADEBOOK_HERO),[resolved,setResolved]=useState(false);
  useEffect(()=>{
    if(!eligible)return;
    let live=true,sequence=0;
    const load=async()=>{
      const run=++sequence;
      try{
        const {data,error}=await supabase.rpc('av_demo_native_gradebook');
        if(error)throw error;
        if(live&&sequence===run){setSnapshot(data);setError('');}
      }catch{
        if(live&&sequence===run){setSnapshot(null);setError('denied');}
      }
    };
    load();
    const timer=window.setInterval(async()=>{try{const {data,error}=await supabase.rpc('av_admin_observer_read',{p_module:'access'});if(error||data?.allowed!==true){if(live){setSnapshot(null);setError('denied');}}}catch{if(live){setSnapshot(null);setError('denied');}}},60000);
    return()=>{live=false;sequence++;window.clearInterval(timer);};
  },[eligible,actor?.id]);
  useEffect(()=>{
    if(!eligible)return;
    let live=true;
    readGradebookHero().then(result=>{if(live){setHero(normalizeGradebookHero(result.published));setResolved(true);}},()=>{if(live)setResolved(true);});
    return()=>{live=false};
  },[eligible]);
  const year=currentSchoolYear();
  const items=useMemo(()=>assignedObserverItems(snapshot,semesterId,year),[snapshot,semesterId,year]);
  const portfolio=useMemo(()=>buildAssignedOverview(items,gradeRoundScore,gradeScoreNumber,gradeSemesterAverage,semesterProgressSections),[items]);
  const active=portfolio.classes.find(c=>c.key===selected)||portfolio.classes[0];
  const navigate=next=>setScreen(next);
  if(!eligible||error)return <section className="ags-card" role="alert">{tr('Không có quyền quan sát.','Observer access denied.')} <button type="button" onClick={onExit}>{tr('Về chế độ cá nhân','Return to personal mode')}</button></section>;
  if(!snapshot)return <section className="ags-card" role="status">{tr('Đang tải sổ điểm được phân công…','Loading assigned gradebooks…')}</section>;
  return <GradebookShell screen={screen} vi={vi} hasWorkspace={Boolean(active)} onNavigate={navigate}
    hero={<GradebookHero screen={screen} vi={vi} studentCount={screen==='overview'?portfolio.rows.length:active?.data.rows.length||0}
       subject={screen==='overview'?tr('Toàn bộ phân công','All assignments'):active?.subject}
       schoolYear={year} config={hero} resolved={resolved} loadState="loading" hasMedia={hero.backgroundType!=='none'&&Boolean(hero.backgroundUrl)} canEdit={false}>
      <div className="aug-hero-selectors">
        {screen==='overview'?<label><span>{tr('Phạm vi','Scope')}</span><strong>{tr('Toàn bộ lớp được phân công','All assigned classes')} · {items.length}</strong></label>:
        <label><span>{tr('Lớp học','Class')}</span><select value={active?.key||''} onChange={e=>setSelected(e.target.value)}>{items.map(c=><option key={c.key} value={c.key}>{c.className} · {c.subject}</option>)}</select></label>}
        <label><span>{tr('Học kỳ','Semester')}</span><select value={semesterId} onChange={e=>setSemesterId(e.target.value)}><option value="semester1">{tr('Học kỳ I','Semester I')}</option><option value="semester2">{tr('Học kỳ II','Semester II')}</option></select></label>
      </div>
    </GradebookHero>}>
    <ScrollArea screen={screen}>
      <div className="ags-card" role="status">{tr('Quan sát quản trị · Chỉ đọc','Admin observer · Read only')} <button type="button" onClick={onExit}>{tr('Về chế độ cá nhân','Return to personal mode')}</button></div>
      {screen==='overview'?<GradebookOverview portfolio={portfolio} progress={portfolio.progress} sections={portfolio.sections} audit={[]} onNavigate={navigate} onSection={()=>{}} onOpenClass={c=>{setSelected(c.key);setScreen('grades')}}/>:
        ['grades','students','classes'].includes(screen)&&active?<section className="ags-card"><div className="aug-ov-heat-scroll"><table className="aug-ov-heat"><thead><tr><th>{tr('Họ tên','Name')}</th>{screen==='grades'&&['TX1','TX2','TX3','TX4','GK','CK','TB'].map(n=><th key={n}>{n}</th>)}</tr></thead><tbody>{(screen==='grades'?active.data.rows:active.students).map(row=><tr key={row.id}><th>{row.name||row.fullName}</th>{screen==='grades'&&[...row.values,row.average].map((n,i)=><td key={i}>{n==null?'—':n.toFixed(1)}</td>)}</tr>)}</tbody></table></div></section>:
        <section className="ags-card">{tr('Màn hình này chưa được chuyển sang chế độ quan sát gốc.','This screen is not yet migrated to native observer mode.')}</section>}
    </ScrollArea>
  </GradebookShell>;
}
