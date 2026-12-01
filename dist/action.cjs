var __create = Object.create;
var __getProtoOf = Object.getPrototypeOf;
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
function __accessProp(key) {
  return this[key];
}
var __toESMCache_node;
var __toESMCache_esm;
var __toESM = (mod, isNodeMode, target) => {
  var canCache = mod != null && typeof mod === "object";
  if (canCache) {
    var cache = isNodeMode ? __toESMCache_node ??= new WeakMap : __toESMCache_esm ??= new WeakMap;
    var cached = cache.get(mod);
    if (cached)
      return cached;
  }
  target = mod != null ? __create(__getProtoOf(mod)) : {};
  const to = isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", { value: mod, enumerable: true }) : target;
  if (mod && typeof mod === "object" || typeof mod === "function") {
    for (let key of __getOwnPropNames(mod))
      if (!__hasOwnProp.call(to, key))
        __defProp(to, key, {
          get: __accessProp.bind(mod, key),
          enumerable: true
        });
  }
  if (canCache)
    cache.set(mod, to);
  return to;
};

// src/action.ts
var import_node_fs3 = __toESM(require("node:fs"));
var import_node_os2 = __toESM(require("node:os"));
var import_node_path3 = __toESM(require("node:path"));
// ../auditdeck/src/config/polar.ts
var POLAR_API_BASE = process.env.AUDITDECK_POLAR_API_BASE || "https://api.polar.sh";
var DEFAULT_POLAR_ORG_ID = process.env.AUDITDECK_POLAR_ORG_ID || "39f0b7ec-7230-4e14-8c05-f3dacb9b49c1";
var DEFAULT_POLAR_PRO_CHECKOUT_URL = process.env.AUDITDECK_POLAR_PRO_CHECKOUT_URL || "https://buy.polar.sh/polar_cl_ZRLokSvuP7MotMoiBE87tZgbO22LNIywhvhKW0RVv95";
var DEFAULT_POLAR_AGENCY_CHECKOUT_URL = process.env.AUDITDECK_POLAR_AGENCY_CHECKOUT_URL || "https://buy.polar.sh/polar_cl_n0PymyNF5am2jVj8kTEUYJI4aA7MWDnLKpZez0tcskm";
function getPolarConfig() {
  return {
    apiBase: process.env.AUDITDECK_POLAR_API_BASE || POLAR_API_BASE,
    organizationId: process.env.AUDITDECK_POLAR_ORG_ID || DEFAULT_POLAR_ORG_ID,
    proCheckoutUrl: process.env.AUDITDECK_POLAR_PRO_CHECKOUT_URL || DEFAULT_POLAR_PRO_CHECKOUT_URL,
    agencyCheckoutUrl: process.env.AUDITDECK_POLAR_AGENCY_CHECKOUT_URL || DEFAULT_POLAR_AGENCY_CHECKOUT_URL
  };
}
// ../auditdeck/src/audit/scanner.ts
var import_node_child_process = require("node:child_process");
var import_node_fs = __toESM(require("node:fs"), 1);
var import_node_path = __toESM(require("node:path"), 1);
var SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  ".next",
  ".nuxt",
  ".svelte-kit",
  "target",
  "vendor",
  "__pycache__",
  ".venv",
  "venv",
  ".test-build",
  "coverage",
  ".turbo"
]);
var SOURCE_EXTS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".py",
  ".go",
  ".rs",
  ".java",
  ".kt",
  ".rb",
  ".php",
  ".cs",
  ".cpp",
  ".c",
  ".h",
  ".swift",
  ".vue",
  ".svelte",
  ".sql",
  ".sh"
]);
var TEXT_SCAN_EXTS = new Set([
  ...SOURCE_EXTS,
  ".json",
  ".yaml",
  ".yml",
  ".toml",
  ".env",
  ".ini",
  ".cfg",
  ".conf",
  ".xml",
  ".md",
  ".txt",
  ".dockerfile"
]);
var SECRET_RULES = [
  {
    id: "SEC-AWS-KEY",
    title: "Hardcoded AWS Access Key ID",
    severity: "CRITICAL",
    regex: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/,
    remediation: "Revoke the IAM access key immediately in AWS Console and inject credentials via environment variables or IAM roles."
  },
  {
    id: "SEC-STRIPE-LIVE",
    title: "Hardcoded Stripe Live Secret Key",
    severity: "CRITICAL",
    regex: /\bsk_live_[0-9a-zA-Z]{20,}\b/,
    remediation: "Roll the Stripe live key immediately in the Stripe Dashboard and load it strictly from secret manager/env."
  },
  {
    id: "SEC-GITHUB-TOKEN",
    title: "Hardcoded GitHub Personal Access Token",
    severity: "CRITICAL",
    regex: /\b(ghp_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{30,})\b/,
    remediation: "Revoke the GitHub token in Developer Settings and use short-lived OIDC or repository secrets."
  },
  {
    id: "SEC-PRIVATE-KEY",
    title: "Committed Private Key Material",
    severity: "CRITICAL",
    regex: /-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
    remediation: "Remove the private key from repository and git history, rotate the key pair, and mount keys at runtime."
  },
  {
    id: "SEC-AI-API-KEY",
    title: "Hardcoded AI Provider API Key",
    severity: "HIGH",
    regex: /\b(sk-ant-api[0-9A-Za-z_-]{20,}|sk-proj-[0-9A-Za-z_-]{20,})\b/,
    remediation: "Rotate the API key in the provider dashboard and move it to `.env` (excluded via `.gitignore`)."
  },
  {
    id: "SEC-DB-CRED",
    title: "Hardcoded Database Connection Password",
    severity: "HIGH",
    regex: /\b(postgres|postgresql|mysql|mongodb(\+srv)?|redis):\/\/[^:\s/]+:[^@\s$<{]{6,}@[^\s"'`]+/i,
    remediation: "Move database connection strings to runtime environment variables (`DATABASE_URL`) and rotate credentials."
  }
];
function walkRepo(root, maxFiles = 6000) {
  const out = [];
  const stack = [root];
  while (stack.length > 0 && out.length < maxFiles) {
    const dir = stack.pop();
    let entries;
    try {
      entries = import_node_fs.default.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (out.length >= maxFiles)
        break;
      const full = import_node_path.default.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name))
          continue;
        stack.push(full);
      } else if (entry.isFile()) {
        out.push(full);
      }
    }
  }
  return out;
}
function safeGit(cwd, args) {
  try {
    return import_node_child_process.execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 4000
    }).trim();
  } catch {
    return null;
  }
}
function gradeFromScore(score) {
  if (score >= 88)
    return "A";
  if (score >= 76)
    return "B";
  if (score >= 62)
    return "C";
  if (score >= 48)
    return "D";
  return "F";
}
function penaltyForSeverity(sev) {
  switch (sev) {
    case "CRITICAL":
      return 30;
    case "HIGH":
      return 18;
    case "MEDIUM":
      return 9;
    case "LOW":
      return 4;
    default:
      return 0;
  }
}
function rankSeverity(sev) {
  switch (sev) {
    case "CRITICAL":
      return 0;
    case "HIGH":
      return 1;
    case "MEDIUM":
      return 2;
    case "LOW":
      return 3;
    case "PASS":
      return 4;
  }
}
function scanSecretsInRepo(targetDir) {
  const abs = import_node_path.default.resolve(targetDir);
  const files = walkRepo(abs);
  const findings = [];
  const seenKey = new Set;
  for (const full of files) {
    const rel = import_node_path.default.relative(abs, full).replace(/\\/g, "/");
    const base = import_node_path.default.basename(full);
    const ext = import_node_path.default.extname(full).toLowerCase();
    if (/^\.env(\.[a-z0-9_-]+)?$/i.test(base) && !/(example|sample|template|dist|test)$/i.test(base)) {
      findings.push({
        id: "SEC-DOTENV-PRESENT",
        pillar: "security",
        severity: "HIGH",
        title: `Live environment file present (${rel})`,
        detail: "Non-template `.env` file detected in repository tree. Verify it is git-ignored and excluded from client handover archives.",
        file: rel,
        remediation: "Ensure `.env*` (except `.env.example`) is listed in `.gitignore` and provide a sanitized `.env.example` for handover.",
        effort: "Quick Win (<1h)"
      });
    }
    const shouldRead = TEXT_SCAN_EXTS.has(ext) || base === "Dockerfile" || base.startsWith(".env");
    if (!shouldRead)
      continue;
    let stat;
    try {
      stat = import_node_fs.default.statSync(full);
    } catch {
      continue;
    }
    if (stat.size > 512 * 1024)
      continue;
    let content;
    try {
      content = import_node_fs.default.readFileSync(full, "utf8");
    } catch {
      continue;
    }
    if (content.includes("\x00"))
      continue;
    const lines = content.split(/\r?\n/);
    for (let i = 0;i < lines.length; i += 1) {
      const line = lines[i];
      for (const rule of SECRET_RULES) {
        const m = line.match(rule.regex);
        if (!m)
          continue;
        const sample = m[0];
        if (/example|placeholder|xxxx|0000|dummy|fake|your_/i.test(sample))
          continue;
        const dedup = `${rule.id}:${rel}:${i + 1}`;
        if (seenKey.has(dedup))
          continue;
        seenKey.add(dedup);
        const masked = sample.length > 8 ? `${sample.slice(0, 4)}***${sample.slice(-3)}` : "***redacted***";
        findings.push({
          id: rule.id,
          pillar: "security",
          severity: rule.severity,
          title: rule.title,
          detail: `Detected potential secret (${masked}) at ${rel}:${i + 1}. Raw value masked for safety.`,
          file: rel,
          line: i + 1,
          remediation: rule.remediation,
          effort: "Quick Win (<1h)"
        });
      }
    }
  }
  return findings;
}
function auditRepository(targetDir, options) {
  const abs = import_node_path.default.resolve(targetDir);
  if (!import_node_fs.default.existsSync(abs) || !import_node_fs.default.statSync(abs).isDirectory()) {
    throw new Error(`Target directory does not exist: ${abs}`);
  }
  const files = walkRepo(abs);
  const relFiles = files.map((f) => import_node_path.default.relative(abs, f).replace(/\\/g, "/"));
  const relSet = new Set(relFiles.map((r) => r.toLowerCase()));
  let sourceFiles = 0;
  let totalLines = 0;
  let testFileCount = 0;
  const fileSizes = [];
  for (let i = 0;i < files.length; i += 1) {
    const full = files[i];
    const rel = relFiles[i];
    const ext = import_node_path.default.extname(full).toLowerCase();
    if (!SOURCE_EXTS.has(ext))
      continue;
    sourceFiles += 1;
    if (/(^|\/)(__tests__|tests?|spec)\//i.test(rel) || /\.(test|spec)\.[^.]+$/i.test(rel)) {
      testFileCount += 1;
    }
    try {
      const st = import_node_fs.default.statSync(full);
      if (st.size <= 1024 * 1024) {
        const lines = import_node_fs.default.readFileSync(full, "utf8").split(/\r?\n/).length;
        totalLines += lines;
        fileSizes.push({ path: rel, lines });
      }
    } catch {}
  }
  fileSizes.sort((a, b) => b.lines - a.lines);
  const largestFiles = fileSizes.slice(0, 5);
  const findings = [];
  const secretFindings = scanSecretsInRepo(abs);
  findings.push(...secretFindings);
  if (secretFindings.length === 0) {
    findings.push({
      id: "SEC-NO-LEAKED-SECRETS",
      pillar: "security",
      severity: "PASS",
      title: "No hardcoded API keys or private keys detected",
      detail: `Scanned ${files.length} files for AWS, Stripe, GitHub, AI provider keys, private keys, and DB passwords.`,
      remediation: "Keep pre-commit secret scanning enabled in CI.",
      effort: "Ongoing"
    });
  }
  if (!relSet.has(".gitignore")) {
    findings.push({
      id: "SEC-NO-GITIGNORE",
      pillar: "security",
      severity: "MEDIUM",
      title: "Missing .gitignore file",
      detail: "Without a `.gitignore`, local `.env` files, build artifacts, and editor caches are easily committed by mistake.",
      remediation: "Add a standard `.gitignore` covering `.env*`, dependency caches, and build directories.",
      effort: "Quick Win (<1h)"
    });
  } else {
    const gi = import_node_fs.default.readFileSync(import_node_path.default.join(abs, ".gitignore"), "utf8");
    if (!/\.env/i.test(gi)) {
      findings.push({
        id: "SEC-GITIGNORE-NO-ENV",
        pillar: "security",
        severity: "LOW",
        title: ".gitignore does not explicitly exclude .env files",
        detail: "Adding `.env` and `.env.local` to `.gitignore` reduces risk of accidental credential leaks during client maintenance.",
        file: ".gitignore",
        remediation: "Append `.env` and `.env*.local` to `.gitignore`.",
        effort: "Quick Win (<1h)"
      });
    }
  }
  const dockerPath = import_node_path.default.join(abs, "Dockerfile");
  const hasDocker = import_node_fs.default.existsSync(dockerPath);
  if (hasDocker) {
    const dockerText = import_node_fs.default.readFileSync(dockerPath, "utf8");
    if (/^FROM\s+\S+:latest\b/im.test(dockerText)) {
      findings.push({
        id: "SEC-DOCKER-LATEST",
        pillar: "security",
        severity: "MEDIUM",
        title: "Dockerfile uses mutable `:latest` base image tag",
        detail: "Mutable image tags make production builds non-reproducible during client handover.",
        file: "Dockerfile",
        remediation: "Pin base images to an explicit major.minor version or SHA256 digest.",
        effort: "Quick Win (<1h)"
      });
    }
  }
  const ecosystems = [];
  let dependencyCount = 0;
  let devDependencyCount = 0;
  let hasLockfile = false;
  const pkgPath = import_node_path.default.join(abs, "package.json");
  if (import_node_fs.default.existsSync(pkgPath)) {
    ecosystems.push("Node.js");
    hasLockfile = hasLockfile || relSet.has("package-lock.json") || relSet.has("pnpm-lock.yaml") || relSet.has("yarn.lock") || relSet.has("bun.lock") || relSet.has("bun.lockb");
    try {
      const pkg = JSON.parse(import_node_fs.default.readFileSync(pkgPath, "utf8"));
      const deps = pkg.dependencies ?? {};
      const devDeps = pkg.devDependencies ?? {};
      dependencyCount += Object.keys(deps).length;
      devDependencyCount += Object.keys(devDeps).length;
      const wildcards = Object.entries({ ...deps, ...devDeps }).filter(([, v]) => v === "*" || v === "latest");
      if (wildcards.length > 0) {
        findings.push({
          id: "DEP-WILDCARD-VERSION",
          pillar: "dependencies",
          severity: "HIGH",
          title: `Unpinned wildcard/latest dependency versions (${wildcards.length})`,
          detail: `Packages with unpinned versions: ${wildcards.map(([k]) => k).slice(0, 6).join(", ")}.`,
          file: "package.json",
          remediation: "Pin all dependencies to explicit semver ranges and regenerate the lockfile.",
          effort: "Quick Win (<1h)"
        });
      }
      if (!pkg.engines?.node) {
        findings.push({
          id: "DEP-NO-NODE-ENGINE",
          pillar: "dependencies",
          severity: "LOW",
          title: "No `engines.node` version specified in package.json",
          detail: "Specifying the supported Node.js runtime prevents onboarding/deployment mismatches for the receiving team.",
          file: "package.json",
          remediation: 'Add `"engines": { "node": ">=20.0.0" }` (matching CI) to `package.json`.',
          effort: "Quick Win (<1h)"
        });
      }
    } catch {
      findings.push({
        id: "DEP-INVALID-PKG",
        pillar: "dependencies",
        severity: "HIGH",
        title: "Malformed package.json",
        detail: "Could not parse `package.json` as valid JSON.",
        file: "package.json",
        remediation: "Fix JSON syntax errors in `package.json`.",
        effort: "Quick Win (<1h)"
      });
    }
  }
  if (relSet.has("pyproject.toml") || relSet.has("requirements.txt")) {
    ecosystems.push("Python");
    hasLockfile = hasLockfile || relSet.has("uv.lock") || relSet.has("poetry.lock") || relSet.has("pipfile.lock");
  }
  if (relSet.has("cargo.toml")) {
    ecosystems.push("Rust");
    hasLockfile = hasLockfile || relSet.has("cargo.lock");
  }
  if (relSet.has("go.mod")) {
    ecosystems.push("Go");
    hasLockfile = hasLockfile || relSet.has("go.sum");
  }
  if (ecosystems.length > 0 && !hasLockfile) {
    findings.push({
      id: "DEP-MISSING-LOCKFILE",
      pillar: "dependencies",
      severity: "HIGH",
      title: "Missing dependency lockfile",
      detail: `Detected ${ecosystems.join(", ")} manifest(s) without a committed lockfile, risking non-deterministic installs.`,
      remediation: "Commit the package manager lockfile (`package-lock.json`, `pnpm-lock.yaml`, `uv.lock`, `Cargo.lock`, or `go.sum`).",
      effort: "Quick Win (<1h)"
    });
  } else if (hasLockfile) {
    findings.push({
      id: "DEP-LOCKFILE-OK",
      pillar: "dependencies",
      severity: "PASS",
      title: "Deterministic dependency lockfile committed",
      detail: `Verified committed lockfile for ${ecosystems.join(", ")} (${dependencyCount} runtime / ${devDependencyCount} dev deps).`,
      remediation: "Run automated dependency vulnerability audits in CI.",
      effort: "Ongoing"
    });
  }
  const hasCi = relFiles.some((r) => /^\.github\/workflows\/.+\.(ya?ml)$/i.test(r)) || relSet.has(".gitlab-ci.yml") || relSet.has("jenkinsfile") || relSet.has(".circleci/config.yml");
  const hasTests = testFileCount > 0;
  if (!hasCi) {
    findings.push({
      id: "CI-MISSING",
      pillar: "testing_ci",
      severity: "HIGH",
      title: "No CI/CD workflow configuration detected",
      detail: "No GitHub Actions, GitLab CI, Jenkins, or CircleCI pipeline found in the repository.",
      remediation: "Add a CI pipeline running typecheck, linter, and automated test suite on every push and pull request.",
      effort: "Half Day"
    });
  } else {
    findings.push({
      id: "CI-PRESENT",
      pillar: "testing_ci",
      severity: "PASS",
      title: "Automated CI/CD pipeline configured",
      detail: "Continuous integration workflow files are present in the repository.",
      remediation: "Ensure branch protection requires CI checks before merging.",
      effort: "Ongoing"
    });
  }
  if (!hasTests) {
    findings.push({
      id: "TEST-NONE",
      pillar: "testing_ci",
      severity: "HIGH",
      title: "No automated test files detected",
      detail: "No `*.test.*`, `*.spec.*`, or `tests/` files were found, increasing regression risk during client handover.",
      remediation: "Add smoke and regression tests for critical business paths before final client sign-off.",
      effort: "1-2 Days"
    });
  } else {
    findings.push({
      id: "TEST-PRESENT",
      pillar: "testing_ci",
      severity: "PASS",
      title: `Automated test suite present (${testFileCount} test file${testFileCount === 1 ? "" : "s"})`,
      detail: "Automated test files detected across the repository.",
      remediation: "Track test execution in CI and maintain coverage on core modules.",
      effort: "Ongoing"
    });
  }
  const tsconfigPath = import_node_path.default.join(abs, "tsconfig.json");
  if (import_node_fs.default.existsSync(tsconfigPath)) {
    const tsRaw = import_node_fs.default.readFileSync(tsconfigPath, "utf8");
    if (!/"strict"\s*:\s*true/.test(tsRaw)) {
      findings.push({
        id: "QUAL-TS-NON-STRICT",
        pillar: "testing_ci",
        severity: "MEDIUM",
        title: "TypeScript strict mode is not enabled",
        detail: '`tsconfig.json` does not set `"strict": true`, allowing implicit `any` and nullability bugs.',
        file: "tsconfig.json",
        remediation: 'Enable `"strict": true` in `tsconfig.json` and fix resulting type issues.',
        effort: "Half Day"
      });
    }
  }
  const isGitRepo = safeGit(abs, ["rev-parse", "--is-inside-work-tree"]) === "true";
  let totalCommits = 0;
  let commitsLast90d = 0;
  let contributors = 0;
  let topAuthorSharePct = 0;
  let busFactor = 0;
  let defaultBranch;
  let latestCommitDate;
  let detectedRepoName = options?.repoName || import_node_path.default.basename(abs);
  if (isGitRepo) {
    const remote = safeGit(abs, ["config", "--get", "remote.origin.url"]);
    if (!options?.repoName && remote) {
      const m = remote.match(/([^/:]+?)(?:\.git)?$/);
      if (m && m[1])
        detectedRepoName = m[1];
    }
    defaultBranch = safeGit(abs, ["rev-parse", "--abbrev-ref", "HEAD"]) || undefined;
    latestCommitDate = safeGit(abs, ["log", "-1", "--format=%cs"]) || undefined;
    totalCommits = Number(safeGit(abs, ["rev-list", "--count", "HEAD"]) || 0);
    commitsLast90d = Number(safeGit(abs, ["rev-list", "--count", "--since=90 days ago", "HEAD"]) || 0);
    const shortlog = safeGit(abs, ["shortlog", "-sn", "HEAD"]);
    if (shortlog) {
      const counts = shortlog.split(/\r?\n/).map((l) => Number(l.trim().split(/\s+/)[0])).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => b - a);
      contributors = counts.length;
      const sum = counts.reduce((a, b) => a + b, 0);
      if (sum > 0 && counts.length > 0) {
        topAuthorSharePct = Math.round(counts[0] / sum * 100);
        let acc = 0;
        let bf = 0;
        for (const c of counts) {
          acc += c;
          bf += 1;
          if (acc / sum >= 0.5)
            break;
        }
        busFactor = bf;
      }
    }
    if (totalCommits >= 15 && busFactor <= 1 && topAuthorSharePct >= 85) {
      findings.push({
        id: "GIT-BUS-FACTOR-1",
        pillar: "git_health",
        severity: "MEDIUM",
        title: `Single-contributor concentration (Bus Factor = 1, ${topAuthorSharePct}% commits)`,
        detail: `One engineer authored ${topAuthorSharePct}% of ${totalCommits} commits across ${contributors} contributor(s). High knowledge-transfer risk on handover.`,
        remediation: "Schedule structured code walkthroughs, document deployment runbooks, and require PR reviews from a second engineer.",
        effort: "Half Day"
      });
    } else if (totalCommits > 0) {
      findings.push({
        id: "GIT-HISTORY-OK",
        pillar: "git_health",
        severity: "PASS",
        title: `Active Git history (${totalCommits} commits, ${contributors} contributor${contributors === 1 ? "" : "s"})`,
        detail: `${commitsLast90d} commit(s) in the last 90 days; latest commit ${latestCommitDate || "unknown"}.`,
        remediation: "Continue conventional commits and tagged releases.",
        effort: "Ongoing"
      });
    }
  } else {
    findings.push({
      id: "GIT-NOT-A-REPO",
      pillar: "git_health",
      severity: "MEDIUM",
      title: "Directory is not a Git repository",
      detail: "Audit target has no `.git` history, preventing commit velocity and bus-factor verification.",
      remediation: "Initialize Git version control and include full commit history in client handover.",
      effort: "Quick Win (<1h)"
    });
  }
  const oversized = largestFiles.filter((f) => f.lines >= 700);
  if (oversized.length > 0) {
    findings.push({
      id: "GIT-LARGE-MODULES",
      pillar: "git_health",
      severity: "LOW",
      title: `Large monolithic source file(s) detected (${oversized.length} files >= 700 LOC)`,
      detail: `Hotspots: ${oversized.map((f) => `${f.path} (${f.lines} LOC)`).join(", ")}.`,
      file: oversized[0].path,
      remediation: "Refactor high-churn monolithic files into smaller, unit-tested domain modules.",
      effort: "1-2 Days"
    });
  }
  const readmeFile = relFiles.find((r) => /^readme\.md$/i.test(r));
  const hasLicense = relFiles.some((r) => /^license(\.md|\.txt)?$/i.test(r));
  const hasEnvExample = relFiles.some((r) => /^\.env\.(example|sample|template)$/i.test(r));
  if (!readmeFile) {
    findings.push({
      id: "DOC-NO-README",
      pillar: "documentation",
      severity: "HIGH",
      title: "Missing root README.md",
      detail: "No setup instructions, architecture overview, or local run guide found at repository root.",
      remediation: "Create a `README.md` with prerequisites, setup steps, environment variables, testing, and deployment commands.",
      effort: "Half Day"
    });
  } else {
    const readmeSize = import_node_fs.default.statSync(import_node_path.default.join(abs, readmeFile)).size;
    if (readmeSize < 300) {
      findings.push({
        id: "DOC-THIN-README",
        pillar: "documentation",
        severity: "MEDIUM",
        title: `Root ${readmeFile} is minimal (${readmeSize} bytes)`,
        detail: "Short README files slow down onboarding for the client's internal engineering team.",
        file: readmeFile,
        remediation: "Expand README with architecture diagram, env vars, local dev commands, and production deploy runbook.",
        effort: "Half Day"
      });
    } else {
      findings.push({
        id: "DOC-README-OK",
        pillar: "documentation",
        severity: "PASS",
        title: `Root ${readmeFile} present (${readmeSize.toLocaleString()} bytes)`,
        detail: "Repository contains substantial onboarding documentation.",
        file: readmeFile,
        remediation: "Keep setup commands synchronized with CI.",
        effort: "Ongoing"
      });
    }
  }
  if (!hasLicense) {
    findings.push({
      id: "DOC-NO-LICENSE",
      pillar: "documentation",
      severity: "MEDIUM",
      title: "No LICENSE file at repository root",
      detail: "Clear IP ownership or open-source license terms are essential during client handover or M&A due diligence.",
      remediation: "Add an explicit `LICENSE` file (commercial client assignment notice or OSS license).",
      effort: "Quick Win (<1h)"
    });
  }
  if (!hasEnvExample && relFiles.some((r) => /^\.env/i.test(import_node_path.default.basename(r)))) {
    findings.push({
      id: "DOC-NO-ENV-EXAMPLE",
      pillar: "documentation",
      severity: "LOW",
      title: "Missing .env.example template",
      detail: "Providing a documented `.env.example` eliminates configuration guesswork during deployment handover.",
      remediation: "Add `.env.example` listing every required variable with non-secret placeholder values.",
      effort: "Quick Win (<1h)"
    });
  }
  findings.sort((a, b) => rankSeverity(a.severity) - rankSeverity(b.severity));
  const pillarMeta = [
    { id: "security", label: "Security & Secret Hygiene", weight: 0.3 },
    { id: "dependencies", label: "Dependencies & Supply Chain", weight: 0.2 },
    { id: "testing_ci", label: "Testing, CI/CD & Quality", weight: 0.2 },
    { id: "git_health", label: "Git Bus-Factor & Maintainability", weight: 0.15 },
    { id: "documentation", label: "Documentation & Handover", weight: 0.15 }
  ];
  const pillars = pillarMeta.map((pm) => {
    const pFindings = findings.filter((f) => f.pillar === pm.id && f.severity !== "PASS");
    const penalty = pFindings.reduce((acc, f) => acc + penaltyForSeverity(f.severity), 0);
    const score = Math.max(0, Math.min(100, 100 - penalty));
    return {
      id: pm.id,
      label: pm.label,
      score,
      weight: pm.weight,
      findingsCount: pFindings.length,
      criticalOrHigh: pFindings.filter((f) => f.severity === "CRITICAL" || f.severity === "HIGH").length
    };
  });
  const overallScore = Math.round(pillars.reduce((acc, p) => acc + p.score * p.weight, 0));
  const summary = {
    critical: findings.filter((f) => f.severity === "CRITICAL").length,
    high: findings.filter((f) => f.severity === "HIGH").length,
    medium: findings.filter((f) => f.severity === "MEDIUM").length,
    low: findings.filter((f) => f.severity === "LOW").length,
    passed: findings.filter((f) => f.severity === "PASS").length
  };
  const metrics = {
    totalFiles: files.length,
    sourceFiles,
    totalLines,
    largestFiles,
    ecosystems,
    dependencyCount,
    devDependencyCount,
    hasLockfile,
    hasCi,
    hasTests,
    testFileCount,
    hasDocker,
    hasLicense,
    git: {
      isGitRepo,
      totalCommits,
      commitsLast90d,
      contributors,
      topAuthorSharePct,
      busFactor,
      defaultBranch,
      latestCommitDate
    }
  };
  return {
    schemaVersion: "1.0",
    generatedAt: new Date().toISOString(),
    isDemo: false,
    repoName: detectedRepoName,
    targetPath: abs,
    overallScore,
    grade: gradeFromScore(overallScore),
    pillars,
    metrics,
    findings,
    summary
  };
}
// ../auditdeck/src/pdf/audit-pdf.ts
function sanitizePdfText(input) {
  return input.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/\u2192/g, "->").replace(/\u2022/g, "*").replace(/[^\x20-\x7E]/g, " ").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}
function wrapText(text, maxChars) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (!cur)
      cur = w;
    else if (cur.length + 1 + w.length <= maxChars)
      cur += ` ${w}`;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur)
    lines.push(cur);
  return lines.length ? lines : [""];
}
function severityColor(sev) {
  switch (sev) {
    case "CRITICAL":
      return [0.75, 0.12, 0.16];
    case "HIGH":
      return [0.85, 0.34, 0.08];
    case "MEDIUM":
      return [0.72, 0.52, 0.04];
    case "LOW":
      return [0.18, 0.42, 0.78];
    case "PASS":
      return [0.09, 0.55, 0.28];
  }
}
function scoreColor(score) {
  if (score >= 85)
    return [0.09, 0.55, 0.28];
  if (score >= 70)
    return [0.09, 0.36, 0.83];
  if (score >= 55)
    return [0.78, 0.48, 0.05];
  return [0.75, 0.12, 0.16];
}

class PageCanvas {
  ops = [];
  rect(x, y, w, h, rgb) {
    this.ops.push(`${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg`);
    this.ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }
  strokeRect(x, y, w, h, rgb, lw = 0.8) {
    this.ops.push(`${lw.toFixed(2)} w`);
    this.ops.push(`${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} RG`);
    this.ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  }
  line(x1, y1, x2, y2, rgb, lw = 0.7) {
    this.ops.push(`${lw.toFixed(2)} w`);
    this.ops.push(`${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} RG`);
    this.ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }
  text(str, x, y, size, opts) {
    const rgb = opts?.rgb ?? [0.09, 0.12, 0.18];
    const font = opts?.bold ? "/F2" : "/F1";
    this.ops.push("BT");
    this.ops.push(`${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg`);
    this.ops.push(`${font} ${size} Tf`);
    this.ops.push(`${x.toFixed(2)} ${y.toFixed(2)} Td`);
    this.ops.push(`(${sanitizePdfText(str)}) Tj`);
    this.ops.push("ET");
  }
  build() {
    return this.ops.join(`
`);
  }
}
function generateAuditPdf(opts) {
  const { report, agencyName, agencyEmail, clientName, engagementTitle, preparedBy, isPro } = opts;
  const pages = [];
  const drawFooter = (p, pageNum, totalPages) => {
    p.line(48, 52, 564, 52, [0.84, 0.88, 0.93], 0.6);
    if (!isPro) {
      p.text("Generated with AuditDeck Free — Upgrade to Pro ($29 one-time) to remove watermark & unlock Roadmap + Sign-Off", 48, 36, 7.5, { rgb: [0.55, 0.25, 0.12] });
    } else {
      p.text(`${agencyName}${agencyEmail ? ` | ${agencyEmail}` : ""} — Confidential Client Technical Audit`, 48, 36, 8, { rgb: [0.42, 0.48, 0.56] });
    }
    p.text(`Page ${pageNum} of ${totalPages}`, 516, 36, 8, { rgb: [0.42, 0.48, 0.56] });
  };
  const totalPages = isPro ? 3 : 2;
  const p1 = new PageCanvas;
  p1.rect(0, 676, 612, 116, [0.06, 0.11, 0.22]);
  p1.rect(0, 672, 612, 4, [0.09, 0.36, 0.83]);
  p1.text(agencyName.toUpperCase(), 48, 756, 11, { bold: true, rgb: [0.58, 0.77, 0.99] });
  p1.text(engagementTitle || "CODEBASE AUDIT & HANDOVER REPORT", 48, 728, 20, {
    bold: true,
    rgb: [1, 1, 1]
  });
  p1.text(`Prepared for ${clientName}  *  Repository: ${report.repoName}  *  Date: ${report.generatedAt.slice(0, 10)}`, 48, 702, 10, { rgb: [0.82, 0.88, 0.96] });
  const scRgb = scoreColor(report.overallScore);
  p1.rect(48, 560, 165, 92, [0.96, 0.98, 1]);
  p1.strokeRect(48, 560, 165, 92, scRgb, 1.5);
  p1.text("OVERALL HEALTH", 64, 632, 9, { bold: true, rgb: [0.35, 0.42, 0.52] });
  p1.text(`${report.overallScore} / 100`, 64, 594, 28, { bold: true, rgb: scRgb });
  p1.text(`Grade ${report.grade}`, 64, 572, 12, { bold: true, rgb: scRgb });
  const kpis = [
    ["CRITICAL / HIGH", `${report.summary.critical} / ${report.summary.high}`, "Action items"],
    ["CODEBASE SIZE", `${report.metrics.sourceFiles} files`, `${report.metrics.totalLines.toLocaleString()} LOC`],
    ["GIT BUS FACTOR", `${report.metrics.git.busFactor || "N/A"}`, `${report.metrics.git.totalCommits} commits`],
    ["CI & TESTS", report.metrics.hasCi ? "CI Active" : "No CI", `${report.metrics.testFileCount} test files`]
  ];
  kpis.forEach(([label, val, sub], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 228 + col * 172;
    const y = 610 - row * 50;
    p1.rect(x, y, 160, 42, [0.98, 0.98, 0.99]);
    p1.strokeRect(x, y, 160, 42, [0.85, 0.89, 0.94], 0.8);
    p1.text(label, x + 10, y + 29, 7.5, { bold: true, rgb: [0.42, 0.48, 0.56] });
    p1.text(val, x + 10, y + 14, 11, { bold: true, rgb: [0.09, 0.12, 0.18] });
    p1.text(sub, x + 86, y + 14, 8, { rgb: [0.42, 0.48, 0.56] });
  });
  p1.text("5-PILLAR TECHNICAL SCORECARD", 48, 526, 12, { bold: true, rgb: [0.09, 0.12, 0.18] });
  p1.line(48, 518, 564, 518, [0.85, 0.89, 0.94], 0.8);
  let py = 492;
  for (const pillar of report.pillars) {
    const rgb = scoreColor(pillar.score);
    p1.text(`${pillar.label} (${Math.round(pillar.weight * 100)}%)`, 48, py, 10, { bold: true });
    p1.text(`${pillar.score}/100`, 520, py, 10, { bold: true, rgb });
    p1.rect(48, py - 14, 516, 8, [0.92, 0.94, 0.97]);
    p1.rect(48, py - 14, Math.max(4, 516 * pillar.score / 100), 8, rgb);
    py -= 42;
  }
  p1.text("REPOSITORY & STACK PROFILE", 48, 260, 12, { bold: true });
  p1.line(48, 252, 564, 252, [0.85, 0.89, 0.94], 0.8);
  const ecoStr = report.metrics.ecosystems.length ? report.metrics.ecosystems.join(", ") : "General / Multi-language";
  const invLines = [
    `Ecosystems Detected: ${ecoStr}   |   Lockfile: ${report.metrics.hasLockfile ? "Committed" : "Missing"}   |   Docker: ${report.metrics.hasDocker ? "Yes" : "No"}`,
    `Dependencies: ${report.metrics.dependencyCount} runtime, ${report.metrics.devDependencyCount} dev   |   License File: ${report.metrics.hasLicense ? "Present" : "Missing"}`,
    `Git Contributors: ${report.metrics.git.contributors}   |   Top Author Share: ${report.metrics.git.topAuthorSharePct}%   |   90d Commits: ${report.metrics.git.commitsLast90d}`,
    `Largest Source Files: ${report.metrics.largestFiles.length ? report.metrics.largestFiles.slice(0, 3).map((f) => `${f.path} (${f.lines} LOC)`).join(", ") : "N/A"}`
  ];
  let iy = 232;
  for (const l of invLines) {
    for (const w of wrapText(l, 96)) {
      p1.text(w, 48, iy, 9, { rgb: [0.22, 0.28, 0.36] });
      iy -= 14;
    }
    iy -= 4;
  }
  if (preparedBy) {
    p1.text(`Prepared by: ${preparedBy}`, 48, 72, 9, { rgb: [0.35, 0.42, 0.52] });
  }
  drawFooter(p1, 1, totalPages);
  pages.push(p1.build());
  const p2 = new PageCanvas;
  p2.rect(0, 738, 612, 54, [0.06, 0.11, 0.22]);
  p2.text("DETAILED FINDINGS & RISK REGISTER", 48, 758, 15, { bold: true, rgb: [1, 1, 1] });
  p2.text(`${report.repoName}  *  ${report.findings.length} checks evaluated`, 400, 760, 9, {
    rgb: [0.8, 0.86, 0.95]
  });
  let fy = 708;
  for (const f of report.findings) {
    if (fy < 88)
      break;
    const rgb = severityColor(f.severity);
    p2.rect(48, fy - 4, 62, 15, rgb);
    p2.text(f.severity, 54, fy, 8, { bold: true, rgb: [1, 1, 1] });
    p2.text(f.title.slice(0, 78), 118, fy, 10, { bold: true, rgb: [0.09, 0.12, 0.18] });
    fy -= 15;
    for (const dLine of wrapText(f.detail, 94).slice(0, 2)) {
      p2.text(dLine, 118, fy, 8.5, { rgb: [0.3, 0.36, 0.44] });
      fy -= 12;
    }
    if (f.severity !== "PASS") {
      for (const rLine of wrapText(`Action (${f.effort}): ${f.remediation}`, 94).slice(0, 2)) {
        p2.text(rLine, 118, fy, 8.5, { rgb: [0.09, 0.36, 0.83] });
        fy -= 12;
      }
    }
    p2.line(48, fy + 4, 564, fy + 4, [0.91, 0.93, 0.96], 0.5);
    fy -= 10;
  }
  drawFooter(p2, 2, totalPages);
  pages.push(p2.build());
  if (isPro) {
    const p3 = new PageCanvas;
    p3.rect(0, 738, 612, 54, [0.06, 0.11, 0.22]);
    p3.text("30-DAY REMEDIATION ROADMAP & HANDOVER SIGN-OFF", 48, 758, 14, {
      bold: true,
      rgb: [1, 1, 1]
    });
    const actionable = report.findings.filter((f) => f.severity !== "PASS");
    const phases = [
      ["PHASE 1 — IMMEDIATE (DAYS 1-3): CRITICAL & HIGH RISKS", actionable.filter((f) => f.severity === "CRITICAL" || f.severity === "HIGH")],
      ["PHASE 2 — STABILIZATION (DAYS 4-14): MEDIUM RISKS", actionable.filter((f) => f.severity === "MEDIUM")],
      ["PHASE 3 — HARDENING (DAYS 15-30): LOW RISKS & HYGIENE", actionable.filter((f) => f.severity === "LOW")]
    ];
    let ry = 706;
    for (const [heading, items] of phases) {
      p3.text(heading, 48, ry, 10.5, { bold: true, rgb: [0.09, 0.36, 0.83] });
      p3.line(48, ry - 5, 564, ry - 5, [0.85, 0.89, 0.94], 0.7);
      ry -= 20;
      if (items.length === 0) {
        p3.text("No open items in this phase — posture verified.", 56, ry, 9, { rgb: [0.09, 0.55, 0.28] });
        ry -= 22;
      } else {
        for (const it of items.slice(0, 5)) {
          p3.text(`[ ] [${it.severity}] ${it.title.slice(0, 62)} (${it.effort})`, 56, ry, 9, { bold: true });
          ry -= 13;
          for (const rl of wrapText(it.remediation, 96).slice(0, 2)) {
            p3.text(rl, 70, ry, 8.5, { rgb: [0.3, 0.36, 0.44] });
            ry -= 12;
          }
          ry -= 4;
        }
        ry -= 8;
      }
    }
    const sy = 96;
    p3.rect(48, sy, 516, 118, [0.97, 0.98, 1]);
    p3.strokeRect(48, sy, 516, 118, [0.78, 0.84, 0.92], 1);
    p3.text("PROJECT HANDOVER ACKNOWLEDGMENT", 64, sy + 96, 10, { bold: true });
    p3.text(`This technical audit confirms codebase posture for ${report.repoName} (Health Score: ${report.overallScore}/100, Grade ${report.grade}).`, 64, sy + 78, 8.5, { rgb: [0.3, 0.36, 0.44] });
    p3.line(64, sy + 34, 268, sy + 34, [0.45, 0.52, 0.62], 0.8);
    p3.text(`Engineering Lead (${agencyName})`, 64, sy + 20, 8, { rgb: [0.42, 0.48, 0.56] });
    p3.line(316, sy + 34, 540, sy + 34, [0.45, 0.52, 0.62], 0.8);
    p3.text(`Client Acceptance (${clientName})`, 316, sy + 20, 8, { rgb: [0.42, 0.48, 0.56] });
    drawFooter(p3, 3, totalPages);
    pages.push(p3.build());
  }
  const objects = [];
  const pageObjNums = [];
  let nextId = 5;
  for (let i = 0;i < pages.length; i += 1) {
    pageObjNums.push(nextId);
    nextId += 2;
  }
  objects.push(`1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj`);
  objects.push(`2 0 obj
<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pages.length} >>
endobj`);
  objects.push(`3 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj`);
  objects.push(`4 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>
endobj`);
  pages.forEach((stream, idx) => {
    const pageId = pageObjNums[idx];
    const contentId = pageId + 1;
    const len = Buffer.byteLength(stream, "latin1");
    objects.push(`${pageId} 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>
endobj`);
    objects.push(`${contentId} 0 obj
<< /Length ${len} >>
stream
${stream}
endstream
endobj`);
  });
  let pdf = `%PDF-1.4
`;
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${obj}
`;
  }
  const xrefPos = Buffer.byteLength(pdf, "latin1");
  pdf += `xref
0 ${objects.length + 1}
`;
  pdf += `0000000000 65535 f 
`;
  for (let i = 1;i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n 
`;
  }
  pdf += `trailer
<< /Size ${objects.length + 1} /Root 1 0 R >>
startxref
${xrefPos}
%%EOF
`;
  return Buffer.from(pdf, "latin1");
}
// ../auditdeck/src/export/formats.ts
function csvCell(raw) {
  const s = String(raw ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
function exportFindingsCsv(report) {
  const header = [
    "Issue ID",
    "Repository",
    "Severity",
    "Pillar",
    "Title",
    "File",
    "Line",
    "Effort",
    "Detail",
    "Remediation"
  ];
  const rows = report.findings.filter((f) => f.severity !== "PASS").map((f) => [
    f.id,
    report.repoName,
    f.severity,
    f.pillar,
    f.title,
    f.file ?? "",
    f.line ?? "",
    f.effort,
    f.detail,
    f.remediation
  ].map(csvCell).join(","));
  return [header.join(","), ...rows].join(`
`) + `
`;
}
function exportAuditMarkdown(report) {
  const lines = [
    `# Codebase Audit & Handover Report: \`${report.repoName}\``,
    "",
    `- **Generated:** ${report.generatedAt.slice(0, 10)}`,
    `- **Overall Health Score:** **${report.overallScore} / 100 (Grade ${report.grade})**`,
    `- **Summary:** ${report.summary.critical} Critical · ${report.summary.high} High · ${report.summary.medium} Medium · ${report.summary.low} Low · ${report.summary.passed} Passed`,
    `- **Codebase:** ${report.metrics.sourceFiles} source files (${report.metrics.totalLines.toLocaleString()} LOC) · ${report.metrics.git.totalCommits} commits · Bus Factor ${report.metrics.git.busFactor || "N/A"}`,
    "",
    "## 5-Pillar Scorecard",
    "",
    "| Pillar | Weight | Score | Open Findings |",
    "| :--- | ---: | ---: | ---: |",
    ...report.pillars.map((p) => `| ${p.label} | ${Math.round(p.weight * 100)}% | **${p.score}/100** | ${p.findingsCount} |`),
    "",
    "## Findings & Remediation",
    "",
    ...report.findings.map((f) => `- **[${f.severity}] ${f.title}**${f.file ? ` (\`${f.file}${f.line ? `:${f.line}` : ""}\`)` : ""}
  - ${f.detail}
  - *Remediation (${f.effort}):* ${f.remediation}`),
    ""
  ];
  return lines.join(`
`);
}
// ../auditdeck/src/license/polar.ts
var import_node_fs2 = __toESM(require("node:fs"), 1);
var import_node_os = __toESM(require("node:os"), 1);
var import_node_path2 = __toESM(require("node:path"), 1);
var OFFLINE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;
function getAuditDeckHome() {
  const dir = process.env.AUDITDECK_HOME || import_node_path2.default.join(import_node_os.default.homedir(), ".auditdeck");
  import_node_fs2.default.mkdirSync(dir, { recursive: true });
  return dir;
}
function getLicensePath() {
  return import_node_path2.default.join(getAuditDeckHome(), "license.json");
}
function saveLicenseState(state) {
  import_node_fs2.default.writeFileSync(getLicensePath(), JSON.stringify(state, null, 2), { mode: 384 });
}
function getLocalLicenseState() {
  const fp = getLicensePath();
  if (!import_node_fs2.default.existsSync(fp)) {
    return { active: false, tier: "free", statusMessage: "Free MIT tier active." };
  }
  try {
    const parsed = JSON.parse(import_node_fs2.default.readFileSync(fp, "utf8"));
    if (parsed.active && parsed.expiresAt && Date.parse(parsed.expiresAt) < Date.now()) {
      return { ...parsed, active: false, tier: "free", statusMessage: "License expired." };
    }
    return parsed;
  } catch {
    return { active: false, tier: "free", statusMessage: "Free MIT tier active." };
  }
}
async function activatePolarLicense(licenseKey, options) {
  const key = licenseKey.trim();
  if (!key)
    throw new Error("License key cannot be empty.");
  const { apiBase, organizationId } = getPolarConfig();
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  const res = await fetchFn(`${apiBase}/v1/customer-portal/license-keys/activate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      key,
      organization_id: organizationId,
      label: options?.label || `${import_node_os.default.hostname()}-${import_node_os.default.platform()}`
    })
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Polar activation failed (HTTP ${res.status}): ${errText || res.statusText}`);
  }
  const data = await res.json();
  const now = new Date().toISOString();
  const state = {
    active: true,
    tier: "pro",
    key,
    activationId: data.id,
    organizationId,
    customerEmail: data.license_key?.customer?.email,
    activatedAt: now,
    lastValidatedAt: now,
    expiresAt: data.license_key?.expires_at ?? null,
    statusMessage: "AuditDeck Pro/Agency license active."
  };
  saveLicenseState(state);
  return state;
}
async function deactivatePolarLicense(options) {
  const local = getLocalLicenseState();
  const { apiBase, organizationId } = getPolarConfig();
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  let deactivatedRemote = false;
  if (local.key && local.activationId) {
    try {
      const res = await fetchFn(`${apiBase}/v1/customer-portal/license-keys/deactivate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          key: local.key,
          organization_id: local.organizationId || organizationId,
          activation_id: local.activationId
        })
      });
      deactivatedRemote = res.ok;
    } catch {
      deactivatedRemote = false;
    }
  }
  const fp = getLicensePath();
  if (import_node_fs2.default.existsSync(fp))
    import_node_fs2.default.unlinkSync(fp);
  return {
    deactivatedRemote,
    message: deactivatedRemote ? "Deactivated license remotely and cleared local state." : "Cleared local license state."
  };
}
// src/action.ts
function getInput(name, fallback = "") {
  const envKey = `INPUT_${name.replace(/[^a-zA-Z0-9_]/g, "_").toUpperCase()}`;
  const raw = process.env[envKey];
  if (typeof raw === "string" && raw.trim() !== "")
    return raw.trim();
  const hyphenKey = `INPUT_${name.toUpperCase()}`;
  const rawHyphen = process.env[hyphenKey];
  if (typeof rawHyphen === "string" && rawHyphen.trim() !== "")
    return rawHyphen.trim();
  return fallback;
}
function parseBool(value) {
  return /^(1|true|yes|on)$/i.test(value.trim());
}
function escapeWorkflowCmd(value) {
  return value.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}
function appendFileSafe(filePath, content) {
  if (!filePath)
    return;
  import_node_fs3.default.mkdirSync(import_node_path3.default.dirname(filePath), { recursive: true });
  import_node_fs3.default.appendFileSync(filePath, content, "utf8");
}
function writeOutFile(targetPath, data) {
  const resolved = import_node_path3.default.resolve(targetPath);
  import_node_fs3.default.mkdirSync(import_node_path3.default.dirname(resolved), { recursive: true });
  import_node_fs3.default.writeFileSync(resolved, data);
  return resolved;
}
async function verifyLicenseForCi(rawKey) {
  const key = rawKey.trim();
  if (!key)
    return false;
  const tempHome = import_node_fs3.default.mkdtempSync(import_node_path3.default.join(import_node_os2.default.tmpdir(), "auditdeck-ci-"));
  const prevHome = process.env.AUDITDECK_HOME;
  process.env.AUDITDECK_HOME = tempHome;
  try {
    const { apiBase, organizationId } = getPolarConfig();
    try {
      const validateRes = await fetch(`${apiBase}/v1/customer-portal/license-keys/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ key, organization_id: organizationId })
      });
      if (validateRes.ok) {
        const data = await validateRes.json();
        const valid = !data.status || data.status === "granted" || data.status === "active";
        if (valid)
          return true;
      }
    } catch {}
    try {
      const state = await activatePolarLicense(key, { label: "github-actions-ephemeral" });
      if (state.active) {
        await deactivatePolarLicense().catch(() => {
          return;
        });
        return true;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`::warning::AuditDeck Pro license validation fell back to Free tier: ${escapeWorkflowCmd(msg)}`);
    }
    return false;
  } finally {
    if (prevHome === undefined)
      delete process.env.AUDITDECK_HOME;
    else
      process.env.AUDITDECK_HOME = prevHome;
    import_node_fs3.default.rmSync(tempHome, { recursive: true, force: true });
  }
}
async function main() {
  const workspace = process.env.GITHUB_WORKSPACE || process.cwd();
  const relOrAbsTarget = getInput("path", ".");
  const targetDir = import_node_path3.default.resolve(workspace, relOrAbsTarget);
  if (!import_node_fs3.default.existsSync(targetDir) || !import_node_fs3.default.statSync(targetDir).isDirectory()) {
    console.error(`::error::AuditDeck target path does not exist or is not a directory: ${escapeWorkflowCmd(targetDir)}`);
    process.exitCode = 1;
    return;
  }
  const minScoreRaw = Number(getInput("min-score", "0"));
  const minScore = Number.isFinite(minScoreRaw) ? Math.max(0, Math.min(100, minScoreRaw)) : 0;
  const failOnSecrets = parseBool(getInput("fail-on-secrets", "false"));
  const pdfOut = getInput("pdf-out", "");
  const csvOut = getInput("csv-out", "");
  const mdOut = getInput("md-out", "");
  const jsonOut = getInput("json-out", "");
  const defaultOwner = process.env.GITHUB_REPOSITORY_OWNER || "Engineering Team";
  const defaultRepo = process.env.GITHUB_REPOSITORY?.split("/")[1] || import_node_path3.default.basename(targetDir);
  const agencyName = getInput("agency-name", defaultOwner);
  const clientName = getInput("client-name", defaultRepo);
  const licenseKey = getInput("license-key", process.env.AUDITDECK_LICENSE_KEY || "");
  const report = auditRepository(targetDir, { repoName: clientName });
  const isPro = await verifyLicenseForCi(licenseKey);
  const secretsFound = report.findings.filter((f) => f.pillar === "security" && (f.severity === "CRITICAL" || f.severity === "HIGH")).length;
  let writtenPdfPath = "";
  if (pdfOut) {
    const pdfBuf = generateAuditPdf({
      report,
      agencyName,
      clientName,
      engagementTitle: "Automated CI Codebase & Handover Audit",
      preparedBy: "AuditDeck GitHub Action",
      isPro
    });
    writtenPdfPath = writeOutFile(import_node_path3.default.resolve(workspace, pdfOut), pdfBuf);
  }
  if (csvOut) {
    writeOutFile(import_node_path3.default.resolve(workspace, csvOut), exportFindingsCsv(report));
  }
  if (mdOut) {
    writeOutFile(import_node_path3.default.resolve(workspace, mdOut), exportAuditMarkdown(report));
  }
  if (jsonOut) {
    writeOutFile(import_node_path3.default.resolve(workspace, jsonOut), `${JSON.stringify(report, null, 2)}
`);
  }
  for (const f of report.findings) {
    if (f.severity !== "CRITICAL" && f.severity !== "HIGH")
      continue;
    const locParts = [];
    if (f.file)
      locParts.push(`file=${escapeWorkflowCmd(f.file)}`);
    if (f.line)
      locParts.push(`line=${f.line}`);
    const loc = locParts.length ? ` ${locParts.join(",")}` : "";
    const level = f.severity === "CRITICAL" ? "error" : "warning";
    console.log(`::${level}${loc}::[${f.id}] ${escapeWorkflowCmd(f.title)} — ${escapeWorkflowCmd(f.detail)}`);
  }
  const ghOutput = process.env.GITHUB_OUTPUT;
  const sanitizeOut = (v) => String(v).replace(/[\r\n]/g, "");
  appendFileSafe(ghOutput, [
    `score=${sanitizeOut(report.overallScore)}`,
    `grade=${sanitizeOut(report.grade)}`,
    `critical=${sanitizeOut(report.summary.critical)}`,
    `high=${sanitizeOut(report.summary.high)}`,
    `secrets-found=${sanitizeOut(secretsFound)}`,
    `pdf-path=${sanitizeOut(writtenPdfPath)}`,
    ""
  ].join(`
`));
  const openFindings = report.findings.filter((f) => f.severity !== "PASS");
  const topFindings = openFindings.slice(0, 20);
  const summaryLines = [
    `## AuditDeck 5-Pillar Scorecard: **${report.overallScore} / 100 (Grade ${report.grade})**`,
    "",
    `- **Target:** \`${report.repoName}\` · ${report.metrics.sourceFiles} source files (${report.metrics.totalLines.toLocaleString()} LOC) · Bus Factor: **${report.metrics.git.busFactor || "N/A"}**`,
    `- **Counts:** ${report.summary.critical} Critical · ${report.summary.high} High · ${report.summary.medium} Medium · ${report.summary.low} Low · ${report.summary.passed} Passed`,
    `- **Report Tier:** ${isPro ? "AuditDeck Pro/Agency (Unwatermarked 3-page PDF)" : "Free MIT Tier"}`,
    "",
    "| Pillar | Weight | Score | Open Findings |",
    "| :--- | ---: | ---: | ---: |",
    ...report.pillars.map((p) => `| ${p.label} | ${Math.round(p.weight * 100)}% | **${p.score}/100** | ${p.findingsCount} |`),
    ""
  ];
  if (topFindings.length > 0) {
    summaryLines.push("### Priority Findings", "");
    for (const f of topFindings) {
      const where = f.file ? ` (\`${f.file}${f.line ? `:${f.line}` : ""}\`)` : "";
      summaryLines.push(`- **[${f.severity}] ${f.title}**${where} — ${f.remediation}`);
    }
    if (openFindings.length > topFindings.length) {
      summaryLines.push(`- _...and ${openFindings.length - topFindings.length} more findings (export CSV/Markdown/PDF for full register)._`);
    }
    summaryLines.push("");
  }
  summaryLines.push("---", "_Powered by [AuditDeck](https://danielneuron.github.io/auditdeck/) — zero-install browser preview & client-ready handover PDF reports (Pro unlocks unwatermarked 3-page PDF + 30-day roadmap & sign-off)._", "");
  appendFileSafe(process.env.GITHUB_STEP_SUMMARY, summaryLines.join(`
`));
  console.log(`AuditDeck score: ${report.overallScore}/100 (${report.grade}) | Critical: ${report.summary.critical} | High: ${report.summary.high} | Security alerts: ${secretsFound}`);
  if (failOnSecrets && secretsFound > 0) {
    console.error(`::error::AuditDeck failed because fail-on-secrets=true and ${secretsFound} security alert(s) were detected.`);
    process.exitCode = 1;
    return;
  }
  if (minScore > 0 && report.overallScore < minScore) {
    console.error(`::error::AuditDeck score ${report.overallScore}/100 is below minimum threshold min-score=${minScore}.`);
    process.exitCode = 1;
  }
}
main().catch((err) => {
  const msg = err instanceof Error ? err.stack || err.message : String(err);
  console.error(`::error::AuditDeck Action failed: ${escapeWorkflowCmd(msg)}`);
  process.exitCode = 1;
});
