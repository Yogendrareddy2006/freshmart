import fs from 'fs';
import path from 'path';

const brainDir = 'C:/Users/yogen/.gemini/antigravity-ide/brain';
const folders = fs.readdirSync(brainDir);

function cleanString(str) {
  if (!str) return '';
  if (typeof str !== 'string') return String(str);
  let cleaned = str.trim();
  if (cleaned.startsWith('"') && cleaned.endsWith('"')) {
    cleaned = cleaned.substring(1, cleaned.length - 1);
  }
  return cleaned.replace(/\\+/g, '/');
}

let workspaceEdits = [];

for (const folder of folders) {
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
            const args = tc.args || {};
            const keys = Object.keys(args);
            const fileKey = keys.find(k => k.toLowerCase() === 'targetfile');
            const targetFile = fileKey ? cleanString(args[fileKey]) : '';
            if (targetFile && targetFile.toLowerCase().includes('freshmart') && 
                !targetFile.toLowerCase().includes('.gemini') && 
                !targetFile.toLowerCase().includes('scratch') &&
                !targetFile.toLowerCase().includes('walkthrough')) {
              workspaceEdits.push({
                folder,
                step: obj.step_index,
                tool: tc.name,
                file: targetFile,
                args: args
              });
            }
          }
        }
      }
    } catch(e) {
      // Ignore
    }
  }
}

console.log(`Found ${workspaceEdits.length} edits to workspace files:`);
const summary = {};
for (const edit of workspaceEdits) {
  const rel = edit.file.replace(/.*freshmart\//i, '');
  if (!summary[rel]) summary[rel] = [];
  summary[rel].push({
    folder: edit.folder,
    step: edit.step,
    tool: edit.tool
  });
}

for (const file of Object.keys(summary)) {
  console.log(`\nFile: ${file} (${summary[file].length} edits)`);
  for (const s of summary[file]) {
    console.log(`  [Folder: ${s.folder} # ${s.step}] ${s.tool}`);
  }
}
