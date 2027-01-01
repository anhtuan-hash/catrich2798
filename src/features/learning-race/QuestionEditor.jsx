import React,{useState} from 'react';
import {validateQuestions,parseQuestionTSV} from './model.mjs';
const blank=()=>({stem:'',options:['','','',''],correct:0,explanation:''});
export default function QuestionEditor({questions,onApply,onClose,onImport,busy,tr}){
 const [draft,setDraft]=useState(()=>structuredClone(questions)),[index,setIndex]=useState(0),[mode,setMode]=useState('form'),[paste,setPaste]=useState(''),[error,setError]=useState('');
 const q=draft[index]||blank();
 function edit(field,value){setDraft(old=>old.map((x,i)=>i===index?{...x,[field]:value}:x))}
 function replace(qs){setDraft(qs);setIndex(0);setError('');setMode('form')}
 function add(){if(draft.length>=40)return;setDraft(v=>[...v,blank()]);setIndex(draft.length)}
 function remove(){if(draft.length<=1)return;setDraft(v=>v.filter((_,i)=>i!==index));setIndex(Math.max(0,index-1))}
 function apply(){try{onApply(validateQuestions(draft));}catch(e){setError(e.message)}}
 async function importBank(){try{const qs=await onImport();if(qs?.length)replace(qs)}catch(e){setError(e.message)}}
 return <div className="lr-editor" role="region" aria-label={tr('Soạn câu hỏi','Question editor')}>
 <div className="lr-editor-head"><div><h3>{tr('Bộ câu hỏi','Question set')} · {draft.length}/40</h3><p>{tr('Soạn trực tiếp hoặc nhập bảng từ Excel.','Edit directly or paste a spreadsheet.')}</p></div><button onClick={onClose}>{tr('Đóng','Close')}</button></div>
 <div className="lr-actions"><button aria-pressed={mode==='form'} onClick={()=>setMode('form')}>{tr('Soạn trực tiếp','Edit questions')}</button><button aria-pressed={mode==='tsv'} onClick={()=>{setMode('tsv');setPaste('')}}>{tr('Dán từ Excel','Paste spreadsheet')}</button><button aria-pressed={mode==='json'} onClick={()=>{setMode('json');setPaste(JSON.stringify(draft,null,2))}}>JSON</button><button disabled={busy} onClick={importBank}>{tr('Ngân hàng cá nhân','My approved questions')}</button></div>
 {mode==='form'?<><div className="lr-question-nav">{draft.map((item,i)=><button key={i} className={i===index?'lr-primary':''} aria-label={tr('Câu','Question')+' '+(i+1)} aria-pressed={i===index} onClick={()=>setIndex(i)}>{i+1}</button>)}<button disabled={draft.length>=40} onClick={add}>+</button></div>
 <label className="lr-field">{tr('Nội dung câu hỏi','Question')}<textarea rows={3} value={q.stem} onChange={e=>edit('stem',e.target.value)}/></label>
 <div className="lr-editor-options">{q.options.map((o,i)=><label key={i} className={i===q.correct?'lr-answer-edit lr-answer-key':'lr-answer-edit'}><input type="radio" name="race-correct" aria-label={tr('Đáp án đúng','Correct answer')+' '+ 'ABCD'[i]} checked={q.correct===i} onChange={()=>edit('correct',i)}/><b>{'ABCD'[i]}</b><input type="text" aria-label={tr('Lựa chọn','Option')+' '+'ABCD'[i]} value={o} onChange={e=>edit('options',q.options.map((v,j)=>j===i?e.target.value:v))}/></label>)}</div>
 <label className="lr-field">{tr('Giải thích đáp án (tuỳ chọn)','Explanation (optional)')}<textarea rows={2} value={q.explanation||''} onChange={e=>edit('explanation',e.target.value)}/></label>
 <button disabled={draft.length<=1} onClick={remove}>{tr('Xóa câu này','Remove this question')}</button></>:<><p>{mode==='tsv'?tr('Các cột: Câu hỏi | A | B | C | D | Đáp án A–D | Giải thích (tuỳ chọn). Dán các ô đã sao chép.','Columns: Question | A | B | C | D | Correct A–D | Explanation (optional). Paste copied cells.'):tr('Nhập một mảng câu hỏi JSON.','Paste a question array as JSON.')}</p><textarea rows={8} value={paste} onChange={e=>setPaste(e.target.value)}/><button onClick={()=>{try{replace(mode==='tsv'?parseQuestionTSV(paste):validateQuestions(JSON.parse(paste)))}catch(e){setError(e.message)}}}>{tr('Kiểm tra và nhập','Validate and import')}</button></>}
 {error&&<p role="alert" className="lr-error">{error}</p>}<button className="lr-primary" onClick={apply}>{tr('Áp dụng bộ câu hỏi','Apply question set')}</button>
 </div>
}
