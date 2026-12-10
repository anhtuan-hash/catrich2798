import {isAdminRole} from '../../utils/roles.js';
// Initial production rollout is limited to existing authenticated admins.
// Do not use a URL parameter, localStorage flag or client-side account impersonation.
export function workspacePilotAccess(user){
 return Boolean(user&&(user.id||user.email)&&user.approved!==false&&isAdminRole(user.role));
}
