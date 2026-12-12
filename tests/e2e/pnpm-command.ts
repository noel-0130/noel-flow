import { spawnSync } from 'node:child_process';

const hasPnpm =
  spawnSync('pnpm', ['--version'], {
    stdio: 'ignore',
    shell: process.platform === 'win32',
  }).status === 0;

// CI installs pnpm via pnpm/action-setup; the npx fallback covers sandboxes
// where pnpm is not on PATH.
export const pnpmCommand = hasPnpm ? 'pnpm' : 'npx pnpm@9.15.9';
