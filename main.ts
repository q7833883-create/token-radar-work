import * as fs from 'node:fs';
import { join } from 'node:path';
import { build, validate } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

function option(key, fallback) {
  const flag = '--' + key;
  const index = process.argv.indexOf(flag);
  if (index >= 0 && process.argv[index+1]) return process.argv[index+1];
  return process.argv.find(v=>v.startsWith(flag+'='))?.slice(flag.length+1) ?? fallback;
}

function run() {
  const input = option('input','/input');
  const out = option('output',process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  const file = fs.statSync(input).isDirectory() ? join(input,'snapshot.json') : input;
  const snapshot = JSON.parse(fs.readFileSync(file,'utf8'));
  const data = build(snapshot);
  validate(data.rows,snapshot);
  const board = JSON.stringify({rows:data.rows});
  if (Buffer.byteLength(board) > 8*1024*1024) throw Error('Board exceeds 8 MiB');
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(join(out,'board.json'),board);
  fs.writeFileSync(join(out,'data.js'),'window.RADAR='+JSON.stringify(data)+';\n');
  for (const folder of ['dashboard','screenshots']) {
    const source = join(import.meta.dirname,folder);
    if (fs.existsSync(source)) fs.cpSync(source,join(out,folder),{recursive:true});
  }
  const imageDir = join(import.meta.dirname,'screenshots');
  const entries = fs.existsSync(imageDir) ? fs.readdirSync(imageDir,{withFileTypes:true}) : [];
  const images = entries.filter(f=>f.isFile() && /\.(png|jpe?g)$/i.test(f.name));
  if (images.length < 3) throw Error('At least 3 screenshots are required; found '+images.length);
  const dossier = buildDossier(out,{text_max_bytes:65536,screenshots:{max:4,max_bytes:524288},dashboard:{max_files:400,max_bytes:4194304}});
  fs.writeFileSync(join(out,'dossier.json'),dossier);
  console.log(data.rows.length+' ranked · '+data.watchlist.length+' watchlist · '+data.live.length+' live');
}
try { run(); } catch (error) { console.error('Token radar:',error.message); process.exitCode=1; }
