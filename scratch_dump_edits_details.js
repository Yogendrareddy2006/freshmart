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
    if ([157, 178, 180, 192].includes(obj.step_index)) {
      console.log(`\n=========================================`);
      console.log(`[Step ${obj.step_index}]`);
      if (obj.tool_calls) {
        for (const tc of obj.tool_calls) {
          console.log(`Tool: ${tc.name}`);
          const args = tc.args || {};
          console.log(`TargetFile: ${args.TargetFile}`);
          console.log(`TargetContent:\n${args.TargetContent}`);
          console.log(`-----------------------------------------`);
          console.log(`ReplacementContent:\n${args.ReplacementContent}`);
        }
      }
      console.log(`=========================================`);
    }
  } catch(e) {}
}
