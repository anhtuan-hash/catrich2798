(() => {
  const enc=new TextEncoder();
  const esc=v=>String(v??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const crc=bytes=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
  const bytes=(n,write)=>{const a=new Uint8Array(n);write(new DataView(a.buffer));return a;};
  function zip(files){
    const parts=[],directory=[];let offset=0,dirSize=0;
    for(const [path,text] of Object.entries(files)){
      const name=enc.encode(path),data=enc.encode(text),checksum=crc(data);
      const local=bytes(30,v=>{v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,0x21,true);v.setUint32(14,checksum,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);});
      const central=bytes(46,v=>{v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint16(14,0x21,true);v.setUint32(16,checksum,true);v.setUint32(20,data.length,true);v.setUint32(24,data.length,true);v.setUint16(28,name.length,true);v.setUint32(42,offset,true);});
      parts.push(local,name,data);directory.push(central,name);offset+=local.length+name.length+data.length;dirSize+=central.length+name.length;
    }
    const end=bytes(22,v=>{v.setUint32(0,0x06054b50,true);v.setUint16(8,Object.keys(files).length,true);v.setUint16(10,Object.keys(files).length,true);v.setUint32(12,dirSize,true);v.setUint32(16,offset,true);});
    return new Blob([...parts,...directory,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
  const xml=x=>'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+x;
  const cols=['kind','entityId','entityName','weekId','weekLabel','day','session','period','raw','empty'];
  window.brianSyncWorkbook = snapshot => {
    const names=['Giáo viên','Lớp học','Thông tin'];
    const rows=[
      [cols,...snapshot.records.filter(r=>r.kind==='teacher').map(r=>cols.map(c=>r[c]))],
      [cols,...snapshot.records.filter(r=>r.kind==='class').map(r=>cols.map(c=>r[c]))],
      [['Phiên bản',snapshot.week.name],['Mã tuần',snapshot.week.id],['Thời điểm xuất',snapshot.exportedAt],['Trạng thái',snapshot.complete?'Hoàn chỉnh':'Chưa hoàn chỉnh'],['Số bảng',snapshot.entities.length],['Lỗi',snapshot.errors.join('; ')]]
    ];
    const files={
      '[Content_Types].xml':xml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+names.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'),
      '_rels/.rels':xml('<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
      'xl/workbook.xml':xml('<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+names.map((n,i)=>'<sheet name="'+esc(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'),
      'xl/_rels/workbook.xml.rels':xml('<Relationships xmlns="'+pkg+'">'+names.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>')
    };
    rows.forEach((sheet,i)=>{files['xl/worksheets/sheet'+(i+1)+'.xml']=xml('<worksheet xmlns="'+ns+'"><sheetData>'+sheet.map((r,j)=>'<row r="'+(j+1)+'">'+r.map((v,k)=>'<c r="'+String.fromCharCode(65+k)+(j+1)+'" t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>');});
    return zip(files);
  };
})();
