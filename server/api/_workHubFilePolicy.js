// Validate actual server-generated Drive metadata rather than trusting a client-supplied file ID.
export function isWorkHubDriveFile(file,itemId,fileId){
 return !!(file&&file.id===fileId&&!file.trashed&&file.appProperties?.category==='work-hub-submission'&&file.appProperties?.workHubItemId===itemId);
}
export function canArchiveWorkHubDriveFile(file,itemId,fileId,userId,role,item){
 if(!isWorkHubDriveFile(file,itemId,fileId)||!userId||!item||item.id!==itemId)return false;
 return file.appProperties.uploaderId===userId||role==='admin'||(role==='department_head'&&(item.owner_id===userId||item.created_by===userId));
}
export function containsWorkHubDriveFile(attachments,fileId){
 return Array.isArray(attachments)&&attachments.some(a=>String(a?.drive_file_id||a?.fileId||a?.path||'')===fileId);
}
