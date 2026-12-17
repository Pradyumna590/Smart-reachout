#!/usr/bin/env node
/**
 * Server-only CLI to create verified expert or coordinator accounts.
 * There is intentionally NO public HTTP endpoint for creating staff accounts.
 * Passwords are prompted securely (masked on TTY) or read from piped stdin;
 * never pass passwords as CLI arguments, and they are never logged.
 */
import readline from 'node:readline';
import { Writable } from 'node:stream';
import { createStore } from './store.js';
import { createStaffUser } from './auth.js';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--password' || token === '-p') {
      console.error('Error: Passwords cannot be passed via CLI flags. Leave blank to be prompted securely.');
      process.exit(1);
    }
    if (token.startsWith('--') && i + 1 < argv.length) {
      args[token.slice(2)] = argv[++i];
    }
  }
  return args;
}

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    let muted = false;
    const mutableStdout = new Writable({
      write(chunk, encoding, callback) {
        if (!muted) process.stdout.write(chunk, encoding);
        callback();
      },
    });
    const rl = readline.createInterface({
      input: process.stdin,
      output: hidden && process.stdin.isTTY ? mutableStdout : process.stdout,
      terminal: Boolean(process.stdin.isTTY),
    });
    rl.question(question, (answer) => {
      rl.close();
      if (hidden && process.stdin.isTTY) process.stdout.write('\n');
      resolve(answer.trim());
    });
    if (hidden && process.stdin.isTTY) {
      muted = true;
    }
  });
}

async function readPipedLines() {
  return new Promise((resolve, reject) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { data += chunk; });
    process.stdin.on('end', () => resolve(data.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)));
    process.stdin.on('error', reject);
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let role = args.role;
  let name = args.name;
  let email = args.email;
  let specialty = args.specialty;
  let village = args.village;
  let password;
  let confirm;

  if (!process.stdin.isTTY) {
    const lines = await readPipedLines();
    let idx = 0;
    role = role || lines[idx++];
    name = name || lines[idx++];
    email = email || lines[idx++];
    specialty = specialty ?? lines[idx++];
    village = village ?? lines[idx++];
    password = lines[idx++];
    confirm = password;
  } else {
    console.log('Smart Reach-Out — Create Staff Account (Server-Only CLI)');
    role = role || await ask('Role (expert / coordinator): ');
    name = name || await ask('Full name: ');
    email = email || await ask('Email: ');
    specialty = specialty ?? await ask('Specialty (optional): ');
    village = village ?? await ask('Hub / District (optional): ');
    password = await ask('Password (min 8 chars, hidden): ', { hidden: true });
    confirm = await ask('Confirm password (hidden): ', { hidden: true });
  }

  if (!password || password !== confirm) {
    console.error('Error: Passwords are missing or do not match.');
    process.exit(1);
  }

  const store = createStore();
  try {
    await store.init();
    const user = await createStaffUser(store, { name, email, password, role, specialty, village });
    console.log(`Created ${user.role} account: ${user.name} <${user.email}> (id: ${user.id}, verified: ${user.verified})`);
  } finally {
    await store.close();
  }
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
