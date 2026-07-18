import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { spawnSync } from "node:child_process";
import { deflateRawSync } from "node:zlib";
import { createHash } from "node:crypto";
import { validateCrazyGamesBuild } from "./validate-crazygames-build";

const projectRoot = process.cwd();
const dist = resolve(projectRoot, "dist");
const release = resolve(projectRoot, "release");
const archive = join(release, "fallen-gate-heavens-ruin-crazygames.zip");

function run(command: string, args: string[]): void {
  console.log(`\n> ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    cwd: projectRoot,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(
      `${command} ${args.join(" ")} failed with exit code ${result.status ?? "unknown"}`,
    );
}

function walk(root: string): string[] {
  const output: string[] = [];
  for (const name of readdirSync(root)) {
    const path = join(root, name);
    if (statSync(path).isDirectory()) output.push(...walk(path));
    else output.push(path);
  }
  return output;
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date): { date: number; time: number } {
  const year = Math.max(1980, date.getFullYear());
  return {
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
    time:
      (date.getHours() << 11) |
      (date.getMinutes() << 5) |
      (date.getSeconds() >> 1),
  };
}

function createZip(root: string, target: string): string[] {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  const names: string[] = [];
  let offset = 0;
  for (const file of walk(root).sort()) {
    const name = relative(root, file).split(sep).join("/");
    const nameBuffer = Buffer.from(name);
    const source = readFileSync(file);
    const compressed = deflateRawSync(source, { level: 9 });
    const checksum = crc32(source);
    const stamp = dosDateTime(statSync(file).mtime);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(stamp.time, 10);
    local.writeUInt16LE(stamp.date, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(source.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);
    localParts.push(local, nameBuffer, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x0314, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(stamp.time, 12);
    central.writeUInt16LE(stamp.date, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(source.length, 24);
    central.writeUInt16LE(nameBuffer.length, 28);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, nameBuffer);
    offset += local.length + nameBuffer.length + compressed.length;
    names.push(name);
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(names.length, 8);
  end.writeUInt16LE(names.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  writeFileSync(target, Buffer.concat([...localParts, ...centralParts, end]));
  return names;
}

function readZipEntries(target: string): string[] {
  const zip = readFileSync(target);
  let endOffset = -1;
  for (
    let offset = zip.length - 22;
    offset >= Math.max(0, zip.length - 65_557);
    offset -= 1
  ) {
    if (zip.readUInt32LE(offset) === 0x06054b50) {
      endOffset = offset;
      break;
    }
  }
  if (endOffset < 0) throw new Error("generated archive has no ZIP end record");
  const count = zip.readUInt16LE(endOffset + 10);
  let cursor = zip.readUInt32LE(endOffset + 16);
  const names: string[] = [];
  for (let index = 0; index < count; index += 1) {
    if (zip.readUInt32LE(cursor) !== 0x02014b50)
      throw new Error("generated archive has an invalid central directory");
    const nameLength = zip.readUInt16LE(cursor + 28);
    const extraLength = zip.readUInt16LE(cursor + 30);
    const commentLength = zip.readUInt16LE(cursor + 32);
    names.push(
      zip.subarray(cursor + 46, cursor + 46 + nameLength).toString("utf8"),
    );
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return names;
}

function main(): void {
  rmSync(release, { recursive: true, force: true });
  mkdirSync(release, { recursive: true });
  run("npm", ["run", "typecheck"]);
  run("npm", ["run", "lint"]);
  run("npm", ["test"]);
  run("npm", ["run", "build"]);
  run("npm", ["run", "test:e2e"]);
  const validation = validateCrazyGamesBuild(dist, projectRoot);
  if (!validation.ok) throw new Error("CrazyGames validation failed");
  if (!existsSync(join(dist, "index.html")))
    throw new Error("dist/index.html is missing");
  const writtenEntries = createZip(dist, archive);
  const entries = readZipEntries(archive);
  if (
    entries.length !== writtenEntries.length ||
    entries.some((entry, index) => entry !== writtenEntries[index])
  ) {
    throw new Error("archive contents differ from production build");
  }
  if (!entries.includes("index.html"))
    throw new Error("archive does not contain index.html at its root");
  if (entries.some((name) => /^(?:dist|build|fallen-gate)\//.test(name))) {
    throw new Error("archive contains an unexpected wrapper directory");
  }
  if (entries.some((name) => name.endsWith(".map")))
    throw new Error("archive contains source maps");
  console.log(`\nArchive: ${archive}`);
  console.log(`Files: ${entries.length}`);
  console.log(
    `ZIP size: ${(statSync(archive).size / (1024 * 1024)).toFixed(2)} MB`,
  );
  console.log(
    `Unpacked size: ${(validation.totalBytes / (1024 * 1024)).toFixed(2)} MB`,
  );
  console.log(
    `Initial download estimate: ${(validation.initialBytes / (1024 * 1024)).toFixed(2)} MB`,
  );
  console.log(
    `SHA-256: ${createHash("sha256").update(readFileSync(archive)).digest("hex")}`,
  );
  console.log("Verified: index.html is at ZIP root");
}

try {
  main();
} catch (error) {
  console.error(
    `\nPackaging failed: ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
}
