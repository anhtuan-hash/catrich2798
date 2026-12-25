(() => {
  'use strict';
  if (location.origin !== 'https://cm.pek.edu.vn' || !location.pathname.startsWith('/vi/thoikhoabieu/')) return;
  const win = document.getElementById('tkbpgFrame')?.contentWindow || window;
  const doc = win.document;
  if (document.getElementById('brian-sync-panel')) return;
  const configs = {
    teacher: {select:'cbo_giaovien',week:'cbo_tkb_tc',key:'gvid',weekKey:'tkbid',load:'loadTKB_GV',table:'printTable',region:'divMyText',tab:'#giaovien'},
    class: {select:'cbo_lop',week:'cbo_tkbhs',key:'lopid',weekKey:'tkbidhs',load:'loadTKB_HS',table:'printTableHS',region:'divMyTextHS',tab:'#hocsinh'}
  };
  const get = id => doc.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r,ms));
  const options = id => [...(get(id)?.options || [])].filter(o => !o.disabled && o.value && o.value !== '0' && o.value !== '-1' && o.text.trim()).map(o=>({id:String(o.value),name:o.text.trim()}));
  const weeks = options(configs.teacher.week);
  if (!weeks.length || typeof win.loadTKB_GV !== 'function' || typeof win.loadTKB_HS !== 'function') {
    alert('Chưa tải xong VietSchool hoặc cấu trúc trang đã đổi. Hãy chờ trang tải và thử lại.'); return;
  }
  const host = document.createElement('div');
  host.id = 'brian-sync-panel';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
  document.body.append(host);
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `<style>
  *{box-sizing:border-box} :host{font-family:system-ui,Arial,sans-serif;color:#17231f;font-size:14px}
  .overlay{height:100%;display:grid;place-items:center;padding:12px;background:#10251ec9}
  .panel{width:min(540px,100%);max-height:95vh;overflow:auto;background:#fbfcfa;border-radius:24px;padding:26px;box-shadow:0 18px 80px #0005}
  header{display:flex;justify-content:space-between;align-items:start} h1{font-size:30px;letter-spacing:-1.4px;margin:0} p{margin:7px 0 14px;color:#576861}
  label{display:block;font-weight:650;margin:12px 0 6px} select,button{font:inherit}
  select{width:100%;padding:11px;border:1px solid #cddbd3;border-radius:10px;background:white;color:#17231f}
  .scope{display:grid;grid-template-columns:1fr 1fr;gap:10px}.scope label{border:1px solid #dbe5df;background:#fff;padding:12px;border-radius:12px;margin:4px 0;font-weight:550}
  button{padding:11px 15px;border:1px solid #cfdad3;border-radius:10px;color:#17231f;background:#fff;cursor:pointer;font-weight:650}button:disabled{opacity:.45;cursor:not-allowed}.primary{background:#176049;border-color:#176049;color:white;flex:1}.actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
  progress{width:100%;height:9px;accent-color:#176049} .status{background:#eef4ef;padding:12px;border-radius:10px;margin-top:12px;min-height:48px;white-space:pre-wrap;overflow-wrap:anywhere}.meta{font-size:12px;color:#687870}
  .download{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.close{font-size:18px;padding:4px 10px} @media(max-width:360px){.panel{padding:16px}.scope{grid-template-columns:1fr}}
  </style><div class="overlay"><section class="panel" role="dialog" aria-modal="true" aria-labelledby="bs-title"><header><div><h1 id="bs-title">Brian Sync</h1><p>PEK · Xuất thời khóa biểu</p></div><button class="close" aria-label="Đóng">×</button></header>
  <label for="week">Phiên bản thời khóa biểu</label><select id="week"></select>
  <div class="scope"><label><input type="checkbox" id="teacher" checked> Giáo viên</label><label><input type="checkbox" id="class" checked> Lớp học</label></div>
  <p class="meta">Đọc lần lượt từng bảng, nghỉ giữa các yêu cầu. Dữ liệu chỉ tải về máy, không gửi tới Brian.</p>
  <div class="actions"><button class="primary" id="start">Xuất toàn bộ TKB</button><button id="stop" disabled>Dừng</button></div>
  <div class="status" role="status" aria-live="polite">Sẵn sàng.</div><progress max="1" value="0" aria-label="Tiến độ"></progress>
  <div class="download"><button id="json" disabled>JSON</button><button id="csv" disabled>CSV / Excel</button><button id="xls" disabled>Excel (.xlsx)</button></div>
  </section></div>`;
  const q = s => root.querySelector(s);
  const status = msg => {q('.status').textContent=msg;};
  const weekSelect = q('#week');
  for (const week of weeks) {const o=document.createElement('option'); o.value=week.id; o.textContent=week.name; weekSelect.append(o);}
  weekSelect.value = get(configs.teacher.week).value || weeks[0].id;
  let running=false, stop=false, result=null, blocked=false;
  const abortIfStopped = ()=>{if(stop) throw new Error('Đã dừng theo yêu cầu.');};
  const waitFor = async (fn, timeout=16000) => {
    const start=Date.now(); while(Date.now()-start<timeout) {abortIfStopped(); const value=fn(); if(value) return value; await sleep(100);}
    throw new Error('Quá thời gian chờ máy chủ; không sử dụng bảng cũ.');
  };
  function gridOf(table) {
    const grid=[];
    [...table.rows].forEach((row,r)=>{grid[r]??=[];let c=0;
      [...row.cells].forEach(cell=>{while(grid[r][c]!==undefined)c++;
        const value=cell.textContent.trim();
        for(let i=0;i<cell.rowSpan;i++){grid[r+i]??=[];for(let j=0;j<cell.colSpan;j++)grid[r+i][c+j]=value;}
        c+=cell.colSpan;
      });
    });
    if(grid.length!==11 || grid.some(row=>row.length!==8)) throw new Error('Kích thước bảng khác cấu trúc đã kiểm chứng (11×8).');
    const expected=['Buổi','Tiết','Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7'];
    if(expected.some((x,i)=>grid[0][i]!==x))throw new Error('Cột thời khóa biểu không khớp.');
    for(let i=1;i<11;i++) if(grid[i][0] !== (i<=5?'S':'C') || grid[i][1]!==String((i-1)%5+1))throw new Error('Buổi/tiết không khớp.');
    return grid;
  }
  async function fetchGrid(cfg,entity,week) {
    await waitFor(()=>!win.jQuery||win.jQuery.active===0);
    const old = get(cfg.table);
    const region = get(cfg.region);
    if(!region) throw new Error('Không thấy vùng hiển thị TKB.');
    const select=get(cfg.select), weekEl=get(cfg.week);
    select.value=entity.id; weekEl.value=week.id;
    if(select.value!==entity.id || weekEl.value!==week.id)throw new Error('Lựa chọn không hợp lệ.');
    // Update Select2 display without running its standard change handler.
    if(win.jQuery) {win.jQuery(select).trigger('change.select2');win.jQuery(weekEl).trigger('change.select2');}
    win[cfg.key]=entity.id;win[cfg.weekKey]=week.id;
    win[cfg.load]();
    const fresh = await waitFor(()=>{const t=get(cfg.table);return t&&t!==old&&region.contains(t)&&t.rows.length===11?t:null;});
    if(String(win[cfg.key])!==entity.id || String(win[cfg.weekKey])!==week.id)throw new Error('Lựa chọn đã bị thay đổi trong khi tải.');
    return gridOf(fresh);
  }
  function recordsOf(kind,entity,week,grid) {
    return grid.slice(1).flatMap(row=>row.slice(2).map((raw,i)=>({kind,entityId:entity.id,entityName:entity.name,weekId:week.id,weekLabel:week.name,day:i+2,session:row[0],period:Number(row[1]),raw,empty:raw===''||raw==='-'})));
  }
  const download=(name,content,type)=>{const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  const csvCell=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,m=>"'"+m).replace(/"/g,'""')+'"';
  const columns=['kind','entityId','entityName','weekId','weekLabel','day','session','period','raw','empty'];
  const csvLines = d => [columns,...d.records.map(r=>columns.map(c=>r[c]))].map(row=>row.map(csvCell).join(',')).join('\r\n');
  function downloadState(){for(const id of ['json','csv','xls'])q('#'+id).disabled=!result||!result.records.length||running;}
  q('.close').onclick=()=>{if(running){status('Hãy dừng và chờ yêu cầu hiện tại hoàn tất trước khi đóng.');return;}host.remove();};
  q('#stop').onclick=()=>{stop=true;status('Đang dừng…');};
  q('#json').onclick=()=>download('PEK_TKB_'+result.week.id+(result.complete?'':'_partial')+'.json',JSON.stringify(result,null,2),'application/json');
  q('#csv').onclick=()=>download('PEK_TKB_'+result.week.id+(result.complete?'':'_partial')+'.csv','\uFEFF'+csvLines(result),'text/csv;charset=utf-8');
  q('#xls').onclick=()=>download('PEK_TKB_'+result.week.id+(result.complete?'':'_partial')+'.xlsx',window.brianSyncWorkbook(result),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  q('#start').onclick=async()=>{
    if(running||blocked)return;
    const kinds=Object.keys(configs).filter(k=>q('#'+k).checked);
    const week=weeks.find(w=>w.id===weekSelect.value);
    if(!kinds.length||!week){status('Chọn tuần và ít nhất một phạm vi.');return;}
    running=true;stop=false;result=null;q('#start').disabled=true;q('#stop').disabled=false;
    weekSelect.disabled=true; kinds.concat(Object.keys(configs)).forEach(k=>q('#'+k).disabled=true);downloadState();
    const records=[],entities=[],errors=[],expected=[];
    try{
      for(const kind of kinds) {
        const cfg=configs[kind]; status('Đang đọc danh sách '+(kind==='teacher'?'giáo viên':'lớp')+'…');
        doc.querySelector('a[href="'+cfg.tab+'"]')?.click();
        const list = await waitFor(()=>{const o=options(cfg.select);return o.length?o:null;});
        const matchedWeek=options(cfg.week).find(w=>w.id===week.id&&w.name===week.name);
        if(!matchedWeek)throw new Error('Tuần giữa hai tab không khớp.');
        for(const e of list) expected.push({kind,...e});
      }
      q('progress').max=expected.length;q('progress').value=0;
      for(const item of expected) {
        abortIfStopped(); const cfg=configs[item.kind];
        status(`Đang tải ${entities.length+1}/${expected.length}: ${item.name}`);
        const grid=await fetchGrid(cfg,item,week);
        records.push(...recordsOf(item.kind,item,week,grid));
        entities.push({kind:item.kind,id:item.id,name:item.name});
        q('progress').value=entities.length;
        await sleep(800);
      }
    }catch(error){errors.push(String(error.message||error));}
    finally{
      result={schema:'brian.pek.timetable.v1',source:'https://cm.pek.edu.vn/vi/thoikhoabieu/?id=3',exportedAt:new Date().toISOString(),week,scope:kinds,expected,entities,records,errors,complete:errors.length===0&&entities.length===expected.length&&expected.length>0};
      running=false;blocked=!result.complete;q('#start').disabled=blocked;q('#stop').disabled=true;weekSelect.disabled=false;Object.keys(configs).forEach(k=>q('#'+k).disabled=false);downloadState();
      status(result.complete?`Hoàn tất: ${entities.length} bảng, ${records.length} ô. Chọn định dạng để tải về.`:`Chưa hoàn tất: ${entities.length}/${expected.length} bảng. ${errors.join('; ')}\nFile xuất (nếu có) được đánh dấu partial. Tải lại trang trước khi thử lại.`);
    }
  };
  q('#start').focus();
})();
