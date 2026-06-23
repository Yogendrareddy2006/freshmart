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
const supabaseAnonKey = envVars['VITE_SUPABASE_ANON_KEY'];

async function run() {
  const response = await fetch(`${supabaseUrl}/rest/v1/`, {
    headers: {
      'apikey': supabaseAnonKey,
      'Accept': 'application/openapi+json'
    }
  });
  const data = await response.json();
  console.log('OpenAPI response keys:', Object.keys(data));
  if (data.definitions) {
    console.log('Definitions:', Object.keys(data.definitions));
    if (data.definitions.orders) {
      console.log('Orders columns:', Object.keys(data.definitions.orders.properties));
    }
  }
}

run();
