// A short-lived, session-scoped refresh coordinator. No persistent data,
// no timestamp-only deltas: the full authorized server snapshot is retained.
export function createResourceRefreshCoordinator({now=Date.now,ttl=2000}={}) {
  let epoch=0, pending=null, cached=null;
  return {
    invalidate(){epoch++;pending=null;cached=null;},
    async run(scope,read,apply) {
      if(!scope)return {ok:false,reason:'Chưa đăng nhập'};
      if(pending?.scope===scope)return pending.promise;
      if(cached?.scope===scope && now()-cached.at<ttl)return {...cached.result,cached:true};
      const generation=epoch;
      const entry={scope,promise:null};
      entry.promise=Promise.resolve().then(read).then(result=>{
        if(epoch!==generation || pending!==entry)return {ok:false,reason:'Phiên đồng bộ đã thay đổi'};
        if(result?.ok){
          apply(result);
          cached={scope,at:now(),result};
        }
        return result;
      }).finally(()=>{if(pending===entry)pending=null;});
      pending=entry;
      return entry.promise;
    },
  };
}
