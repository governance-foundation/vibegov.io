#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const {
  REPO_ROOT,
  RELEASE_FILE_MAP,
  RELEASE_TIMEZONE,
  SOURCE_REPO,
  getGitMetadata,
  getReleaseVersion,
} = require('./release-utils');

const artifactsRoot = path.join(REPO_ROOT, 'artifacts', 'release');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function removeDir(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function copyEntry(sourceRelative, targetRelative, destinationRoot) {
  const sourcePath = path.join(REPO_ROOT, sourceRelative);
  const targetPath = path.join(destinationRoot, targetRelative);

  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Missing release source: ${sourceRelative}`);
  }

  ensureDir(path.dirname(targetPath));
  fs.cpSync(sourcePath, targetPath, { recursive: true, force: true });
}

function createZip(bundleDir, zipPath, preserveRoot = false) {
  if (fs.existsSync(zipPath)) {
    fs.rmSync(zipPath, { force: true });
  }

  if (process.platform === 'win32' && !preserveRoot) {
    cp.execFileSync(
      'pwsh',
      [
        '-NoLogo',
        '-NoProfile',
        '-Command',
        `Compress-Archive -Path '${bundleDir.replace(/'/g, "''")}\\*' -DestinationPath '${zipPath.replace(/'/g, "''")}' -Force`,
      ],
      { cwd: REPO_ROOT, stdio: 'inherit' }
    );
    return;
  }

  const pythonZip = [
    'import os, sys, zipfile',
    'bundle_dir = sys.argv[1]',
    'zip_path = sys.argv[2]',
    'with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:',
    '    for current_root, directories, files in os.walk(bundle_dir):',
    '        directories.sort()',
    '        for file_name in sorted(files):',
    '            full_path = os.path.join(current_root, file_name)',
    '            rel_path = os.path.relpath(full_path, os.path.dirname(bundle_dir))',
    '            zf.write(full_path, rel_path)',
  ].join('\n');

  cp.execFileSync(process.platform === 'win32' ? 'python' : 'python3',
    ['-c', pythonZip, bundleDir, zipPath], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
  });
}

function buildFirstGlanceAsset(releaseDir, flatDir, version, versionFile) {
  const indexPath = path.join('static', 'skills', 'index.json');
  const index = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, indexPath), 'utf8'));
  const bundle = index.bundles.find((entry) => entry.id === 'first-glance');
  const included = [
    'LICENSE',
    ...bundle.skills.map((skill) => skill.path),
    'skills/first-glance',
    'tools/first-glance',
  ];
  const tracked = cp.execFileSync('git', ['ls-files', '-z', '--', ...included], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  }).split('\0').filter(Boolean);
  const required = [
    'LICENSE',
    ...bundle.skills.map((skill) => skill.path),
    'skills/first-glance/WORKFLOW.md',
    bundle.example.guide,
    bundle.example.dependencyFile,
    ...bundle.example.arguments.filter((argument) => argument.startsWith('tools/')),
  ];
  for (const file of required) {
    if (!tracked.includes(file)) throw new Error(`Missing tracked First Glance release file: ${file}`);
  }
  const bundleDir = path.join(releaseDir, `vibegov-first-glance-${version}`);
  for (const file of tracked) {
    const fullPath = path.join(REPO_ROOT, file);
    const realPath = fs.realpathSync(fullPath);
    if (!fs.lstatSync(fullPath).isFile() || realPath !== path.resolve(fullPath)) {
      throw new Error(`First Glance release files must be regular files: ${file}`);
    }
    copyEntry(file, file, bundleDir);
  }
  copyEntry(indexPath, path.join('skills', 'index.json'), bundleDir);
  fs.writeFileSync(path.join(bundleDir, 'VERSION.txt'), versionFile);
  fs.writeFileSync(path.join(bundleDir, 'README.md'), [
    '# VibeGov First Glance skills',
    '',
    'Read the [run guide](tools/first-glance/README.md) to generate and open the synthetic Trail Guide.',
    'See [VERSION.txt](VERSION.txt) for the exact release and source commit.',
    '',
    ...bundle.skills.map((skill) => `- [${skill.id}](${skill.path})`),
    '',
  ].join('\n'));
  const asset = path.join(flatDir, bundle.asset);
  createZip(bundleDir, asset, true);
  console.log(`Created First Glance skills asset: ${asset}`);
}

function walkFiles(dir, baseDir = dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath, baseDir));
    } else {
      files.push({
        fullPath,
        relativePath: path.relative(baseDir, fullPath).replace(/\\/g, '/'),
      });
    }
  }
  return files;
}

function flattenAssetName(targetPath, fileRelativePath = '') {
  const normalizedTarget = targetPath.replace(/\\/g, '/');
  if (normalizedTarget === 'agent.txt' || normalizedTarget === 'bootstrap.json') return normalizedTarget;
  if (['roles', 'v2'].includes(normalizedTarget)) return `${normalizedTarget}-${fileRelativePath.replace(/[\\/]/g, '-')}`;
  if (normalizedTarget === '.governance/rules') return path.posix.basename(fileRelativePath);
  if (normalizedTarget.startsWith('docs/')) return path.posix.basename(normalizedTarget);
  return normalizedTarget.replace(/[\\/]/g, '-');
}

function writeFlatAssets(flatDir) {
  const seen = new Set();

  for (const entry of RELEASE_FILE_MAP) {
    const sourcePath = path.join(REPO_ROOT, entry.source);
    const stat = fs.statSync(sourcePath);

    if (stat.isDirectory()) {
      for (const file of walkFiles(sourcePath)) {
        const flatName = flattenAssetName(entry.target, file.relativePath);
        if (seen.has(flatName)) {
          throw new Error(`Duplicate flat asset name generated: ${flatName}`);
        }
        seen.add(flatName);
        fs.copyFileSync(file.fullPath, path.join(flatDir, flatName));
      }
      continue;
    }

    const flatName = flattenAssetName(entry.target);
    if (seen.has(flatName)) {
      throw new Error(`Duplicate flat asset name generated: ${flatName}`);
    }
    seen.add(flatName);
    fs.copyFileSync(sourcePath, path.join(flatDir, flatName));
  }
}

function main() {
  const version = getReleaseVersion();
  const { commitSha, shortSha, branch } = getGitMetadata();
  const createdAt = new Date().toISOString();
  const releaseDir = path.join(artifactsRoot, version);
  const bundleName = `vibegov-${version}`;
  const bundleDir = path.join(releaseDir, bundleName);
  const flatDir = path.join(releaseDir, 'flat');
  const zipPath = path.join(releaseDir, `${bundleName}.zip`);

  removeDir(releaseDir);
  ensureDir(bundleDir);
  ensureDir(flatDir);

  for (const entry of RELEASE_FILE_MAP) {
    copyEntry(entry.source, entry.target, bundleDir);
  }

  writeFlatAssets(flatDir);

  const versionFile = [
    `version=${version}`,
    `commit=${commitSha}`,
    `shortSha=${shortSha}`,
    `branch=${branch}`,
    `sourceRepo=${SOURCE_REPO}`,
    `createdAt=${createdAt}`,
    `timeZone=${RELEASE_TIMEZONE}`,
    '',
  ].join('\n');

  fs.writeFileSync(path.join(bundleDir, 'VERSION.txt'), versionFile);
  fs.writeFileSync(path.join(flatDir, 'VERSION.txt'), versionFile);
  buildFirstGlanceAsset(releaseDir, flatDir, version, versionFile);

  const flatAssets = fs.readdirSync(flatDir).sort();

  const releaseInfo = {
    kind: 'vibegov-agent-release',
    version,
    bundleName,
    bundleDir,
    flatDir,
    zipPath,
    createdAt,
    branch,
    commitSha,
    shortSha,
    sourceRepo: SOURCE_REPO,
    includedPaths: RELEASE_FILE_MAP.map((entry) => entry.target.replace(/\\/g, '/')).concat('VERSION.txt'),
    flatAssets,
  };
  fs.writeFileSync(path.join(releaseDir, 'release-info.json'), JSON.stringify(releaseInfo, null, 2));

  createZip(bundleDir, zipPath);

  console.log(`Created VibeGov release bundle: ${zipPath}`);
  console.log(`Prepared flat release assets: ${flatDir}`);
}

main();
