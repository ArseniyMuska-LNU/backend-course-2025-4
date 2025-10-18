const { program } = require('commander');
const fs = require('fs');
const http = require('http');

program
  .requiredOption('-i, --input <path>', 'path to input file')
  .requiredOption('-h, --host <host>', 'server host')
  .requiredOption('-p, --port <port>', 'server port', (v) => parseInt(v, 10));

program.parse(process.argv);
const opts = program.opts();

if (!fs.existsSync(opts.input)) {
  console.error('Cannot find input file');
  process.exit(1);
}

let fileContent = '';
try {
  fileContent = fs.readFileSync(opts.input, 'utf8');
} catch (err) {
  console.error(err.name + ': ' + err.message);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(fileContent);
});

server.listen(opts.port, opts.host, () => {
  console.log(`Server is running at http://${opts.host}:${opts.port}/`);
});
