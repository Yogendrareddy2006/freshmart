import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const env = fs.readFileSync('.env', 'utf8');
const envVars = {};
env.split('\n').forEach(line => {
  const parts = line.split('=');
  if (parts.length >= 2) {
    envVars[parts[0].trim()] = parts.slice(1).join('=').trim();
  }
});

const supabaseUrl = envVars['VITE_SUPABASE_URL'];
const supabaseServiceKey = envVars['VITE_SUPABASE_SERVICE_KEY'];
const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function run() {
  // Let's try calling common SQL RPC names in Supabase setup if any exist
  const rpcs = ['exec_sql', 'run_sql', 'sql'];
  for (const rpc of rpcs) {
    console.log(`Trying RPC: ${rpc}`);
    const { data, error } = await supabase.rpc(rpc, { query: 'ALTER TABLE orders ADD COLUMN IF NOT EXISTS place_id text;' });
    if (error) {
      console.log(`RPC ${rpc} failed:`, error.message);
    } else {
      console.log(`RPC ${rpc} succeeded! data:`, data);
      break;
    }
  }
}

run();
