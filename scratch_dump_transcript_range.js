import fs from 'fs';
import path from 'path';

const brainDir = 'C:/Users/yogen/.gemini/antigravity-ide/brain';
const folder = '1c603765-7665-4519-86e5-44746dd43c52';

const logFile = path.join(brainDir, folder, '.system_generated', 'logs', 'transcript.jsonl');
if (!fs.existsSync(logFile)) {
  console.log("Log file not found");
  process.exit(1);
}

const lines = fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean);
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  try {
    const obj = JSON.parse(line);
    if (obj.step_index >= 150) {
      console.log(`[Step ${obj.step_index}] Type: ${obj.type}`);
      if (obj.content && obj.type === 'USER_INPUT') {
        console.log(`  User request: ${obj.content.substring(0, 150)}...`);
      }
      if (obj.tool_calls) {
        console.log(`  Tool Calls: ${JSON.stringify(obj.tool_calls.map(tc => ({ name: tc.name, keys: Object.keys(tc.args || {}) })))}`);
      }
    }
  } catch(e) {}
}
