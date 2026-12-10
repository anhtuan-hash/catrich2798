import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {capturePublicNews,normalizePublicNews,SNAPSHOT_PATHS} from '../src/utils/sandboxPublicNews.mjs';

const root=process.cwd();
const source=String(process.env.VERCEL_GIT_COMMIT_SHA||'');
if(!/^[a-f0-9]{40}$/.test(source))throw Error('Exact production Git SHA required for isolated release');
const adapter='29456afcde4e7b719f648d00bbfdfdc361799cfa';
const ancestor='8c848baa99b528f6533617e01c96c93420bfe8a8';
const work=fs.mkdtempSync(path.join(os.tmpdir(),'av-isolated-release-'));
// No application secrets, npm tokens, VITE_* or Supabase environment variables
// are passed to the isolated build. Build in a fresh checkout, never dist of live app.
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>['PATH','HOME','USER','LOGNAME','TMPDIR','TEMP','TMP','SYSTEMROOT','LANG','LC_ALL','CI'].includes(k)));
function run(command,args,options={}){
 const result=spawnSync(command,args,{cwd:work,env,stdio:'inherit',...options});
 if(result.error||result.status!==0)throw result.error||Error(command+' failed: '+args.join(' '));
 return result.stdout;
}
function replace(file,anchor,replacement){
 const f=path.join(work,file),s=fs.readFileSync(f,'utf8');
 if(!s.includes(anchor))throw Error('Sandbox compatibility anchor changed: '+file);
 fs.writeFileSync(f,s.replace(anchor,replacement));
}
try{
 run('git',['init','--quiet']);
 run('git',['fetch','--quiet','--depth=1','https://github.com/anhtuan-hash/catrich2798.git',source,adapter,ancestor]);
 run('git',['checkout','--quiet','--detach',source]);
 // Apply only the isolated adapter delta to the exact current release.
 // Production gradebook import/launcher files already supersede their older sandbox variants.
 // A new incompatible adapter change fails the release rather than silently falling back.
 const excludes=['src/components/GlobalAiWebsiteLauncher.jsx','src/components/gradebook/GradebookMacEngine.jsx','src/features/gradebook/design-system/workspace.css','src/utils/gradebookExcelImport.js','src/utils/legacySiteTranslations.js','src/sandbox/SandboxHost.jsx','src/sandbox/isolation.mjs'];
 const patch=run('git',['diff','--binary',ancestor,adapter,'--','src','vite.sandbox.config.mjs','scripts/build-admin-sandbox.mjs','scripts/test-admin-sandbox-isolation.mjs','scripts/test-admin-sandbox-teaching.mjs','scripts/test-admin-sandbox-grade-import.mjs',...excludes.map(f=>':(exclude)'+f)],{stdio:['ignore','pipe','inherit'],maxBuffer:16*1024*1024});
 if(patch.length){const file=path.join(work,'.isolated-adapter.patch');fs.writeFileSync(file,patch);run('git',['apply','--3way','--index',file]);fs.rmSync(file);}
 replace('src/sandbox/bootstrap.js','snapshotV2:true','snapshotV2:true,sourceCommit:'+JSON.stringify(source));
 replace('src/sandbox/bootstrap.js',"stage='import-application';",[
  "stage='presentation-runtime';",
  "await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/bes-remove-visible-search-bars.js?v=1170';script.onload=resolve;script.onerror=()=>reject(Error('Presentation script unavailable'));document.head.append(script);});",
  "const {bootstrapBrianThemeRuntime}=await import('../theme/brianTheme.js');bootstrapBrianThemeRuntime();",
  "stage='import-application';"
 ].join('\n'));
 replace('src/components/BrianNewswireBar.jsx',"fetch('/api/news-feed?language=vi&category=all')","fetch('/sandbox-news-feed.json',{credentials:'omit'})");
 replace('src/data/mainSiteModulePolicy.js',"return ['esl-brian.vercel.app'","return ['augustverse-admin-sandbox.vercel.app', 'esl-brian.vercel.app'");
 replace('src/sandbox/presentation.mjs',"  if(name==='bes_monthly_report_context'){",[
  "  if(name==='bes_my_brian_assignments'){",
  "    const workspaces=(tables.get('department_team_workspaces')||[]).filter(w=>w.owner_id===actor);",
  "    return ok(workspaces.flatMap(w=>(w.payload?.departments||[]).flatMap(d=>(d.members||[]).filter(m=>m.teacherAccountId===actor).map(m=>({department_id:d.id,department_name:d.name,department_short_name:d.shortName,teacher_account_id:actor,member:m,synced_at:w.updated_at||''})))));",
  "  }",
  "  if(name==='bes_monthly_report_context'){"
 ].join('\n'));
 replace('src/utils/gradebookTeachingAssignments.js',"  if (!isSupabaseConfigured || !supabase || !user?.id) {",[
  "  const isolated = !isSupabaseConfigured && !supabase && user?.sandbox===true && user?.provider==='offline-demo' && user?.id==='offline-demo-admin' && typeof window!=='undefined' && window.location.origin==='https://augustverse-admin-sandbox.vercel.app';",
  "  if (!isolated && (!isSupabaseConfigured || !supabase || !user?.id)) {"
 ].join('\n'));
 replace('src/utils/gradebookTeachingAssignments.js',"  const { data, error } = await supabase.rpc('bes_my_brian_assignments');","  const client=isolated?(await import('../sandbox/presentation.mjs')).presentationClient:supabase;\n  const { data, error } = await client.rpc('bes_my_brian_assignments');");
 replace('src/utils/monthlyReportHistory.js',"import { isSupabaseConfigured, supabase } from './supabase.js';","import { isSupabaseConfigured, supabase } from '../sandbox/presentation.mjs';");
 replace('src/utils/monthlyReportHistory.js',"if (!isDepartmentLeaderRole(user?.role) || !isSupabaseConfigured || !user?.id) {","if (!isDepartmentLeaderRole(user?.role) || !isSupabaseConfigured || user?.id !== 'offline-demo-admin' || user?.sandbox !== true || user?.provider !== 'offline-demo') {");
 replace('src/pages/WorkDashboard.jsx','sandbox="allow-scripts allow-forms allow-same-origin allow-downloads allow-presentation"','sandbox="allow-scripts allow-same-origin allow-presentation"');
 // Reuse the original Lesson Runner frame for explicitly allowed public games.
 replace('src/pages/LessonCheckStudio.jsx',"function ActivityFrame({ embed, title, className = '' }) {", "import {sandboxArcadeUrl,SANDBOX_ARCADE_PERMISSIONS} from '../sandbox/arcadeFrame.mjs';\nfunction ActivityFrame({ embed, title, className = '' }) {");
 replace('src/pages/LessonCheckStudio.jsx',"  if(embed.kind==='url')return <SandboxActivityPractice key={embed.source} title={title} source={embed.source} className={className}/>;",[
  "  if(embed.kind==='url'){",
  "    const game=sandboxArcadeUrl(embed.source);",
  '    if(game)return <iframe key={game} className={className} {...iframeProps(embed,title)} src={game} sandbox={SANDBOX_ARCADE_PERMISSIONS} allow="fullscreen; autoplay" referrerPolicy="no-referrer"/>;',
  "    return <SandboxActivityPractice key={embed.source} title={title} source={embed.source} className={className}/>;",
  "  }"
 ].join('\n'));
 // The dashboard and ticker use the same exact-release, public, static news snapshot.
 const captures=await Promise.allSettled(['vi','en'].map(channel=>capturePublicNews(channel)));
 for(const [index,channel] of ['vi','en'].entries()){
  const result=captures[index];
  const snapshot=result.status==='fulfilled'?result.value:normalizePublicNews({},channel);
  if(!snapshot.items.length)console.warn('[isolated-release] public news unavailable for '+channel);
  fs.writeFileSync(path.join(work,'public'+SNAPSHOT_PATHS[channel]),JSON.stringify(snapshot));
  console.log('[isolated-release] public news '+channel+': '+snapshot.items.length+' items');
 }
 fs.copyFileSync(path.join(root,'scripts/test-synced-sandbox.mjs'),path.join(work,'scripts/test-synced-sandbox.mjs'));
 run('npm',['ci','--no-audit','--no-fund','--registry=https://registry.npmjs.org']);
 for(const test of ['test-admin-sandbox-isolation','test-admin-sandbox-teaching','test-admin-sandbox-grade-import','test-synced-sandbox'])run('node',['scripts/'+test+'.mjs']);
 run('node',['scripts/test-augustophile-brand.mjs']);
 run('node',['scripts/apply-augustophile-brand.mjs']);
 run('node',['scripts/build-admin-sandbox.mjs'],{env:{...env,ADMIN_SANDBOX_BUILD:'1',VERCEL_GIT_COMMIT_SHA:source}});
 const output=path.join(work,'dist-sandbox');
 const manifest=JSON.parse(fs.readFileSync(path.join(output,'sandbox-build.json'),'utf8'));
 if(manifest.sourceCommit!==source||manifest.database!=='none'||manifest.externalWrites!=='blocked'||fs.existsSync(path.join(output,'api')))throw Error('Invalid isolated release output');
 const destination=path.join(root,'dist','__av_sandbox');
 fs.cpSync(output,destination,{recursive:true});
 fs.writeFileSync(path.join(root,'dist','av-live-release.json'),JSON.stringify({sourceCommit:source,sandboxReady:true,protocol:2}));
 console.log('[isolated-release] PASS: exact source '+source+' published alongside main release');
}finally{fs.rmSync(work,{recursive:true,force:true});}
