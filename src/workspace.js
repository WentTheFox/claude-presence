const { execSync } = require('child_process');
const os = require('os');
const path = require('path');

function git(cwd, args, timeout = 2000) {
  return execSync(args, {
    cwd,
    timeout,
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  }).trim();
}

// Project name and git metadata for a session's working directory. Never throws: a
// non-git directory, a missing git binary, or a slow filesystem all fall back to the
// folder name with no branch/remote.
function detectWorkspace(cwd) {
  const dir = cwd || process.cwd();
  let project = path.basename(dir) || dir;
  let branch = null;
  let root = null;
  let remote = null;

  try {
    branch = git(dir, 'git rev-parse --abbrev-ref HEAD');
  } catch {}

  try {
    root = git(dir, 'git rev-parse --show-toplevel');
    project = path.basename(root) || project;
  } catch {}

  if (root) {
    try {
      remote = require('./repo').githubUrl(git(dir, 'git remote get-url origin'));
    } catch {}
  }

  // Don't expose user directory names (e.g. "david", "john")
  const home = os.homedir();
  if (dir === home || dir === home.replace(/\\/g, '/')) {
    project = 'Home';
  }

  return { project, branch, dir, root, remote };
}

module.exports = { detectWorkspace };
