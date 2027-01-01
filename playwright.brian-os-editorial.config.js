import {defineConfig} from '@playwright/test';
const executablePath=process.env.BOS_CHROMIUM_PATH;
export default defineConfig({
 testDir:'./tests/e2e',testMatch:'brian-os-editorial.spec.js',timeout:45000,
 fullyParallel:false,workers:1,retries:0,reporter:'list',
 use:{baseURL:'http://127.0.0.1:4178',browserName:'chromium',trace:'retain-on-failure',
  launchOptions:executablePath?{executablePath,args:['--no-sandbox','--disable-dev-shm-usage']}:{}},
 webServer:{command:'npm run dev -- --host 127.0.0.1 --port 4178 --strictPort',
  url:'http://127.0.0.1:4178/tests/fixtures/brian-os-surface.html',reuseExistingServer:false,timeout:90000}
});
