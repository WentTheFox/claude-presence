// Maps OpenCode tool calls to the short activity text shown on Discord.
// OpenCode tool IDs are lower-case (read/write/edit/bash/...) and their input uses
// camelCase keys such as filePath, unlike Claude Code's PascalCase/file_path.

function getFilename(p) {
  if (!p || typeof p !== 'string') return '';
  const parts = p.replace(/\\/g, '/').split('/');
  return parts[parts.length - 1] || p;
}

function prettyToolName(name) {
  const tail = String(name).split(/[.:]/).pop() || String(name);
  return tail.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function getActivityDetail(toolName, toolInput) {
  const name = String(toolName || '').toLowerCase();
  const input = toolInput && typeof toolInput === 'object' ? toolInput : {};
  const file = getFilename(input.filePath || input.file_path || input.path);

  switch (name) {
    case 'write':
    case 'edit':
    case 'patch':
    case 'multiedit':
      return file ? `Editing ${file}` : 'Editing a file';
    case 'read':
      return file ? `Reading ${file}` : 'Reading a file';
    case 'bash':
    case 'shell':
    case 'terminal':
      return 'Running terminal command';
    case 'grep':
      return 'Searching codebase';
    case 'glob':
    case 'list':
    case 'find':
      return 'Finding files';
    case 'websearch':
      return 'Searching the web';
    case 'webfetch':
    case 'fetch':
      return 'Fetching web content';
    case 'task':
    case 'agent':
    case 'subagent':
      return 'Running subagent';
    case 'skill':
      return 'Using a skill';
    case 'todowrite':
    case 'todo_write':
      return 'Updating todo list';
    case 'todoread':
    case 'todo_read':
      return 'Reading todo list';
    case 'question':
      return 'Asking a question';
    default:
      return `Using ${toolName}`;
  }
}

module.exports = { getActivityDetail, prettyToolName };
