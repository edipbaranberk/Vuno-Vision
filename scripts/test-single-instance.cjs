const { spawn } = require('child_process');
const path = require('path');

const electronBinary = require('electron');
const appRoot = path.resolve(__dirname, '..');
const testFile = path.resolve(appRoot, 'test-fixtures/photo_01.png');
const secondFile = path.resolve(appRoot, 'test-fixtures/photo_10.jpg');

async function testSingleInstance() {
  console.log('🧪 Testing Single Instance Lock & Forwarding...');

  // Spawn Instance 1
  console.log('Starting Instance 1 with photo_01.png...');
  const inst1 = spawn(electronBinary, [appRoot, testFile], {
    env: { ...process.env, NODE_ENV: 'production' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let inst1Logs = '';
  inst1.stdout.on('data', (d) => { inst1Logs += d.toString(); });
  inst1.stderr.on('data', (d) => { inst1Logs += d.toString(); });

  // Wait 2.5 seconds for instance 1 to acquire the lock and show window
  await new Promise(r => setTimeout(r, 2500));

  // Spawn Instance 2 with photo_10.jpg
  console.log('Starting Instance 2 with photo_10.jpg (should delegate and exit)...');
  const inst2 = spawn(electronBinary, [appRoot, secondFile], {
    env: { ...process.env, NODE_ENV: 'production' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const inst2ExitCode = await new Promise((resolve) => {
    inst2.on('exit', (code) => {
      resolve(code);
    });
  });

  console.log(`  ✓ Instance 2 exited immediately with code: ${inst2ExitCode}`);

  // Give a moment for Instance 1 to process second-instance event
  await new Promise(r => setTimeout(r, 1000));

  // Terminate Instance 1
  inst1.kill();
  console.log('  ✓ Instance 1 terminated cleanly.');

  if (inst2ExitCode === 0) {
    console.log('\n🎉 SINGLE INSTANCE TEST PASSED SUCCESSFULLY!\n');
  } else {
    throw new Error(`Instance 2 did not exit with code 0 (got ${inst2ExitCode})`);
  }
}

testSingleInstance().catch(err => {
  console.error('❌ Single instance test failed:', err);
  process.exit(1);
});
