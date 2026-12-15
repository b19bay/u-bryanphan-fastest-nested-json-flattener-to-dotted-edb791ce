// Flatten a JSON array of objects to dotted CSV: null-prototype maps,
// default UTF-16 header sort, output written in pieces.
import { readdirSync, readFileSync, openSync, writeSync, closeSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const names = readdirSync(inDir);
let id = names[0];
for (let i = 0; i < names.length; i++) {
  if (names[i].endsWith('.in')) { id = names[i]; break; }
}
const rows = JSON.parse(readFileSync(inDir + '/' + id, 'utf8'));

const colSeen = Object.create(null);
const cols = [];
const flat = new Array(rows.length);

function walk(obj, prefix, row) {
  for (const k in obj) {
    const v = obj[k];
    const name = prefix === '' ? k : prefix + '.' + k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      walk(v, name, row);
    } else {
      row[name] = v === null ? '' : typeof v === 'string' ? v
        : Array.isArray(v) ? JSON.stringify(v) : String(v);
      if (colSeen[name] === undefined) {
        colSeen[name] = 1;
        cols.push(name);
      }
    }
  }
}

for (let i = 0; i < rows.length; i++) {
  const row = Object.create(null);
  walk(rows[i], '', row);
  flat[i] = row;
}

cols.sort();
const nCols = cols.length;
const quoteRe = /[",\n\r]/;

function field(s) {
  return quoteRe.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
}

const fd = openSync(outDir + '/' + id.replace(/\.in$/, '.out'), 'w');
let parts = [];
let size = 0;
function push(s) {
  parts.push(s);
  size += s.length;
  if (size >= 262144) {
    writeSync(fd, parts.join(''));
    parts = [];
    size = 0;
  }
}

const head = new Array(nCols);
for (let i = 0; i < nCols; i++) head[i] = field(cols[i]);
push(head.join(',') + '\n');

const cells = new Array(nCols);
for (let r = 0; r < flat.length; r++) {
  const row = flat[r];
  for (let c = 0; c < nCols; c++) {
    const v = row[cols[c]];
    cells[c] = v === undefined || v === '' ? '' : field(v);
  }
  push(cells.join(',') + '\n');
}
if (parts.length) writeSync(fd, parts.join(''));
closeSync(fd);
