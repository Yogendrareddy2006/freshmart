import fs from 'fs';
import path from 'path';

const brainDir = 'C:/Users/yogen/.gemini/antigravity-ide/brain';
const targetFolders = [
  '1c603765-7665-4519-86e5-44746dd43c52'
];

function cleanString(str) {
  if (!str) return '';
  if (typeof str !== 'string') return String(str);
  let cleaned = str.trim();
  if (cleaned.startsWith('"') && cleaned.endsWith('"')) {
    cleaned = cleaned.substring(1, cleaned.length - 1);
  }
  return cleaned.replace(/\\+/g, '/');
}

for (const folder of targetFolders) {
  const logFile = path.join(brainDir, folder, '.system_generated', 'logs', 'transcript.jsonl');
  if (!fs.existsSync(logFile)) {
    console.log(`Folder not found: ${folder}`);
    continue;
  }

  console.log(`\n=========================================`);
  console.log(`Folder: ${folder}`);
  console.log(`=========================================`);

  const lines = fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    try {
      const obj = JSON.parse(line);
      if (obj.tool_calls) {
        for (const tc of obj.tool_calls) {
          if (tc.name === 'write_to_file' || tc.name === 'replace_file_content' || tc.name === 'multi_replace_file_content') {
            const args = tc.args || {};
            const keys = Object.keys(args);
            const fileKey = keys.find(k => k.toLowerCase() === 'targetfile');
            const targetFile = fileKey ? cleanString(args[fileKey]) : '';
            console.log(`  [Step ${obj.step_index}] ${tc.name} -> ${targetFile}`);
          }
        }
      }
    } catch(e) {
      // Ignore
    }
  }
}
