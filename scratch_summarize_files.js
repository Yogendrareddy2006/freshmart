import fs from 'fs';
import path from 'path';

const brainDir = 'C:/Users/yogen/.gemini/antigravity-ide/brain';
const folders = ['1c603765-7665-4519-86e5-44746dd43c52', '181c6607-315b-4357-9bb1-4094a73b01b6'];

function cleanString(str) {
  if (!str) return '';
  if (typeof str !== 'string') return String(str);
  let cleaned = str.trim();
  if (cleaned.startsWith('"') && cleaned.endsWith('"')) {
    cleaned = cleaned.substring(1, cleaned.length - 1);
  }
  return cleaned.replace(/\\+/g, '/');
}

const edits = [];
for (const folder of folders) {
  const logFile = path.join(brainDir, folder, '.system_generated', 'logs', 'transcript.jsonl');
  if (!fs.existsSync(logFile)) continue;

  const lines = fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean);
  for (const line of lines) {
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
              edits.push({ folder, step: obj.step_index, file: targetFile, tool: tc.name });
            }
          }
        }
      }
    } catch(e) {}
  }
}

const fileMap = {};
for (const edit of edits) {
  const normalized = edit.file.toLowerCase();
  if (!fileMap[normalized]) {
    fileMap[normalized] = {
      path: edit.file,
      edits: []
    };
  }
  fileMap[normalized].edits.push(edit);
}

console.log("Files modified in the specified tasks:");
for (const key of Object.keys(fileMap)) {
  const info = fileMap[key];
  console.log(`- ${info.path}`);
  for (const e of info.edits) {
    console.log(`    [${e.folder} # ${e.step}] ${e.tool}`);
  }
}
