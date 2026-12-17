export function readCsvRecords(source,delimiter=','){
  const input=String(source??'').replace(/^\uFEFF/,'');
  const rows=[];let row=[],cell='',quoted=false,closed=false;
  for(let i=0;i<input.length;i++){
    const ch=input[i];
    if(quoted){if(ch==='"'){if(input[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=ch;continue;}
    if(ch===delimiter){row.push(cell);cell='';closed=false;continue;}
    if(ch==='\r'||ch==='\n'){if(ch==='\r'&&input[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';closed=false;continue;}
    if(ch==='"'&&!cell&&!closed){quoted=true;continue;}
    if(closed||ch==='"')throw Error('CSV có dấu ngoặc kép không hợp lệ.');
    cell+=ch;
  }
  if(quoted)throw Error('CSV có trường chưa đóng dấu ngoặc kép.');
  row.push(cell);if(row.some(x=>x.trim()))rows.push(row);
  return rows;
}

export function decodeWeeklyCsv(source,required){
  const normalize=v=>String(v??'').trim().normalize('NFC');
  const matches=h=>required.every(k=>h.map(normalize).includes(k));
  const delimiters=[',',';','\t'];
  const label=d=>d===','?'dấu phẩy':d===';'?'dấu chấm phẩy':'tab';
  const candidates=[];
  let firstError=null, fallback=null;
  for(const outer of delimiters){
    let rows;
    try{rows=readCsvRecords(source,outer);}catch(e){firstError??=e;continue;}
    if(!fallback)fallback=rows;
    if(!rows.length)continue;
    if(matches(rows[0]))candidates.push({rows,outer,inner:outer,wrappedHeader:false});
    if(rows[0].length===1)for(const inner of delimiters){
      try{const nested=readCsvRecords(rows[0][0],inner);if(nested.length===1&&matches(nested[0]))candidates.push({rows,outer,inner,wrappedHeader:true});}catch{}
    }
    if(candidates.length&&candidates[candidates.length-1].wrappedHeader===false&&outer===',')break;
  }
  if(!candidates.length){if(fallback)return {rows:fallback,warnings:[]};throw firstError||Error('Không đọc được CSV.');}
  // Equivalent one-cell wrappers may be read using multiple outer delimiters.
  const c=candidates[0];
  const headers=c.wrappedHeader?readCsvRecords(c.rows[0][0],c.inner)[0]:c.rows[0];
  let repaired=0;
  const rows=[headers,...c.rows.slice(1).map(row=>{
    if(row.length!==1||headers.length===1)return row;
    try{const nested=readCsvRecords(row[0],c.inner);if(nested.length===1&&nested[0].length===headers.length){repaired++;return nested[0];}}catch{}
    return row;
  })];
  const warnings=[];
  if(c.wrappedHeader||repaired)warnings.push('Đã tự tháo lớp CSV lồng: '+(c.wrappedHeader?'tiêu đề và ':'')+repaired+' dòng dữ liệu.');
  if(c.inner!==',')warnings.push('Đã nhận diện CSV phân cách bằng '+label(c.inner)+'.');
  return {rows,warnings};
}
