import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests/e2e',testMatch:'**/*.spec.ts',fullyParallel:false,workers:1,retries:process.env.CI?1:0,
 reporter:[['list'],['html',{open:'never'}]],use:{baseURL:'http://localhost:41900',browserName:'chromium',trace:'retain-on-failure',screenshot:'only-on-failure'},
 webServer:[
  {command:'node tests/e2e/provider.mjs',url:'http://127.0.0.1:41901/health',reuseExistingServer:false},
  {command:'node tests/e2e/app-server.mjs',url:'http://localhost:41900',reuseExistingServer:false,timeout:120000},
 ],
});
