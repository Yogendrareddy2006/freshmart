import fs from 'fs';
import path from 'path';

const brainDir = 'C:/Users/yogen/.gemini/antigravity-ide/brain';
const targetFolders = [
  '1c603765-7665-4519-86e5-44746dd43c52',
  '181c6607-315b-4357-9bb1-4094a73b01b6'
];

for (const folder of targetFolders) {
  const logFile = path.join(brainDir, folder, '.system_generated', 'logs', 'transcript.jsonl');
  if (!fs.existsSync(logFile)) continue;

  const lines = fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    try {
      const obj = JSON.parse(line);
      if (obj.tool_calls) {
        for (const tc of obj.tool_calls) {
          if (tc.name === 'write_to_file' || tc.name === 'replace_file_content' || tc.name === 'multi_replace_file_content') {
            console.log(`Tool call:`, JSON.stringify(tc, null, 2));
            process.exit(0);
          }
        }
      }
    } catch(e) {
      // Ignore
    }
  }
}
