#!/usr/bin/env node
/**
 * validate-queue.js
 * Validates admin/dev-queue.json before any commit that touches it.
 * Run: node admin/validate-queue.js
 * Exit 0 = valid, Exit 1 = errors found (blocks commit).
 */

const fs = require('fs');
const path = require('path');

const QUEUE_FILE = path.join(__dirname, 'dev-queue.json');
const VALID_STATUSES = ['pending', 'applied', 'needs_review'];
const REQUIRED_FIELDS = ['id', 'target', 'plainInstruction', 'status'];

let errors = [];
let warnings = [];

// ── Load file ──────────────────────────────────────────────────────────────
let raw;
try {
  raw = fs.readFileSync(QUEUE_FILE, 'utf8');
} catch (e) {
  console.error('ERROR: Cannot read admin/dev-queue.json —', e.message);
  process.exit(1);
}

let data;
try {
  data = JSON.parse(raw);
} catch (e) {
  console.error('ERROR: admin/dev-queue.json is not valid JSON —', e.message);
  process.exit(1);
}

if (!Array.isArray(data.queue)) {
  console.error('ERROR: "queue" key must be an array.');
  process.exit(1);
}

// ── Validate each item ─────────────────────────────────────────────────────
const seenIds = new Set();

data.queue.forEach(function(item, idx) {
  const prefix = 'Item[' + idx + '] id=' + (item.id || '(missing)') + ':';

  // Required fields
  REQUIRED_FIELDS.forEach(function(f) {
    if (!item[f] || String(item[f]).trim() === '') {
      errors.push(prefix + ' missing required field "' + f + '"');
    }
  });

  // Unique IDs
  if (item.id) {
    if (seenIds.has(item.id)) {
      errors.push(prefix + ' duplicate id "' + item.id + '"');
    }
    seenIds.add(item.id);
  }

  // Valid status
  if (item.status && !VALID_STATUSES.includes(item.status)) {
    errors.push(prefix + ' invalid status "' + item.status + '" (must be: ' + VALID_STATUSES.join(' | ') + ')');
  }

  // Warn on pending items with no sourceRef
  if (item.status === 'pending' && (!item.sourceRef || String(item.sourceRef).trim() === '')) {
    warnings.push(prefix + ' pending item has no sourceRef — Claude will flag as needs_review if source data is required');
  }

  // Warn if plainInstruction is too vague (less than 15 chars)
  if (item.plainInstruction && item.plainInstruction.trim().length < 15) {
    warnings.push(prefix + ' plainInstruction looks too short — be specific about what should change');
  }
});

// ── Report ─────────────────────────────────────────────────────────────────
const pending  = data.queue.filter(function(i){ return i.status === 'pending'; }).length;
const applied  = data.queue.filter(function(i){ return i.status === 'applied'; }).length;
const review   = data.queue.filter(function(i){ return i.status === 'needs_review'; }).length;

console.log('\n── Ribattseke Dev Queue Validation ──────────────────────');
console.log('  Total items : ' + data.queue.length);
console.log('  Pending     : ' + pending);
console.log('  Applied     : ' + applied);
console.log('  Needs review: ' + review);
console.log('─────────────────────────────────────────────────────────');

if (warnings.length) {
  console.log('\nWARNINGS (' + warnings.length + '):');
  warnings.forEach(function(w){ console.log('  ⚠  ' + w); });
}

if (errors.length) {
  console.log('\nERRORS (' + errors.length + '):');
  errors.forEach(function(e){ console.log('  ✗  ' + e); });
  console.log('\nFix the errors above before committing.\n');
  process.exit(1);
} else {
  console.log('\n✓ Queue file is valid.\n');
  process.exit(0);
}
