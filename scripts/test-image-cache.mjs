import assert from 'assert';
import { ImageCache } from '../src/renderer/src/core/image-cache.js';

function bitmap(width, height) {
  return {
    width,
    height,
    closed: false,
    close() { this.closed = true; },
  };
}

const cache = new ImageCache(8, 450 * 1024 * 1024);
const frameA = bitmap(10, 10);
const frameB = bitmap(10, 10);
const animated = {
  bitmap: frameA,
  width: 10,
  height: 10,
  path: 'clip.gif',
  format: 'gif',
  isAnimated: true,
  frameCount: 2,
  frames: [
    { bitmap: frameA, duration: 80 },
    { bitmap: frameB, duration: 80 },
  ],
};

cache.set('clip.gif', animated, ['clip.gif'], 'high');
const hit = cache.get('clip.gif');
assert.strictEqual(hit.format, 'gif');
assert.strictEqual(hit.path, 'clip.gif');
assert.strictEqual(hit.isAnimated, true);
assert.strictEqual(hit.frames.length, 2, 'animation frames must survive caching');

const before = cache.getStats().totalMemoryBytes;
cache.set('clip.gif', hit, ['clip.gif'], 'high');
const after = cache.getStats().totalMemoryBytes;
assert.strictEqual(after, before, 'revisiting a cached image must not inflate the memory counter');
assert.strictEqual(frameA.closed, false);
assert.strictEqual(frameB.closed, false);

// Two frames of 10x10, the first aliases the main bitmap, so only two buffers are counted.
assert.strictEqual(before, 10 * 10 * 4 * 2);

cache.clear();
assert.strictEqual(frameA.closed, true, 'clear closes the main frame');
assert.strictEqual(frameB.closed, true, 'clear closes extra animation frames');

console.log('image cache preserves animation data and memory accounting');
