import assert from 'node:assert/strict';
import {REPORT_SUGGESTIONS,SCHOOL_MONTHS,getReportSuggestions,appendReportSuggestions} from '../src/utils/monthlyReportSuggestions.js';
assert.equal(Object.keys(REPORT_SUGGESTIONS).length,5);
for(const [field,rows] of Object.entries(REPORT_SUGGESTIONS)){
 assert.equal(rows.length,50);assert.equal(new Set(rows.map(r=>r.text)).size,50);
 for(const m of SCHOOL_MONTHS){const month='2026-'+String(m).padStart(2,'0');const filtered=getReportSuggestions(field,month);assert.equal(filtered.length,28);assert.equal(filtered[0].month,m);assert.equal(filtered[1].month,m);assert.ok(filtered.every(r=>r.month===0||r.month===m));assert.equal(getReportSuggestions(field,month,'year').length,50);}
}
assert.equal(appendReportSuggestions('Nội dung cũ',[{text:'Mẫu mới'}]),'Nội dung cũ\n- Mẫu mới');
assert.equal(appendReportSuggestions('- Mẫu mới',[{text:'Mẫu mới'}]),'- Mẫu mới');
assert.equal(appendReportSuggestions('Nội dung cũ',[]),'Nội dung cũ');
console.log('Report suggestions: 250 unique field prompts, all twelve months, safe append and deduplication PASS');
