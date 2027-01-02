import {defineConfig} from 'vite';
import {resolve} from 'node:path';
export default defineConfig({base:'./',publicDir:false,resolve:{alias:[{find:/^read-excel-file$/,replacement:'read-excel-file/browser'}]},build:{outDir:'dist-bos3-qa',emptyOutDir:true,rollupOptions:{input:resolve(process.cwd(),'tests/fixtures/brian-os3-integration.html')}}});
