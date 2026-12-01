import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const saas = readFileSync(new URL('../src/pages/Saas.jsx', import.meta.url), 'utf8');
const sidebar = readFileSync(new URL('../src/components/layout/SidebarMenu.jsx', import.meta.url), 'utf8');
const audit = readFileSync(new URL('../src/components/superadmin/AuditPanel.jsx', import.meta.url), 'utf8');
const menu = readFileSync(new URL('../src/config/menuConfig.js', import.meta.url), 'utf8');

import { CONSOLE_SECTIONS, getConsoleSection, consoleSectionUrl } from '../src/components/superadmin/consoleNavigation.js';

const checks = [
  ['Router location observed by console and sidebar', () => { assert.match(saas, /getConsoleSection\(location\)/); assert.match(sidebar, /getConsoleSection\(location\)/); }],
  ['No unreliable hashchange-only subscription', () => assert.doesNotMatch(saas, /addEventListener\(['"]hashchange/)],
  ['Console shortcuts use router navigation', () => assert.ok(saas.includes('navigate(consoleSectionUrl(target))'))],
  ['Organization shortcut uses router navigation', () => assert.ok(saas.includes("navigate(consoleSectionUrl('organizations'))"))],
  ['Sidebar uses router Links and active state', () => { assert.ok(sidebar.includes('consoleSectionUrl(item.hash)')); assert.ok(sidebar.includes('aria-current={isActive')); }],
  ['Platform guard remains restrictive', () => assert.ok(saas.includes("<PageGuard allowedRoles={['SUPER_ADMIN']}>"))],
  ['Root defaults to overview', () => assert.equal(getConsoleSection({}), 'overview')],
  ['Unknown section fails back to overview', () => assert.equal(getConsoleSection({search:'?section=invalid'}), 'overview')],
  ['Health has explicit empty and unknown states', () => { assert.ok(saas.includes('totalHealthIssues === null &&')); assert.ok(saas.includes('totalHealthIssues === 0 &&')); }],
  ['Audit empty state and bounded pagination', () => { assert.ok(saas.includes('<AuditPanel logs={auditLogs}')); assert.ok(audit.includes('filtered.length===0?')); assert.ok(audit.includes('filtered.slice(current*15,current*15+15)')); }],
];
for (const section of CONSOLE_SECTIONS) {
  checks.push(['Sidebar route exists: ' + section, () => assert.ok(menu.includes("hash: '" + section + "'"))]);
  checks.push(['New URL and legacy hash resolve: ' + section, () => {
    assert.equal(getConsoleSection(new URL(consoleSectionUrl(section), 'https://example.test')), section);
    assert.equal(getConsoleSection({hash:'#'+section}), section);
  }]);
}

for (const [label, verify] of checks) {
  verify();
  process.stdout.write('PASS: ' + label + '\n');
}
process.stdout.write('PASS: ' + checks.length + '/' + checks.length + ' Super Admin hash-navigation contracts\n');
