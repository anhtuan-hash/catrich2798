import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
const origin='https://esl-brian.vercel.app';
export function verifiedDerivative(bytes,record) {
  if(!Buffer.isBuffer(bytes)||bytes.length!==record?.optimizedBytes)return false;
  const match=record.url?.match(/^\/egress-(fonts|media)\/([a-f0-9]{64})\.(woff2|webp)$/);
  if(!match || (match[1]==='fonts')!==(match[3]==='woff2'))return false;
  if(match[3]==='woff2'&&bytes.subarray(0,4).toString()!=='wOF2')return false;
  if(match[3]==='webp'&&(bytes.subarray(0,4).toString()!=='RIFF'||bytes.subarray(8,12).toString()!=='WEBP'))return false;
  return createHash('sha256').update(bytes).digest('hex')===match[2];
}
// Only reuse bytes with an exact SHA-256 from a previously verified build.
// Never fetch arbitrary URLs, private assets or credentials.
export async function reuseDerivative(record,{fetcher=fetch,root='public'}={}) {
  if(!record || !/^\/egress-(fonts|media)\/[a-f0-9]{64}\.(woff2|webp)$/.test(record.url||'')
    || !Number.isSafeInteger(record.optimizedBytes)||record.optimizedBytes<=0||record.optimizedBytes>25000000)return false;
  const target=root+record.url;
  try{if(verifiedDerivative(await readFile(target),record))return true;}catch{}
  try {
    const response=await fetcher(origin+record.url,{redirect:'error',signal:AbortSignal.timeout(12000)});
    if(!response.ok)return false;
    const length=response.headers.get('content-length');
    if(length!==null&&Number(length)!==record.optimizedBytes)return false;
    const bytes=Buffer.from(await response.arrayBuffer());
    if(!verifiedDerivative(bytes,record))return false;
    await mkdir(dirname(target),{recursive:true});await writeFile(target,bytes);
    return true;
  }catch{return false;}
}
