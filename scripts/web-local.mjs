// Opens the app in a browser against tests/local-server.mjs instead of the real Supabase project.
import { spawn } from 'node:child_process';

spawn('npx expo start --web --port 8099', {
  shell: true,
  stdio: 'inherit',
  env: { ...process.env, BROWSER: 'none', EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54399', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'local' },
});
