// Literal search and replace; no executable markup or regex supplied by users.
export function textMatches(text,query,caseSensitive=false){
 text=String(text??'');query=String(query??'');
 if(!query)return [];
 const escaped=query.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&');
 const re=new RegExp(escaped,caseSensitive?'gu':'giu');
 const matches=[];for(const m of text.matchAll(re)){matches.push({start:m.index,end:m.index+m[0].length});}
 return matches;
}
export function replaceTextMatches(text,matches,replacement){
 let output='',cursor=0;
 for(const m of matches){if(m.start<cursor||m.end<m.start||m.end>text.length)throw Error('Invalid match range');output+=text.slice(cursor,m.start)+replacement;cursor=m.end;}
 return output+text.slice(cursor);
}
export function textMetrics(text){
 text=String(text??'');return {words:text.trim()?text.trim().split(/\s+/u).length:0,characters:Array.from(text).length,lines:text.split('\n').length,bytes:new TextEncoder().encode(text).length};
}
