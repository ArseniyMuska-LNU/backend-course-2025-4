const { program } = require('commander');
const http = require('http');
const fs = require('fs').promises;
const url = require('url');
const { XMLBuilder } = require('fast-xml-parser');

program
  .requiredOption('-i, --input <path>', 'path to input JSON (house-price.json)')
  .requiredOption('-h, --host <host>', 'server host, e.g. 127.0.0.1')
  .requiredOption('-p, --port <port>', 'server port', v => parseInt(v, 10));

const opts = program.parse(process.argv).opts();
const builder = new XMLBuilder({ format: true });

async function readHouses(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  const data = JSON.parse(raw);

  if (!Array.isArray(data)) {
    throw new Error('JSON root is not an array');
  }

  return data
    .filter(x =>
      x && typeof x === 'object' &&
      Number.isFinite(Number(x.price)) &&
      Number.isFinite(Number(x.area)) &&
      typeof x.furnishingstatus === 'string'
    )
    .map(x => ({
      price: Number(x.price),
      area: Number(x.area),
      furnishingstatus: String(x.furnishingstatus)
    }));
}

function applyFilters(items, q) {
  let res = items;

  if (q.furnished === 'true') {
    res = res.filter(h => h.furnishingstatus === 'furnished');
  }

  if (q.max_price !== undefined) {
    const lim = Number(q.max_price);
    if (Number.isFinite(lim)) {
      res = res.filter(h => h.price < lim);
    }
  }

  return res;
}

function toXml(houses) {
  const obj = {
    houses: {
      house: houses.map(h => ({
        price: h.price,
        area: h.area,
        furnishingstatus: h.furnishingstatus
      }))
    }
  };
  return builder.build(obj);
}

const server = http.createServer(async (req, res) => {
  try {
    const { query } = url.parse(req.url, true);

    const all = await readHouses(opts.input);
    const filtered = applyFilters(all, query);
    const xml = toXml(filtered);

    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
    res.end(xml);

    fs.writeFile('output.xml', xml, 'utf8').catch(err =>
      console.error('[writeFile] ' + err.message)
    );
  } catch (err) {
    const errXml = builder.build({
      error: { message: 'Internal error: cannot read/parse source data' }
    });
    res.writeHead(500, { 'Content-Type': 'application/xml; charset=utf-8' });
    res.end(errXml);
    console.error('[500]', err.name + ':', err.message);
  }
});

server.listen(opts.port, opts.host, () => {
  console.log(`Server is running at http://${opts.host}:${opts.port}/`);
});