// Report build-time verified byte sizes only. Never include asset URLs in exports.
export function summarizeVerifiedAssets(fonts={},media={}) {
  const summarize=group=>{
    const rows=Object.values(group).filter(v=>Number.isSafeInteger(v?.originalBytes)
      && Number.isSafeInteger(v?.optimizedBytes) && v.optimizedBytes>0 && v.optimizedBytes<v.originalBytes);
    const originalBytes=rows.reduce((a,v)=>a+v.originalBytes,0);
    const optimizedBytes=rows.reduce((a,v)=>a+v.optimizedBytes,0);
    return {count:rows.length,originalBytes,optimizedBytes,savedBytes:originalBytes-optimizedBytes,
      savedPercent:originalBytes?Math.round(10000*(1-optimizedBytes/originalBytes))/100:null};
  };
  return {fonts:summarize(fonts),media:summarize(media),scope:'build-verified-assets-not-billing'};
}
