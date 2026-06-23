import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

// Read .env file manually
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
  const { data, error } = await supabase
    .from('orders')
    .select('place_id')
    .limit(1);

  if (error) {
    console.log('Error querying place_id:', error.message);
  } else {
    console.log('place_id exists! data:', data);
  }
}

run();
