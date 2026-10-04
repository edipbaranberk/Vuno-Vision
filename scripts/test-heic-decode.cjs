const fs = require('fs');
const path = require('path');
const decode = require('heic-decode');

async function test() {
  const filePath = path.resolve(__dirname, '../test-fixtures/real_sample.heic');
  const buffer = fs.readFileSync(filePath);

  console.log('Testing heic-decode on real_sample.heic...');

  // 1st Decode (includes WASM initialization)
  const t0 = performance.now();
  const res1 = await decode({ buffer });
  const t1 = performance.now();
  console.log(`1st Decode (with WASM init): ${(t1 - t0).toFixed(1)} ms | ${res1.width} × ${res1.height}`);

  // 2nd Decode (warm WASM)
  const t2 = performance.now();
  const res2 = await decode({ buffer });
  const t3 = performance.now();
  console.log(`2nd Decode (warm WASM): ${(t3 - t2).toFixed(1)} ms | ${res2.width} × ${res2.height}`);

  // HEIF extension test
  const heifPath = path.resolve(__dirname, '../test-fixtures/real_sample.heif');
  fs.copyFileSync(filePath, heifPath);
  console.log('Created real_sample.heif');
}

test().catch(err => {
  console.error('HEIC decode error:', err);
  process.exit(1);
});
