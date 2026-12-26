// Read-only session preparation. Never replay a write and never switch the account.
export async function sessionForRequest(auth,{owner,now=Date.now()}={}){
  if(!auth)return null;
  const loaded=await auth.getSession();
  let session=loaded.data?.session;
  if(loaded.error||!session?.access_token||(owner&&session.user?.id!==owner))return null;
  if(session.expires_at&&session.expires_at*1000-now<45000&&typeof auth.refreshSession==='function'){
    const previousId=session.user?.id;
    const refreshed=await auth.refreshSession();
    session=refreshed.data?.session;
    if(refreshed.error||!session?.access_token||session.user?.id!==previousId||(owner&&session.user?.id!==owner))return null;
  }
  return session;
}
