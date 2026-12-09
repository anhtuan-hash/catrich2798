// Assignment events are never user navigation, including cached/legacy senders.
const ASSIGNMENT_SOURCES = new Set([
  'server-assignment', 'cached-server-assignment', 'assigned-school-class-sync',
  'assigned-homeroom-entry-guard', 'preferred-homeroom', 'registry-assignment',
  'local-homeroom-type', 'indexed-homeroom',
]);
export function isHomeroomAssignmentCommand(action) {
  return action?.type === 'homeroom.navigate' && ASSIGNMENT_SOURCES.has(action.source);
}
export function resolveAssignmentCorrection(action, currentWorkspaceId, authoritativeId = '') {
  if (!isHomeroomAssignmentCommand(action)) return null;
  const requested = String(action.workspaceId || '').trim();
  if (!requested) return null;
  const authoritative = String(authoritativeId || '').trim();
  // A delayed cached assignment cannot override a newer server assignment.
  if (authoritative && requested !== authoritative) return null;
  return { workspaceId: requested, changed: requested !== currentWorkspaceId };
}
