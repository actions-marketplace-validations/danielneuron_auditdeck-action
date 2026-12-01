import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  activatePolarLicense,
  auditRepository,
  deactivatePolarLicense,
  exportAuditMarkdown,
  exportFindingsCsv,
  generateAuditPdf,
  getPolarConfig,
} from "../../auditdeck/src/index.js";

function getInput(name: string, fallback = ""): string {
  const envKey = `INPUT_${name.replace(/[^a-zA-Z0-9_]/g, "_").toUpperCase()}`;
  const raw = process.env[envKey];
  if (typeof raw === "string" && raw.trim() !== "") return raw.trim();
  // Also accept hyphenated env form just in case a runner passes INPUT_MIN-SCORE
  const hyphenKey = `INPUT_${name.toUpperCase()}`;
  const rawHyphen = process.env[hyphenKey];
  if (typeof rawHyphen === "string" && rawHyphen.trim() !== "") return rawHyphen.trim();
  return fallback;
}

function parseBool(value: string): boolean {
  return /^(1|true|yes|on)$/i.test(value.trim());
}

function escapeWorkflowCmd(value: string): string {
  return value.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}

function appendFileSafe(filePath: string | undefined, content: string): void {
  if (!filePath) return;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.appendFileSync(filePath, content, "utf8");
}

function writeOutFile(targetPath: string, data: string | Buffer): string {
  const resolved = path.resolve(targetPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, data);
  return resolved;
}

async function verifyLicenseForCi(rawKey: string): Promise<boolean> {
  const key = rawKey.trim();
  if (!key) return false;

  const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), "auditdeck-ci-"));
  const prevHome = process.env.AUDITDECK_HOME;
  process.env.AUDITDECK_HOME = tempHome;

  try {
    const { apiBase, organizationId } = getPolarConfig();
    try {
      const validateRes = await fetch(`${apiBase}/v1/customer-portal/license-keys/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ key, organization_id: organizationId }),
      });
      if (validateRes.ok) {
        const data = (await validateRes.json()) as { status?: string };
        const valid = !data.status || data.status === "granted" || data.status === "active";
        if (valid) return true;
      }
    } catch {
      // Fall through to temporary activation + immediate deactivation below
    }

    try {
      const state = await activatePolarLicense(key, { label: "github-actions-ephemeral" });
      if (state.active) {
        await deactivatePolarLicense().catch(() => undefined);
        return true;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`::warning::AuditDeck Pro license validation fell back to Free tier: ${escapeWorkflowCmd(msg)}`);
    }
    return false;
  } finally {
    if (prevHome === undefined) delete process.env.AUDITDECK_HOME;
    else process.env.AUDITDECK_HOME = prevHome;
    fs.rmSync(tempHome, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  const workspace = process.env.GITHUB_WORKSPACE || process.cwd();
  const relOrAbsTarget = getInput("path", ".");
  const targetDir = path.resolve(workspace, relOrAbsTarget);

  if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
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
  const defaultRepo = process.env.GITHUB_REPOSITORY?.split("/")[1] || path.basename(targetDir);
  const agencyName = getInput("agency-name", defaultOwner);
  const clientName = getInput("client-name", defaultRepo);
  const licenseKey = getInput("license-key", process.env.AUDITDECK_LICENSE_KEY || "");

  const report = auditRepository(targetDir, { repoName: clientName });
  const isPro = await verifyLicenseForCi(licenseKey);

  const secretsFound = report.findings.filter(
    (f) => f.pillar === "security" && (f.severity === "CRITICAL" || f.severity === "HIGH"),
  ).length;

  let writtenPdfPath = "";
  if (pdfOut) {
    const pdfBuf = generateAuditPdf({
      report,
      agencyName,
      clientName,
      engagementTitle: "Automated CI Codebase & Handover Audit",
      preparedBy: "AuditDeck GitHub Action",
      isPro,
    });
    writtenPdfPath = writeOutFile(path.resolve(workspace, pdfOut), pdfBuf);
  }
  if (csvOut) {
    writeOutFile(path.resolve(workspace, csvOut), exportFindingsCsv(report));
  }
  if (mdOut) {
    writeOutFile(path.resolve(workspace, mdOut), exportAuditMarkdown(report));
  }
  if (jsonOut) {
    writeOutFile(path.resolve(workspace, jsonOut), `${JSON.stringify(report, null, 2)}\n`);
  }

  // Emit inline annotations for CRITICAL / HIGH findings
  for (const f of report.findings) {
    if (f.severity !== "CRITICAL" && f.severity !== "HIGH") continue;
    const locParts: string[] = [];
    if (f.file) locParts.push(`file=${escapeWorkflowCmd(f.file)}`);
    if (f.line) locParts.push(`line=${f.line}`);
    const loc = locParts.length ? ` ${locParts.join(",")}` : "";
    const level = f.severity === "CRITICAL" ? "error" : "warning";
    console.log(`::${level}${loc}::[${f.id}] ${escapeWorkflowCmd(f.title)} — ${escapeWorkflowCmd(f.detail)}`);
  }

  // Write GitHub Outputs
  const ghOutput = process.env.GITHUB_OUTPUT;
  const sanitizeOut = (v: string | number) => String(v).replace(/[\r\n]/g, "");
  appendFileSafe(
    ghOutput,
    [
      `score=${sanitizeOut(report.overallScore)}`,
      `grade=${sanitizeOut(report.grade)}`,
      `critical=${sanitizeOut(report.summary.critical)}`,
      `high=${sanitizeOut(report.summary.high)}`,
      `secrets-found=${sanitizeOut(secretsFound)}`,
      `pdf-path=${sanitizeOut(writtenPdfPath)}`,
      "",
    ].join("\n"),
  );

  // Build Job Summary Markdown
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
    ...report.pillars.map(
      (p) => `| ${p.label} | ${Math.round(p.weight * 100)}% | **${p.score}/100** | ${p.findingsCount} |`,
    ),
    "",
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

  summaryLines.push(
    "---",
    "_Powered by [AuditDeck](https://danielneuron.github.io/auditdeck/) — zero-install browser preview & client-ready handover PDF reports (Pro unlocks unwatermarked 3-page PDF + 30-day roadmap & sign-off)._",
    "",
  );

  appendFileSafe(process.env.GITHUB_STEP_SUMMARY, summaryLines.join("\n"));

  console.log(
    `AuditDeck score: ${report.overallScore}/100 (${report.grade}) | Critical: ${report.summary.critical} | High: ${report.summary.high} | Security alerts: ${secretsFound}`,
  );

  if (failOnSecrets && secretsFound > 0) {
    console.error(`::error::AuditDeck failed because fail-on-secrets=true and ${secretsFound} security alert(s) were detected.`);
    process.exitCode = 1;
    return;
  }

  if (minScore > 0 && report.overallScore < minScore) {
    console.error(
      `::error::AuditDeck score ${report.overallScore}/100 is below minimum threshold min-score=${minScore}.`,
    );
    process.exitCode = 1;
  }
}

main().catch((err) => {
  const msg = err instanceof Error ? err.stack || err.message : String(err);
  console.error(`::error::AuditDeck Action failed: ${escapeWorkflowCmd(msg)}`);
  process.exitCode = 1;
});
