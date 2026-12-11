// The Drive metadata is created server-side during the Work Hub upload.
export function driveArchiveFileId(attachment={}){
 const id=String(attachment.drive_file_id||attachment.fileId||((attachment.provider==='google-drive'||attachment.bucket==='google-drive')?attachment.path:'')||'').trim();
 return /^[A-Za-z0-9_-]{10,180}$/.test(id)?id:'';
}
export function assertDriveArchiveSource({file,item,comment,attachment,userId,role,maxBytes}){
 if(!item||!comment||!attachment||!userId||!['admin','department_head'].includes(role))throw Error('Không có quyền lưu hồ sơ.');
 if(role!=='admin'&&item.owner_id!==userId)throw Error('Hồ sơ không thuộc phạm vi quản lý.');
 if(!['approved','completed'].includes(item.status)||comment.comment_type!=='submission'||comment.item_id!==item.id)throw Error('Chỉ chia sẻ hồ sơ đã hoàn thành.');
 if(!Array.isArray(item.assignee_ids)||!item.assignee_ids.includes(comment.author_id))throw Error('Người nộp không thuộc nhiệm vụ.');
 const id=driveArchiveFileId(attachment);
 if(!id||file?.id!==id||file.trashed||file.appProperties?.category!=='work-hub-submission'||file.appProperties?.workHubItemId!==item.id||file.appProperties?.uploaderId!==comment.author_id)throw Error('Không xác minh được nguồn tệp.');
 const size=Number(file.size);
 if(!Number.isFinite(size)||size<=0||size>maxBytes)throw Error('Tệp vượt giới hạn lưu trữ hoặc không có dữ liệu.');
 return size;
}
