import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir:"./tests/cloud",testMatch:"**/*.spec.ts",workers:1,timeout:180000,
  use:{baseURL:"http://127.0.0.1:5182",trace:"retain-on-failure"},
  webServer:[
    {command:"npx tsx tests/cloud/harness.ts",url:"http://127.0.0.1:54329/health",reuseExistingServer:false,timeout:180000},
    {command:"npm exec --workspace @tutango/web -- vite --host 127.0.0.1 --port 5182 --strictPort",url:"http://127.0.0.1:5182",reuseExistingServer:false,timeout:180000,
      env:{VITE_SUPABASE_URL:"http://127.0.0.1:54329",VITE_SUPABASE_PUBLISHABLE_KEY:"test-public-key"}},
  ],
  projects:[{name:"cloud-chromium",use:{...devices["Desktop Chrome"]}}],
});
