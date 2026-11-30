import assert from 'node:assert/strict';
import { readSharedFontSettings, SHARED_FONT_COLUMNS } from '../src/utils/sharedFontSettings.js';
function clientWith(results) {
  const calls = [];
  return { calls, from(table) { assert.equal(table,'brian_global_font_settings'); return {
    select(columns) { calls.push(columns); return {
      eq(key,value) { assert.equal(key,'id'); assert.equal(value,true); return {
        async maybeSingle() { const result=results.shift(); if(result instanceof Error) throw result; return result; }
      }; }
    }; }
  }; } };
}
const row={font_preset:'custom',region_fonts:{navigation:'default'},custom_font_url:'example'};
const a=clientWith([{data:row,error:null}]);
assert.equal((await readSharedFontSettings(a,'font_preset,updated_at',true)).data,row);
assert.deepEqual(a.calls,[SHARED_FONT_COLUMNS]);
const b=clientWith([{error:{code:'42703'}},{data:{font_preset:'default'},error:null}]);
assert.equal((await readSharedFontSettings(b,'font_preset,updated_at',true)).data.font_preset,'default');
assert.deepEqual(b.calls,[SHARED_FONT_COLUMNS,'font_preset,updated_at']);
const c=clientWith([{data:row,error:null}]); await readSharedFontSettings(c,'*',false); assert.deepEqual(c.calls,['*']);
const d=clientWith([new Error('offline'),{error:{code:'network'}}]);
assert.equal((await readSharedFontSettings(d,'*',true)).error.code,'network');
console.log('Egress shared font query tests PASS (shared projection, schema fallback, standalone compatibility)');
