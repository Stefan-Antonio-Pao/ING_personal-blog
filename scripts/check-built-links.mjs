import { auditBuiltLinks, formatLinkIssue } from './link-audit.mjs';

const report = await auditBuiltLinks();

if (report.issues.length) {
  console.error('Built-link check failed:\n');
  console.error(report.issues.map(formatLinkIssue).join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Built-link check passed (${report.pages} HTML files).`);
}
