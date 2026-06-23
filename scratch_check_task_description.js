import fs from 'fs';
import path from 'path';

const brainDir = 'C:/Users/yogen/.gemini/antigravity-ide/brain';
const folders = ['1c603765-7665-4519-86e5-44746dd43c52', '181c6607-315b-4357-9bb1-4094a73b01b6'];

for (const folder of folders) {
  const logFile = path.join(brainDir, folder, '.system_generated', 'logs', 'transcript.jsonl');
  if (!fs.existsSync(logFile)) continue;

  const lines = fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean);
  if (lines.length > 0) {
    try {
      const firstLine = JSON.parse(lines[0]);
      console.log(`=========================================`);
      console.log(`Folder: ${folder} / Step ${firstLine.step_index}`);
      console.log(`Type: ${firstLine.type}`);
      console.log(`Content:`);
      console.log(firstLine.content);
      console.log(`=========================================\n`);
    } catch(e) {}
  }
}
