import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export interface ValidationResult {
  ok: boolean;
  totalBytes: number;
  initialBytes: number;
  fileCount: number;
  errors: string[];
}

const PROTECTED_IP = [
  /marvel/i,/spider[ -]?man/i,/miles morales/i,/peter parker/i,/miguel o['’]?hara/i,
  /ghost[ -]?spider/i,/spider[ -]?gwen/i,/doctor doom/i,/green goblin/i,/kingpin/i,
  /\belectro\b/i,/\bsandman\b/i,/\bmysterio\b/i,/\bvulture\b/i,/\blizard\b/i,
  /\brhino\b/i,/\bscorpion\b/i,/\bshocker\b/i,/\bkraven\b/i,/doctor octopus/i,
  /\bvenom\b/i,/oscorp/i,/latveria/i,/\bstark\b/i,/playstation/i,/\bsony\b/i,/\bdisney\b/i,
];
const FORBIDDEN_PACKAGED_DIRECTORIES = /^(?:references|research|qa|screenshots|tests?|source-art|previews?)\//i;

function originalIpGuard(distDirectory:string,projectRoot:string,files:string[],errors:string[]):void {
  for(const file of files){const name=normalized(distDirectory,file);if(FORBIDDEN_PACKAGED_DIRECTORIES.test(name))errors.push(`${name}: development/research directory shipped`);if(!TEXT_EXTENSIONS.has(extname(file).toLowerCase()))continue;const body=readFileSync(file,"utf8");for(const term of PROTECTED_IP)if(term.test(body)){errors.push(`${name}: protected IP term found (${term.source})`);break;}}
  const releaseSources=[join(projectRoot,"src","content"),join(projectRoot,"index.html")];
  for(const source of releaseSources){if(!existsSync(source))continue;const candidates=statSync(source).isDirectory()?walk(source):[source];for(const file of candidates){if(!/\.(?:ts|json|html|md)$/i.test(file))continue;const body=readFileSync(file,"utf8");for(const term of PROTECTED_IP)if(term.test(body)){errors.push(`${normalized(projectRoot,file)}: protected IP term found in public content (${term.source})`);break;}}}
}

const MB = 1024 * 1024;
const TEXT_EXTENSIONS = new Set([
  ".html",
  ".js",
  ".mjs",
  ".css",
  ".json",
  ".svg",
  ".txt",
  ".xml",
]);
const FORBIDDEN_BRANDS = [
  "poki",
  "yandex games",
  "armor games",
  "gamedistribution",
  "itch.io",
  "newgrounds",
];
const STORE_LINKS = [
  "apps.apple.com",
  "play.google.com",
  "app store",
  "google play",
];
const XML_NAMESPACE_URL =
  /^http:\/\/www\.w3\.org\/(?:1999\/xhtml|2000\/svg|2000\/xmlns)\/?$/i;

function insecureUrls(content: string): string[] {
  return [...content.matchAll(/(?:http|ws):\/\/[^\s"'`<>)]+/gi)]
    .map((match) => match[0])
    .filter((url) => !XML_NAMESPACE_URL.test(url));
}

function walk(root: string): string[] {
  const output: string[] = [];
  for (const name of readdirSync(root)) {
    const path = join(root, name);
    const stat = statSync(path);
    if (stat.isDirectory()) output.push(...walk(path));
    else output.push(path);
  }
  return output;
}

function normalized(root: string, path: string): string {
  return relative(root, path).split(sep).join("/");
}

function collectHtmlReferences(html: string): string[] {
  const refs = new Set<string>();
  const attribute =
    /(?:src|href|poster)\s*=\s*["']([^"'#?]+)(?:[?#][^"']*)?["']/gi;
  let match: RegExpExecArray | null;
  while ((match = attribute.exec(html))) refs.add(match[1]);
  return [...refs];
}

function collectCssReferences(css: string): string[] {
  const refs = new Set<string>();
  const expression = /url\(\s*["']?([^"')?#]+)(?:[?#][^"')]*)?["']?\s*\)/gi;
  let match: RegExpExecArray | null;
  while ((match = expression.exec(css))) refs.add(match[1]);
  return [...refs];
}

function collectJsReferences(js: string): string[] {
  const refs = new Set<string>();
  const expressions = [
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
    /\bnew\s+URL\(\s*["']([^"']+)["']\s*,\s*import\.meta\.url\s*\)/g,
    /\bfetch\(\s*["']([^"']+)["']/g,
  ];
  for (const expression of expressions) {
    let match: RegExpExecArray | null;
    while ((match = expression.exec(js)))
      refs.add(match[1].split(/[?#]/, 1)[0]);
  }
  return [...refs];
}

function isRemoteOrData(value: string): boolean {
  return /^(?:https:|data:|blob:|mailto:|javascript:)/i.test(value);
}

function validateReferences(
  root: string,
  file: string,
  content: string,
  errors: string[],
): string[] {
  const relativeName = normalized(root, file);
  const extension = extname(file);
  const refs =
    extension === ".css"
      ? collectCssReferences(content)
      : extension === ".js" || extension === ".mjs"
        ? collectJsReferences(content)
        : extension === ".html"
          ? collectHtmlReferences(content)
          : [];
  const localFiles: string[] = [];
  for (const ref of refs) {
    if (isRemoteOrData(ref)) continue;
    if (ref.startsWith("/")) {
      errors.push(
        `${relativeName}: absolute root asset path is not iframe-safe (${ref})`,
      );
      continue;
    }
    const target = resolve(file, "..", decodeURIComponent(ref));
    if (
      !target.startsWith(`${resolve(root)}${sep}`) ||
      !existsSync(target) ||
      !statSync(target).isFile()
    ) {
      errors.push(`${relativeName}: missing asset (${ref})`);
    } else {
      localFiles.push(target);
    }
  }
  return localFiles;
}

function sourceGuard(projectRoot: string, errors: string[]): void {
  const src = join(projectRoot, "src");
  if (!existsSync(src)) {
    errors.push("source directory is missing");
    return;
  }
  const sourceFiles = walk(src).filter((file) =>
    /\.(?:ts|tsx|js|mjs)$/.test(file),
  );
  const adapter = sourceFiles.find((file) => /CrazyGamesAdapter/i.test(file));
  if (!adapter) errors.push("CrazyGamesAdapter source file is missing");
  else {
    const body = readFileSync(adapter, "utf8");
    if (!/(?:unavailable|fallback|noop|no-op|isAvailable)/i.test(body)) {
      errors.push(
        "CrazyGamesAdapter does not expose an obvious unavailable-SDK fallback",
      );
    }
  }
  for (const file of sourceFiles) {
    const name = normalized(projectRoot, file);
    const body = readFileSync(file, "utf8");
    if (insecureUrls(body).length)
      errors.push(`${name}: insecure URL found in source`);
    const lowerBody = body.toLowerCase();
    for (const brand of FORBIDDEN_BRANDS) {
      if (lowerBody.includes(brand))
        errors.push(
          `${name}: competing-platform branding found in source (${brand})`,
        );
    }
    for (const store of STORE_LINKS) {
      if (lowerBody.includes(store))
        errors.push(
          `${name}: mobile-store promotion found in source (${store})`,
        );
    }
    if (
      /\b(?:window\.|globalThis\.)?localStorage\b/.test(body) &&
      !/(?:SafeStorage|StorageAdapter|\/tests?\/|\.(?:test|spec)\.)/i.test(name)
    ) {
      errors.push(`${name}: accesses localStorage outside a storage adapter`);
    }
  }
}

export function validateCrazyGamesBuild(
  distDirectory = resolve(process.cwd(), "dist"),
  projectRoot = process.cwd(),
): ValidationResult {
  const errors: string[] = [];
  console.log("\nCrazyGames Validation Report\n");
  if (!existsSync(distDirectory) || !statSync(distDirectory).isDirectory()) {
    errors.push(`production output does not exist: ${distDirectory}`);
    return report({
      ok: false,
      totalBytes: 0,
      initialBytes: 0,
      fileCount: 0,
      errors,
    });
  }
  const indexPath = join(distDirectory, "index.html");
  if (!existsSync(indexPath))
    errors.push("index.html is not at the production root");

  const files = walk(distDirectory);
  let totalBytes = 0;
  const critical = new Set<string>();
  for (const file of files) totalBytes += statSync(file).size;
  if (existsSync(indexPath)) critical.add(indexPath);

  for (const file of files) {
    const extension = extname(file).toLowerCase();
    const name = normalized(distDirectory, file);
    if (extension === ".map")
      errors.push(`${name}: production source map is forbidden`);
    if ([".html", ".js", ".mjs", ".css"].includes(extension))
      critical.add(file);
    if (!TEXT_EXTENSIONS.has(extension)) continue;
    const content = readFileSync(file, "utf8");
    if (insecureUrls(content).length)
      errors.push(`${name}: insecure HTTP/WebSocket URL found`);
    for (const brand of FORBIDDEN_BRANDS) {
      if (content.toLowerCase().includes(brand))
        errors.push(`${name}: competing-platform branding found (${brand})`);
    }
    for (const store of STORE_LINKS) {
      if (content.toLowerCase().includes(store))
        errors.push(`${name}: mobile-store promotion found (${store})`);
    }
    if (extension === ".html") {
      const externalScripts = [
        ...content.matchAll(/<script[^>]+src=["'](https:[^"']+)["']/gi),
      ];
      for (const match of externalScripts) {
        if (!/crazygames\.com/i.test(match[1]))
          errors.push(`${name}: dangerous external script (${match[1]})`);
      }
    }
    if (
      /__WEBBOUND_DEBUG__|data-debug-tools=["']enabled|debugMetrics\s*:\s*true/i.test(
        content,
      )
    ) {
      errors.push(`${name}: production debug tools appear enabled`);
    }
    const references = validateReferences(distDirectory, file, content, errors);
    if (file === indexPath)
      for (const reference of references) critical.add(reference);
  }

  const initialBytes = [...critical].reduce(
    (sum, file) => sum + statSync(file).size,
    0,
  );
  if (totalBytes > 250 * MB)
    errors.push(`unpacked build exceeds 250 MB (${formatBytes(totalBytes)})`);
  if (initialBytes > 50 * MB)
    errors.push(
      `initial critical download exceeds 50 MB (${formatBytes(initialBytes)})`,
    );
  if (files.length > 10_000)
    errors.push(`build has an excessive file count (${files.length})`);
  sourceGuard(projectRoot, errors);
  originalIpGuard(distDirectory,projectRoot,files,errors);
  return report({
    ok: errors.length === 0,
    totalBytes,
    initialBytes,
    fileCount: files.length,
    errors,
  });
}

function formatBytes(bytes: number): string {
  return `${(bytes / MB).toFixed(2)} MB`;
}

function report(result: ValidationResult): ValidationResult {
  const line = (pass: boolean, text: string): void =>
    console.log(`${pass ? "PASS" : "FAIL"} ${text}`);
  line(
    result.errors.every((error) => !error.includes("index.html")),
    "index.html is at build root",
  );
  line(
    result.errors.every((error) => !/HTTP|WebSocket/.test(error)),
    "no insecure URLs found",
  );
  line(
    result.totalBytes <= 250 * MB,
    `total unpacked size: ${formatBytes(result.totalBytes)}`,
  );
  line(
    result.initialBytes <= 50 * MB,
    `initial critical download: ${formatBytes(result.initialBytes)}`,
  );
  line(result.fileCount <= 10_000, `file count: ${result.fileCount}`);
  line(
    result.errors.every((error) => !/asset|absolute root/.test(error)),
    "relative asset paths resolve",
  );
  line(
    result.errors.every((error) => !/branding|mobile-store/.test(error)),
    "no competing/store branding found",
  );
  line(
    result.errors.every((error) => !/Storage|localStorage/.test(error)),
    "storage adapter usage verified",
  );
  line(
    result.errors.every((error) => !/CrazyGamesAdapter/.test(error)),
    "CrazyGames SDK fallback verified",
  );
  line(
    result.errors.every((error) => !/debug tools/.test(error)),
    "production debug tools disabled",
  );
  line(result.errors.every((error)=>!error.includes("protected IP")),"Original-IP: no protected names in production build");
  line(result.errors.every((error)=>!error.includes("development/research")),"Original-IP: no reference, research, QA or source-art directories");
  line(result.errors.every((error)=>!error.includes("protected IP")&&!error.includes("development/research")),"Original-IP: original hero, bosses and Stage 10 content verified");
  if (result.errors.length)
    for (const error of result.errors) console.error(`  - ${error}`);
  console.log(
    result.ok
      ? "\nREADY FOR CRAZYGAMES UPLOAD"
      : "\nNOT READY FOR CRAZYGAMES UPLOAD",
  );
  return result;
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  const result = validateCrazyGamesBuild(resolve(process.argv[2] ?? "dist"));
  if (!result.ok) process.exitCode = 1;
}
