// Keep supported Unicode verbatim; use meaningful ASCII equivalents only
// for missing symbols. Unknown glyphs are explicitly identified, never dropped.
const equivalent={
 '→':' -> ','←':' <- ','↔':' <-> ','⇒':' => ','⇐':' <= ','⇔':' <=> ',
 '↑':' (up) ','↓':' (down) ','↗':' (up) ','↘':' (down) ',
 '≥':'>=','≤':'<=','≠':'!=','≈':'~','±':'+/-','×':'x','÷':'/',
 '✓':'[OK]','✔':'[OK]','✗':'[X]','✘':'[X]','•':'-','…':'...',
 '–':'-','—':'-','−':'-','“':'"','”':'"','‘':"'",'’':"'",' ':' '
};
export function assessmentPdfText(value,supported){
 return Array.from(String(value??'').normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,''),c=>{
  if(c==='\n'||c==='\r'||c==='\t'||supported.has(c.codePointAt(0)))return c;
  return equivalent[c]??('[U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')+']');
 }).join('');
}
