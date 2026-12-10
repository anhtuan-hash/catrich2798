import {normalizeSystemRole,SYSTEM_ROLES} from '../../utils/roles.js';
// Staff personal Workspace; never grants access to another staff account's data.
export function workspacePilotAccess(user){
 const role=normalizeSystemRole(user?.role,SYSTEM_ROLES.GUEST);
 return Boolean(user&&(user.id||user.email)&&user.approved!==false&&[SYSTEM_ROLES.ADMIN,SYSTEM_ROLES.DEPARTMENT_HEAD,SYSTEM_ROLES.TEACHER].includes(role));
}
