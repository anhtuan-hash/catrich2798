import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {reuseDerivative,verifiedDerivative} from './egressDerivativeReuse.mjs';
const bytes=Buffer.from('wOF2-test-content');
const sha=createHash('sha256').update(bytes).digest('hex');
const record={url:'/egress-fonts/'+sha+'.woff2',optimizedBytes:bytes.length,originalBytes:100};
assert.equal(verifiedDerivative(bytes,record),true);
assert.equal(verifiedDerivative(Buffer.from('wOF2-fake-content'),record),false);
assert.equal(verifiedDerivative(bytes,{...record,url:'/egress-media/'+sha+'.webp'}),false);
const dir=await mkdtemp(join(tmpdir(),'egress-reuse-test-'));
try {
  let requests=0;
  const fetcher=async(url)=>{requests++;assert.equal(url,'https://esl-brian.vercel.app'+record.url);return new Response(bytes);};
  assert.equal(await reuseDerivative(record,{fetcher,root:dir}),true);
  assert.deepEqual(await readFile(dir+record.url),bytes);
  assert.equal(await reuseDerivative(record,{fetcher,root:dir}),true);
  assert.equal(requests,1);
  assert.equal(await reuseDerivative({...record,url:'https://other.test/private'},{fetcher,root:dir}),false);
  assert.equal(await reuseDerivative({...record,url:'/egress-fonts/'+'a'.repeat(64)+'.woff2'},{fetcher:async()=>new Response(bytes),root:dir}),false);
}finally{await rm(dir,{recursive:true,force:true});}
console.log('Egress derivative reuse tests PASS (exact output hash, cache reuse, origin restriction, fallback)');
