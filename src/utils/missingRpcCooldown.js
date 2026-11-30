// Cache only a confirmed missing PostgREST function, never permissions,
// network failures, timeouts, or arbitrary HTTP errors.
export function createMissingRpcCooldown({now=Date.now,ttl=600000}={}) {
  let unavailableUntil=0;
  return {
    shouldProbe(){return now()>=unavailableUntil;},
    observe(error){
      if(!error){unavailableUntil=0;return;}
      if(['PGRST202','42883'].includes(String(error.code||'')))unavailableUntil=now()+ttl;
    },
  };
}
