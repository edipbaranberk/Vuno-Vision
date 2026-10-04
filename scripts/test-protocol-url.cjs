const { app } = require('electron');
const path = require('path');
const { registerScheme, setupProtocolHandler, authorizeDirectory } = require('../src/main/protocol.cjs');

registerScheme();

app.whenReady().then(async () => {
  setupProtocolHandler();
  const fixturesDir = path.resolve(__dirname, '../test-fixtures');
  authorizeDirectory(fixturesDir);

  const testPath = path.join(fixturesDir, 'photo_01.png');
  const safePath = testPath.replace(/\\/g, '/');

  const testUrls = [
    `vuno://file/${encodeURI(safePath)}`,
    `vuno://file/${safePath}`,
    `vuno://${safePath}`,
  ];

  for (const u of testUrls) {
    console.log('\nTesting URL:', u);
    try {
      const res = await fetch(u);
      console.log('Status:', res.status, res.statusText);
      if (res.ok) {
        const buf = await res.arrayBuffer();
        console.log('Success, read bytes:', buf.byteLength);
      } else {
        const text = await res.text();
        console.log('Response body:', text);
      }
    } catch (e) {
      console.log('Fetch error:', e.message);
    }
  }

  app.quit();
});
