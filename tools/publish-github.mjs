import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const ghExe = 'C:\\Program Files\\GitHub CLI\\gh.exe';
const owner = 'vdrugg';
const repo = 'vaultbreak';

function gh(args, input = null) {
  return execFileSync(ghExe, args, {
    cwd: rootDir,
    input: input ? Buffer.from(input) : undefined,
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
  }).trim();
}

function ghJson(method, endpoint, bodyObj) {
  return JSON.parse(
    gh(['api', '--method', method, endpoint, '--input', '-'], JSON.stringify(bodyObj))
  );
}

function collectFiles(dir, base = '') {
  const results = [];
  const skip = new Set(['node_modules', 'dist-web', 'dist-electron', 'release', '.git']);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, rel));
    } else {
      results.push({ full, rel });
    }
  }
  return results;
}

async function main() {
  // 1. Check or create GitHub repository
  let exists = true;
  try {
    gh(['repo', 'view', `${owner}/${repo}`]);
  } catch {
    exists = false;
  }

  if (!exists) {
    console.log(`Creating repository ${owner}/${repo}...`);
    gh([
      'repo',
      'create',
      `${owner}/${repo}`,
      '--public',
      '--description',
      'VAULTBREAK — 3D Tactical Extraction Shooter & LAN Co-op Hideout Game (Three.js + Electron)',
    ]);
  }

  // Ensure initial commit exists via Contents API if repo is completely empty
  let headSha = null;
  try {
    const ref = JSON.parse(gh(['api', `repos/${owner}/${repo}/git/ref/heads/main`]));
    headSha = ref.object.sha;
  } catch {
    console.log('Initializing empty repository main branch...');
    const readmeContent = fs.readFileSync(path.join(rootDir, 'README.md')).toString('base64');
    const initRes = ghJson('PUT', `repos/${owner}/${repo}/contents/README.md`, {
      message: 'chore: initialize VAULTBREAK repository',
      content: readmeContent,
    });
    headSha = initRes.commit.sha;
  }

  // 2. Upload all source, art, docs, and screenshots via Git Data API (no git.exe needed!)
  const files = collectFiles(rootDir);
  console.log(`Uploading ${files.length} files as Git blobs...`);

  const treeEntries = [];
  for (let i = 0; i < files.length; i++) {
    const { full, rel } = files[i];
    const b64 = fs.readFileSync(full).toString('base64');
    const blob = ghJson('POST', `repos/${owner}/${repo}/git/blobs`, {
      content: b64,
      encoding: 'base64',
    });
    treeEntries.push({
      path: rel,
      mode: '100644',
      type: 'blob',
      sha: blob.sha,
    });
    if ((i + 1) % 10 === 0 || i === files.length - 1) {
      console.log(`Uploaded ${i + 1}/${files.length}`);
    }
  }

  const tree = ghJson('POST', `repos/${owner}/${repo}/git/trees`, {
    tree: treeEntries,
  });

  const commit = ghJson('POST', `repos/${owner}/${repo}/git/commits`, {
    message: 'feat: VAULTBREAK v1.0.0 — 3D PBR extraction shooter, LAN co-op & launcher',
    tree: tree.sha,
    parents: [headSha],
  });

  ghJson('PATCH', `repos/${owner}/${repo}/git/refs/heads/main`, {
    sha: commit.sha,
    force: true,
  });

  console.log(`Committed ${commit.sha} to https://github.com/${owner}/${repo}`);

  // 3. Upload Portable EXE to Release v1.0.0
  const exePath = path.join(rootDir, 'release', 'VAULTBREAK-1.0.0-portable.exe');
  if (fs.existsSync(exePath)) {
    try {
      gh(['release', 'delete', 'v1.0.0', '-R', `${owner}/${repo}`, '--yes']);
    } catch {}
    console.log('Creating GitHub Release v1.0.0 with portable .exe...');
    gh([
      'release',
      'create',
      'v1.0.0',
      exePath,
      '-R',
      `${owner}/${repo}`,
      '--title',
      'VAULTBREAK v1.0.0 — Windows Portable',
      '--notes',
      'Готовая сборка VAULTBREAK v1.0.0 с лаунчером, 3D PBR графикой (от Минимальных до Ультра настроек), процедурными районами, системой вайпов и LAN-кооперативом по Wi-Fi/хотспоту.',
    ]);
  }
  console.log('GitHub publish complete!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
