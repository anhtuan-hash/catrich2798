import {defineConfig} from 'vite';
import {resolve} from 'node:path';
export default defineConfig({
  envPrefix:'SANDBOX_PUBLIC_',
  define:{
    'import.meta.env.VITE_SUPABASE_URL':'""',
    'import.meta.env.VITE_SUPABASE_ANON_KEY':'""',
    'import.meta.env.VITE_ADMIN_EMAILS':'""',
    'import.meta.env.VITE_DEPARTMENT_CLOUD_ENABLED':'"false"',
    'import.meta.env.VITE_DEPARTMENT_ID':'""',
  },
  resolve:{alias:[{find:/^read-excel-file$/,replacement:'read-excel-file/browser'}]},
  plugins:[{name:'isolated-sandbox-entry',enforce:'pre',
    transformIndexHtml:{order:'pre',handler(html){
      if(!html.includes('/src/applicationBootstrap.jsx'))throw Error('Production entry missing');
      return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
        .replace('</body>','<script type="module" src="/src/sandbox/bootstrap.js"></script></body>')
        .replace(/<script type="module" src="\/src\/supplementalLearningRouteBootstrap\.js"><\/script>/g,'')
        .replace(/<link rel="manifest"[^>]*>/g,'');
    }},
    transform(code,id){
      if(id.endsWith('/src/data/mainSiteModulePolicy.js'))return code.replace('isMainBrianHost(window.location.hostname)','true');
    }
  }],
  build:{outDir:'dist-sandbox',target:'es2020',sourcemap:false,rollupOptions:{input:resolve(process.cwd(),'index.html')}}
});
