export function publishedScope(items,scope,grade,year,key){
 return (items||[]).filter(item=>item.status==='published'&&(scope==='all'||(String(item.grade)===String(grade)&&item.school_year===year&&(scope==='grade'||item.week_key===key))));
}
