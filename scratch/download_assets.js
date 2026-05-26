const fs = require('fs');
const path = require('path');
const http = require('http');

const assets = [
  {
    url: 'http://localhost:3845/assets/36621056d057424c64486450ec526f8361b3f212.svg',
    filename: 'figma-logo-v1.svg'
  },
  {
    url: 'http://localhost:3845/assets/f9c767e7628a3679826d86f9f61e3177e7cf2904.svg',
    filename: 'figma-logo-v2.svg'
  },
  {
    url: 'http://localhost:3845/assets/db9f1b0157a4b1f2502997430253cee209917a98.svg',
    filename: 'figma-dot-inactive.svg'
  },
  {
    url: 'http://localhost:3845/assets/3d14e77e3ba98312a5e086c9ba021ba3448691e0.svg',
    filename: 'figma-dot-active.svg'
  }
];

const destDir = path.join(__dirname, '..', 'public', 'assets');

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

function download(url, dest) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`Failed to download ${url}: status code ${res.statusCode}`));
        return;
      }
      const fileStream = fs.createWriteStream(dest);
      res.pipe(fileStream);
      fileStream.on('finish', () => {
        fileStream.close();
        console.log(`Downloaded ${url} to ${dest}`);
        resolve();
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
}

async function main() {
  for (const asset of assets) {
    try {
      const destPath = path.join(destDir, asset.filename);
      await download(asset.url, destPath);
    } catch (e) {
      console.error(e.message);
    }
  }
}

main();
