/* Browsers keep files for a while, and after an update they could mix old and new ones. So the pages ask for every file
   with a version made from what is in it (js/qr.js?v=1a2b3c4d). After changing a file: node tools/stamp.js */
const fs = require('fs'), path = require('path'), { createHash } = require('crypto');
const ROOT = path.join(__dirname, '..'), PAGES = ['index.html', 'arena.html', 'phone.html'];
const version = (f) => createHash('sha256').update(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8);
const stamped = (page) => page.replace(/(<script src|<link rel="stylesheet" href)="([\w/.-]+)(?:\?v=\w*)?"/g, (_, tag, f) => `${tag}="${f}?v=${version(f)}"`);
const old = () => PAGES.filter((p) => { const s = fs.readFileSync(path.join(ROOT, p), 'utf8'); return stamped(s) !== s; });
module.exports = { old };
if (require.main === module) { const l = old(); for (const p of l) { const f = path.join(ROOT, p); fs.writeFileSync(f, stamped(fs.readFileSync(f, 'utf8'))); } console.log(l.length ? 'New versions in ' + l.join(' and ') : 'Nothing to change'); }
