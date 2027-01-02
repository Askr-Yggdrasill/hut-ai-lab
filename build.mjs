// Inline the artwork, fonts and scripts so the page also works offline via file://.
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const read = path => readFileSync(new URL(path, import.meta.url));
const source = path => read('src/' + path).toString('utf8');
const data = new Map();
function image(path) {
  const type = path.split('.').pop().toLowerCase().replace(/^jpg$/, 'jpeg');
  if (!data.has(path)) data.set(path, 'data:image/' + type + ';base64,' + read(path).toString('base64'));
  return data.get(path);
}

function build() {
  const font = 'node_modules/@fontsource-variable/bodoni-moda/';
  const html = source('page.html')
    .replace(/<link rel="stylesheet" href="([\w.-]+)">/g, (_, file) => '<style>\n' + source(file) + '</style>')
    .replace(/<script src="([\w.-]+)"><\/script>/g, (_, file) => '<script>\n' + source(file) + '</script>')
    .replace('BODONI_FONT', () => 'data:font/woff2;base64,' + read(font+'files/bodoni-moda-latin-standard-italic.woff2').toString('base64'))
    .replace('<!-- FONT_LICENSE -->', () => '<script type="text/plain" id="font-license">\n' + read(font+'LICENSE').toString() + '\n</script>')
    .replace(/\.\.\/(assets\/[^"'\\/\r\n?#:]+?\.(?:webp|png|jpe?g|avif))(?=["')])/gi, (_, path) => image(path));
  writeFileSync(new URL('index.html', import.meta.url), html);
  console.log('index.html', Math.round(Buffer.byteLength(html) / 1024), 'KiB,', data.size, 'embedded images');
  return html;
}

build();
if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT || 4173);
  createServer((request, response) => {
    const path = request.url.split('?')[0];
    if (!['/', '/index.html'].includes(path)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(read('index.html'));
  }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
}
