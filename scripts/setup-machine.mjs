import { execSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { arch, platform } from "node:os";
import { resolve } from "node:path";

const root = process.cwd();

// 1. Setup OpenSERP (v0.8.22)
const openserpDir = resolve(root, "references/bin/openserp");
mkdirSync(openserpDir, { recursive: true });

const osLower =
  platform() === "win32"
    ? "windows"
    : platform() === "darwin"
      ? "darwin"
      : "linux";
const archGo = arch() === "arm64" ? "arm64" : "amd64";
const openserpBinName = platform() === "win32" ? "openserp.exe" : "openserp";
const openserpTarget = resolve(openserpDir, openserpBinName);

if (existsSync(openserpTarget)) {
  console.log(`✓ OpenSERP binary already installed at ${openserpTarget}`);
} else {
  const version = "0.8.22";
  const archiveUrl = `https://github.com/karust/openserp/releases/download/v${version}/openserp-${osLower}-${archGo}-${version}.tgz`;
  console.log(`⏳ Downloading OpenSERP (${osLower}-${archGo})...`);
  execSync(`curl -L "${archiveUrl}" -o openserp.tgz && tar -xzf openserp.tgz`, {
    cwd: openserpDir,
    stdio: "inherit",
  });
  rmSync(resolve(openserpDir, "openserp.tgz"), { force: true });
  console.log(`✓ OpenSERP ready at ${openserpTarget}`);
}

// 2. Setup SpecStory CLI (v2.17.0) for cross-machine chat Markdown sync
const specstoryDir = resolve(root, "references/bin/specstory");
mkdirSync(specstoryDir, { recursive: true });

const osTitle =
  platform() === "win32"
    ? "Windows"
    : platform() === "darwin"
      ? "Darwin"
      : "Linux";
const archSpec = arch() === "arm64" ? "arm64" : "x86_64";
const specstoryBinName = platform() === "win32" ? "specstory.exe" : "specstory";
const specstoryTarget = resolve(specstoryDir, specstoryBinName);

if (existsSync(specstoryTarget)) {
  console.log(`✓ SpecStory CLI already installed at ${specstoryTarget}`);
} else {
  const specVersion = "2.17.0";
  const ext = platform() === "win32" ? "zip" : "tar.gz";
  const archiveFile = `specstory.${ext}`;
  const specUrl = `https://github.com/specstoryai/getspecstory/releases/download/v${specVersion}/SpecStoryCLI_${osTitle}_${archSpec}.${ext}`;
  console.log(`⏳ Downloading SpecStory CLI v${specVersion} (${osTitle}_${archSpec})...`);
  const extractCmd =
    ext === "zip" ? `tar -xf ${archiveFile}` : `tar -xzf ${archiveFile}`;
  execSync(`curl -L "${specUrl}" -o ${archiveFile} && ${extractCmd}`, {
    cwd: specstoryDir,
    stdio: "inherit",
  });
  rmSync(resolve(specstoryDir, archiveFile), { force: true });
  if (platform() !== "win32") {
    execSync(`chmod +x "${specstoryBinName}"`, { cwd: specstoryDir });
  }
  console.log(`✓ SpecStory CLI ready at ${specstoryTarget}`);
}
