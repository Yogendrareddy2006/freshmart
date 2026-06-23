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
      if (obj.type === 'USER_INPUT') {
        const text = obj.content || '';
        if (text.toLowerCase().includes('map') || 
            text.toLowerCase().includes('address') || 
            text.toLowerCase().includes('autocomplete') ||
            text.toLowerCase().includes('leaflet') ||
            text.toLowerCase().includes('ola')) {
          console.log(`[Folder ${folder} / Step ${obj.step_index}] USER INPUT:`);
          console.log(text.substring(0, 300));
          console.log("------------------------------------------");
        }
      }
    } catch(e) {
      // Ignore
    }
  }
}
