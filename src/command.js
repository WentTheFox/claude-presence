const fs = require('fs');
const path = require('path');

// Cross-platform "is this command on PATH" check without spawning a shell.
function commandOnPath(name) {
  const exts = process.platform === 'win32'
    ? (process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';')
    : [''];
  for (const dir of String(process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      for (const candidate of [name + ext, name + ext.toLowerCase()]) {
        try {
          if (fs.existsSync(path.join(dir, candidate))) return true;
        } catch {}
      }
    }
  }
  return false;
}

module.exports = { commandOnPath };
