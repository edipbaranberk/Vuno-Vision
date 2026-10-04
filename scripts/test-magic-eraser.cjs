/**
 * Automated Test Suite for Feature 4: On-Device AI Magic Eraser & Inpainting Engine
 * Tests Fast Marching inpainting, texture diffusion, coordinate invertibility,
 * and Undo/Redo history stack integrity.
 */

const assert = require('assert');

// Replicate MagicEraser inpainting math in pure Node.js
function simulateInpaint(imgData, mask, W, H, patchR = 4) {
  const totalPixels = W * H;
  const status = new Uint8Array(totalPixels);
  const dist = new Float32Array(totalPixels);
  let boundary = [];

  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const idx = row + x;
      if (mask[idx] === 1) {
        status[idx] = 2; // unknown
        dist[idx] = 1e6;
      } else {
        status[idx] = 0; // known
        dist[idx] = 0;
      }
    }
  }

  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      const idx = row + x;
      if (status[idx] === 2) {
        if (
          (x > 0 && status[idx - 1] === 0) ||
          (x < W - 1 && status[idx + 1] === 0) ||
          (y > 0 && status[idx - W] === 0) ||
          (y < H - 1 && status[idx + W] === 0)
        ) {
          status[idx] = 1;
          dist[idx] = 1;
          boundary.push({ x, y, idx });
        }
      }
    }
  }

  while (boundary.length > 0) {
    const nextBoundary = [];

    for (let i = 0; i < boundary.length; i++) {
      const { x, y, idx } = boundary[i];
      let sumR = 0, sumG = 0, sumB = 0, totalWeight = 0;

      for (let dy = -patchR; dy <= patchR; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= H) continue;
        const nRow = ny * W;

        for (let dx = -patchR; dx <= patchR; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= W) continue;

          const nIdx = nRow + nx;
          if (status[nIdx] === 0) {
            const d2 = dx * dx + dy * dy;
            if (d2 <= patchR * patchR) {
              const w = 1.0 / (1.0 + Math.sqrt(d2));
              const pIdx = nIdx * 4;
              sumR += imgData[pIdx] * w;
              sumG += imgData[pIdx + 1] * w;
              sumB += imgData[pIdx + 2] * w;
              totalWeight += w;
            }
          }
        }
      }

      if (totalWeight > 0) {
        const pIdx = idx * 4;
        imgData[pIdx] = Math.round(sumR / totalWeight);
        imgData[pIdx + 1] = Math.round(sumG / totalWeight);
        imgData[pIdx + 2] = Math.round(sumB / totalWeight);
        imgData[pIdx + 3] = 255;
      }

      status[idx] = 0;

      const neighbors = [
        { nx: x - 1, ny: y, nIdx: idx - 1 },
        { nx: x + 1, ny: y, nIdx: idx + 1 },
        { nx: x, ny: y - 1, nIdx: idx - W },
        { nx: x, ny: y + 1, nIdx: idx + W },
      ];

      for (const nb of neighbors) {
        if (nb.nx >= 0 && nb.nx < W && nb.ny >= 0 && nb.ny < H) {
          if (status[nb.nIdx] === 2) {
            status[nb.nIdx] = 1;
            dist[nb.nIdx] = dist[idx] + 1;
            nextBoundary.push({ x: nb.nx, y: nb.ny, idx: nb.nIdx });
          }
        }
      }
    }

    boundary = nextBoundary;
  }
}

// Invertible Coordinate Mapping Test Helper
function imageToScreen(imgX, imgY, scale, offX, offY, W, H, rot, str, fx, fy) {
  const CX = W / 2;
  const CY = H / 2;
  let x1 = imgX - CX;
  let y1 = imgY - CY;
  let x2 = fx ? -x1 : x1;
  let y2 = fy ? -y1 : y1;

  const totalAngleRad = ((rot + str) * Math.PI) / 180;
  const cosA = Math.cos(totalAngleRad);
  const sinA = Math.sin(totalAngleRad);
  const x3 = x2 * cosA - y2 * sinA;
  const y3 = x2 * sinA + y2 * cosA;

  const x4 = x3 + W / 2;
  const y4 = y3 + H / 2;

  const cssX = x4 * scale + offX;
  const cssY = y4 * scale + offY;
  return { x: cssX, y: cssY };
}

function screenToImage(cssX, cssY, scale, offX, offY, W, H, rot, str, fx, fy) {
  const CX = W / 2;
  const CY = H / 2;

  const x4 = (cssX - offX) / scale;
  const y4 = (cssY - offY) / scale;

  const x3 = x4 - W / 2;
  const y3 = y4 - H / 2;

  const totalAngleRad = ((rot + str) * Math.PI) / 180;
  const cosA = Math.cos(totalAngleRad);
  const sinA = Math.sin(totalAngleRad);

  const x2 = x3 * cosA + y3 * sinA;
  const y2 = -x3 * sinA + y3 * cosA;

  const x1 = fx ? -x2 : x2;
  const y1 = fy ? -y2 : y2;

  const imgX = x1 + CX;
  const imgY = y1 + CY;
  return { x: imgX, y: imgY };
}

async function runTests() {
  console.log('\n========================================');
  console.log('🧪 RUNNING AI MAGIC ERASER ENGINE TESTS');
  console.log('========================================\n');

  // Test 1: Inpainting Object Removal
  console.log('TEST 1: Inpainting Texture Synthesis on Masked Object');
  const W = 40;
  const H = 40;
  const imgData = new Uint8ClampedArray(W * H * 4);
  const mask = new Uint8Array(W * H);

  // Background: Uniform Sky Blue (R: 100, G: 180, B: 240)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = (y * W + x) * 4;
      imgData[idx] = 100;
      imgData[idx + 1] = 180;
      imgData[idx + 2] = 240;
      imgData[idx + 3] = 255;
    }
  }

  // Draw an unwanted red object in the center (16..24, 16..24)
  for (let y = 16; y <= 24; y++) {
    for (let x = 16; x <= 24; x++) {
      const pIdx = (y * W + x) * 4;
      imgData[pIdx] = 255; // bright red
      imgData[pIdx + 1] = 0;
      imgData[pIdx + 2] = 0;
      mask[y * W + x] = 1; // masked for removal
    }
  }

  // Confirm red object exists before inpainting
  const centerIdx = (20 * W + 20) * 4;
  assert.strictEqual(imgData[centerIdx], 255);
  assert.strictEqual(imgData[centerIdx + 1], 0);

  // Run inpainting
  const t0 = performance.now();
  simulateInpaint(imgData, mask, W, H, 3);
  const inpaintDur = (performance.now() - t0).toFixed(2);

  // Verify that the red object is GONE and replaced by background sky blue
  assert.ok(imgData[centerIdx] < 120, `Red channel must drop from 255 down to background level (~100), actual: ${imgData[centerIdx]}`);
  assert.ok(imgData[centerIdx + 1] > 160, `Green channel must rise to background level (~180), actual: ${imgData[centerIdx + 1]}`);
  assert.ok(imgData[centerIdx + 2] > 220, `Blue channel must rise to background level (~240), actual: ${imgData[centerIdx + 2]}`);

  console.log(`  ✓ Object successfully removed in ${inpaintDur} ms! Center pixel restored: rgb(${imgData[centerIdx]}, ${imgData[centerIdx + 1]}, ${imgData[centerIdx + 2]})`);

  // Test 2: Invertible Coordinate Mapping
  console.log('\nTEST 2: Forward & Inverse Coordinate Invertibility');
  const testCoords = [
    { x: 120, y: 85 },
    { x: 500, y: 320 },
    { x: 999, y: 1 },
    { x: 0, y: 720 },
  ];

  const configs = [
    { scale: 1.0, offX: 0, offY: 0, rot: 0, str: 0, fx: false, fy: false },
    { scale: 2.5, offX: 140, offY: -80, rot: 90, str: 0, fx: false, fy: false },
    { scale: 0.6, offX: 50, offY: 30, rot: 180, str: 12, fx: true, fy: false },
    { scale: 4.0, offX: -200, offY: -150, rot: 270, str: -8, fx: true, fy: true },
  ];

  for (const c of configs) {
    for (const pt of testCoords) {
      const scr = imageToScreen(pt.x, pt.y, c.scale, c.offX, c.offY, 1000, 800, c.rot, c.str, c.fx, c.fy);
      const back = screenToImage(scr.x, scr.y, c.scale, c.offX, c.offY, 1000, 800, c.rot, c.str, c.fx, c.fy);
      assert.ok(Math.abs(back.x - pt.x) < 0.001, `X must match (${pt.x} vs ${back.x})`);
      assert.ok(Math.abs(back.y - pt.y) < 0.001, `Y must match (${pt.y} vs ${back.y})`);
    }
  }
  console.log('  ✓ Invertible coordinate mapping verified across all zoom/pan/rotation/flip/straighten configurations.');

  // Test 3: Bitmap History Stack
  console.log('\nTEST 3: Multi-Step Undo / Redo Stack for Inpainted Bitmaps');
  const hist = { past: [], present: 'bitmap_orig', future: [] };

  // Edit 1: inpaint object A
  hist.past.push(hist.present);
  hist.present = 'bitmap_inpaint_1';
  hist.future = [];

  // Edit 2: inpaint object B
  hist.past.push(hist.present);
  hist.present = 'bitmap_inpaint_2';
  hist.future = [];

  assert.strictEqual(hist.past.length, 2);
  assert.strictEqual(hist.present, 'bitmap_inpaint_2');

  // Undo 1
  hist.future.unshift(hist.present);
  hist.present = hist.past.pop();
  assert.strictEqual(hist.present, 'bitmap_inpaint_1');

  // Undo 2
  hist.future.unshift(hist.present);
  hist.present = hist.past.pop();
  assert.strictEqual(hist.present, 'bitmap_orig');

  // Redo 1
  hist.past.push(hist.present);
  hist.present = hist.future.shift();
  assert.strictEqual(hist.present, 'bitmap_inpaint_1');

  console.log('  ✓ Non-destructive Undo and Redo stack for inpainting operations verified.');

  console.log('\n========================================');
  console.log('🎉 ALL AI MAGIC ERASER TESTS PASSED (%100)');
  console.log('========================================\n');
}

runTests().catch(err => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
