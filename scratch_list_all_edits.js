import fs from 'fs';
import path from 'path';

const brainDir = 'C:/Users/yogen/.gemini/antigravity-ide/brain';

if (!fs.existsSync(brainDir)) {
  console.log("Brain directory does not exist");
  process.exit(1);
}

const folders = fs.readdirSync(brainDir);
let allEdits = [];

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
            const args = tc.arguments || {};
            const targetFile = args.TargetFile || args.targetFile || '';
            allEdits.push({
              folder,
              step: obj.step_index,
              tool: tc.name,
              file: targetFile,
              instruction: args.Instruction || args.instruction || '',
              description: args.Description || args.description || '',
              timestamp: obj.timestamp || ''
            });
          }
        }
      }
    } catch(e) {
      // Ignore
    }
  }
}

// Sort allEdits by folder and step
allEdits.sort((a, b) => {
  if (a.folder !== b.folder) {
    return a.folder.localeCompare(b.folder);
  }
  return a.step - b.step;
});

console.log(`Total of ${allEdits.length} file editing actions found:`);
for (const edit of allEdits) {
  console.log(`[${edit.folder} # ${edit.step}] ${edit.tool} -> ${path.basename(edit.file)}`);
  if (edit.instruction) console.log(`  Instr: ${edit.instruction.substring(0, 100)}`);
  if (edit.description) console.log(`  Desc: ${edit.description.substring(0, 100)}`);
}
