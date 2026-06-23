import fs from 'fs';
import path from 'path';

const brainDir = 'C:/Users/yogen/.gemini/antigravity-ide/brain';
const folder = '181c6607-315b-4357-9bb1-4094a73b01b6';

function cleanString(str) {
  if (!str) return '';
  if (typeof str !== 'string') return String(str);
  let cleaned = str.trim();
  if (cleaned.startsWith('"') && cleaned.endsWith('"')) {
    cleaned = cleaned.substring(1, cleaned.length - 1);
  }
  return cleaned.replace(/\\+/g, '/');
}

const logFile = path.join(brainDir, folder, '.system_generated', 'logs', 'transcript.jsonl');
if (fs.existsSync(logFile)) {
  const lines = fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    try {
      const obj = JSON.parse(line);
      if (obj.step_index < 100 && obj.tool_calls) {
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
} else {
  console.log("Log file not found");
}
