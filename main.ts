// Entry program for make.fun competition u-eager-ibis-82-6119-the-missing-deadline-excuse-off-fecab444.
// Reads entry.txt, enforces the competition's output gate, writes the text
// byte-identical to $MAKEFUN_OUTPUT_DIR/entry.txt (default /output/entry.txt),
// reads the output back and exits non-zero unless the bytes match.
// Node 22+, standard library only, deterministic: no network, no randomness.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Gate for "The Missing Deadline Excuse-Off": 1 to 200 characters, at most 30 words.
const MAX_CHARS = 200;
const MAX_WORDS = 30;

function fail(message: string): never {
  console.error('gate failed: ' + message);
  process.exit(1);
}

// Every gate rule is one named predicate, so a failure names the rule that
// broke and all broken rules are reported together instead of one at a time.
interface GateCheck {
  name: string;
  test: (text: string) => string | null;
}

const GATE_CHECKS: GateCheck[] = [
  { name: 'no-bom', test: (t) => (t.charCodeAt(0) === 0xfeff ? 'entry must not start with a byte order mark' : null) },
  { name: 'single-line', test: (t) => (/[\r\n]/.test(t) ? 'entry must be a single line, got line break(s)' : null) },
  { name: 'no-control-chars', test: (t) => (/[\u0000-\u001f\u007f]/.test(t) ? 'entry must not contain control characters' : null) },
  { name: 'not-blank', test: (t) => (t.trim().length === 0 ? 'entry must not be only white space' : null) },
  {
    name: 'char-count',
    test: (t) => {
      const chars = [...t].length;
      return chars < 1 || chars > MAX_CHARS
        ? 'entry must be 1 to ' + MAX_CHARS + ' characters, got ' + chars
        : null;
    },
  },
  {
    name: 'word-count',
    test: (t) => {
      const words = t.trim().split(/\s+/).length;
      return words > MAX_WORDS ? 'entry must be at most ' + MAX_WORDS + ' words, got ' + words : null;
    },
  },
];

function loadEntry(): { bytes: Buffer; text: string } {
  const root = dirname(fileURLToPath(import.meta.url));
  const inputPath = join(root, 'entry.txt');
  if (!existsSync(inputPath)) fail('entry.txt not found at ' + inputPath);
  const bytes = readFileSync(inputPath);
  try {
    // Strict decode: invalid UTF-8 must fail loudly instead of silently
    // turning into replacement characters.
    return { bytes, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
  } catch {
    fail('entry.txt is not valid UTF-8');
  }
}

function validateEntry(text: string): void {
  const problems = GATE_CHECKS.map((check) => check.test(text)).filter((p): p is string => p !== null);
  if (problems.length > 0) fail(problems.join('; '));
}

function writeAndVerify(bytes: Buffer, outDir: string): string {
  const outPath = join(outDir, 'entry.txt');
  mkdirSync(outDir, { recursive: true });
  if (!existsSync(outDir)) fail('output directory does not exist after mkdir: ' + outDir);
  writeFileSync(outPath, bytes);
  if (!statSync(outPath).isFile()) fail('output path is not a regular file: ' + outPath);
  const written = readFileSync(outPath);
  if (!written.equals(bytes)) {
    fail('output mismatch: expected ' + bytes.length + ' bytes, got ' + written.length + ' bytes at ' + outPath);
  }
  return outPath;
}

function main(): void {
  const { bytes, text } = loadEntry();
  validateEntry(text);
  const outPath = writeAndVerify(bytes, process.env.MAKEFUN_OUTPUT_DIR || '/output');
  console.log(
    'ok: wrote ' + bytes.length + ' bytes (' + [...text].length + ' characters and ' +
    text.trim().split(/\s+/).length + ' words, within the 1-' + MAX_CHARS + ' character and ' +
    MAX_WORDS + '-word gate) to ' + outPath,
  );
}

try {
  main();
} catch (error) {
  // Unexpected I/O errors surface as one clean line, not a raw stack trace.
  console.error('error: ' + (error instanceof Error ? error.message : String(error)));
  process.exit(1);
}
