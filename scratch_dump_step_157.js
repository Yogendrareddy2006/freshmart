import fs from 'fs';
import path from 'path';

const brainDir = 'C:/Users/yogen/.gemini/antigravity-ide/brain';
const folder = '1c603765-7665-4519-86e5-44746dd43c52';

const logFile = path.join(brainDir, folder, '.system_generated', 'logs', 'transcript.jsonl');
if (fs.existsSync(logFile)) {
  const lines = fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean);
  for (const line of lines) {
    try {
      const obj = JSON.parse(line);
      if (obj.step_index === 157) {
        console.log(JSON.stringify(obj.tool_calls, null, 2));
      }
    } catch(e) {}
  }
}
