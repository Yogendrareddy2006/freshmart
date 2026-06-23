import fs from 'fs';
import path from 'path';

const brainDir = 'C:/Users/yogen/.gemini/antigravity-ide/brain';

if (!fs.existsSync(brainDir)) {
  console.log("Brain directory does not exist");
  process.exit(1);
}

const folders = fs.readdirSync(brainDir);

for (const folder of folders) {
  const logFile = path.join(brainDir, folder, '.system_generated', 'logs', 'transcript.jsonl');
  if (!fs.existsSync(logFile)) continue;

  const lines = fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    try {
      const obj = JSON.parse(line);
      const contentStr = JSON.stringify(obj);
      
      // Look for password updates in JS code or SQL executions
      if (contentStr.toLowerCase().includes('updateuser') ||
          contentStr.toLowerCase().includes('auth.users') ||
          (contentStr.toLowerCase().includes('update') && contentStr.toLowerCase().includes('password')) ||
          contentStr.toLowerCase().includes('reset_password') ||
          contentStr.toLowerCase().includes('change_password')) {
        console.log(`[Folder ${folder} / Step ${obj.step_index}]`);
        let snippet = obj.content || '';
        if (obj.tool_calls) {
          snippet += ' Tool calls: ' + JSON.stringify(obj.tool_calls);
        }
        console.log("  Content:", snippet.substring(0, 500));
        console.log("------------------------------------------");
      }
    } catch(e) {
      // Ignore
    }
  }
}
