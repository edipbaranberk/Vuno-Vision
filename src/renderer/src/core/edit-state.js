/**
 * Vuno Vision - Non-Destructive Edit State & History Engine
 * Step 8: Complete immutable state management for rotation, flipping, cropping, and straightening.
 */

export class EditState {
  /**
   * @param {object} [data]
   * @param {number} [data.rotation=0] Normalized to 0, 90, 180, 270
   * @param {boolean} [data.flipX=false]
   * @param {boolean} [data.flipY=false]
   * @param {{ x: number, y: number, width: number, height: number }|null} [data.crop=null] Normalized [0, 1]
   * @param {number} [data.straighten=0] -45 to +45 degrees
   */
  constructor(data = {}) {
    // Normalize rotation strictly to 0, 90, 180, 270
    let rot = Math.round(Number(data.rotation) || 0) % 360;
    if (rot < 0) rot += 360;
    this.rotation = [0, 90, 180, 270].includes(rot) ? rot : 0;

    this.flipX = Boolean(data.flipX);
    this.flipY = Boolean(data.flipY);

    // Normalize crop: null or { x, y, width, height }
    if (data.crop && typeof data.crop === 'object') {
      const x = Math.max(0, Math.min(0.95, Number(data.crop.x) || 0));
      const y = Math.max(0, Math.min(0.95, Number(data.crop.y) || 0));
      const width = Math.max(0.05, Math.min(1 - x, Number(data.crop.width) || 1));
      const height = Math.max(0.05, Math.min(1 - y, Number(data.crop.height) || 1));
      this.crop = { x, y, width, height };
    } else {
      this.crop = null;
    }

    // Straighten angle clamped to -45..+45
    const str = Number(data.straighten) || 0;
    this.straighten = Math.max(-45, Math.min(45, str));
  }

  /**
   * Create deep clone
   * @returns {EditState}
   */
  clone() {
    return new EditState({
      rotation: this.rotation,
      flipX: this.flipX,
      flipY: this.flipY,
      crop: this.crop ? { ...this.crop } : null,
      straighten: this.straighten,
    });
  }

  /**
   * Determine if state represents unmodified original
   * @returns {boolean}
   */
  isDefault() {
    return (
      this.rotation === 0 &&
      !this.flipX &&
      !this.flipY &&
      this.crop === null &&
      this.straighten === 0
    );
  }

  /**
   * Rotate 90 degrees clockwise
   */
  rotateRight() {
    this.rotation = (this.rotation + 90) % 360;
  }

  /**
   * Rotate 90 degrees counter-clockwise
   */
  rotateLeft() {
    this.rotation = (this.rotation + 270) % 360;
  }

  /**
   * Toggle horizontal flip
   */
  toggleFlipX() {
    this.flipX = !this.flipX;
  }

  /**
   * Toggle vertical flip
   */
  toggleFlipY() {
    this.flipY = !this.flipY;
  }

  /**
   * Set crop region normalized to [0, 1]
   * @param {{ x: number, y: number, width: number, height: number }|null} crop 
   */
  setCrop(crop) {
    if (!crop) {
      this.crop = null;
      return;
    }
    const x = Math.max(0, Math.min(0.95, Number(crop.x) || 0));
    const y = Math.max(0, Math.min(0.95, Number(crop.y) || 0));
    const width = Math.max(0.05, Math.min(1 - x, Number(crop.width) || 1));
    const height = Math.max(0.05, Math.min(1 - y, Number(crop.height) || 1));
    this.crop = { x, y, width, height };
  }

  /**
   * Set fine angle straighten (-45 to +45)
   * @param {number} angle 
   */
  setStraighten(angle) {
    this.straighten = Math.max(-45, Math.min(45, Number(angle) || 0));
  }

  /**
   * Reset all edit values to baseline
   */
  reset() {
    this.rotation = 0;
    this.flipX = false;
    this.flipY = false;
    this.crop = null;
    this.straighten = 0;
  }

  /**
   * Compare equality with another EditState
   * @param {EditState} other 
   * @returns {boolean}
   */
  equals(other) {
    if (!other) return false;
    if (this.rotation !== other.rotation || this.flipX !== other.flipX || this.flipY !== other.flipY || this.straighten !== other.straighten) {
      return false;
    }
    if ((this.crop === null) !== (other.crop === null)) return false;
    if (this.crop && other.crop) {
      return (
        Math.abs(this.crop.x - other.crop.x) < 0.0001 &&
        Math.abs(this.crop.y - other.crop.y) < 0.0001 &&
        Math.abs(this.crop.width - other.crop.width) < 0.0001 &&
        Math.abs(this.crop.height - other.crop.height) < 0.0001
      );
    }
    return true;
  }
}

/**
 * Undo / Redo History Stack with bounded memory (max 50 states)
 */
export class EditHistory {
  /**
   * @param {EditState} [initialState]
   * @param {number} [maxStates=50]
   */
  constructor(initialState = new EditState(), maxStates = 50) {
    this.maxStates = maxStates;
    this.past = [];
    this.present = initialState.clone();
    this.future = [];
  }

  /**
   * Push a new state. Clears future (redo) stack.
   * @param {EditState} state 
   */
  push(state) {
    if (this.present.equals(state)) return; // No-op if identical
    this.past.push(this.present.clone());
    if (this.past.length > this.maxStates) {
      this.past.shift();
    }
    this.present = state.clone();
    this.future = [];
  }

  /**
   * Undo to previous state
   * @returns {EditState|null}
   */
  undo() {
    if (!this.canUndo()) return null;
    this.future.unshift(this.present.clone());
    this.present = this.past.pop();
    return this.present.clone();
  }

  /**
   * Redo to future state
   * @returns {EditState|null}
   */
  redo() {
    if (!this.canRedo()) return null;
    this.past.push(this.present.clone());
    this.present = this.future.shift();
    return this.present.clone();
  }

  canUndo() {
    return this.past.length > 0;
  }

  canRedo() {
    return this.future.length > 0;
  }

  /**
   * Clear history back to a given state
   * @param {EditState} [state]
   */
  reset(state = new EditState()) {
    this.past = [];
    this.present = state.clone();
    this.future = [];
  }
}

/**
 * Multi-file Edit State Manager (Map<filePath, EditHistory>)
 */
export class EditStateManager {
  constructor() {
    this.histories = new Map();
  }

  /**
   * Get or create history for specific file
   * @param {string} filePath 
   * @returns {EditHistory}
   */
  getHistory(filePath) {
    if (!filePath) return new EditHistory();
    if (!this.histories.has(filePath)) {
      this.histories.set(filePath, new EditHistory());
    }
    return this.histories.get(filePath);
  }

  /**
   * Get active present state for file
   * @param {string} filePath 
   * @returns {EditState}
   */
  getState(filePath) {
    return this.getHistory(filePath).present;
  }

  /**
   * Push new edit state for file
   * @param {string} filePath 
   * @param {EditState} newState 
   * @returns {EditState}
   */
  updateState(filePath, newState) {
    const history = this.getHistory(filePath);
    history.push(newState);
    return history.present;
  }

  /**
   * Undo for file
   * @param {string} filePath 
   * @returns {EditState|null}
   */
  undo(filePath) {
    return this.getHistory(filePath).undo();
  }

  /**
   * Redo for file
   * @param {string} filePath 
   * @returns {EditState|null}
   */
  redo(filePath) {
    return this.getHistory(filePath).redo();
  }

  /**
   * Reset file edits (records into history so Reset can be undone)
   * @param {string} filePath 
   * @returns {EditState}
   */
  reset(filePath) {
    const history = this.getHistory(filePath);
    if (!history.present.isDefault()) {
      const resetState = new EditState();
      history.push(resetState);
      return history.present;
    }
    return history.present;
  }

  /**
   * Check if file has non-default modifications
   * @param {string} filePath 
   * @returns {boolean}
   */
  hasEdits(filePath) {
    if (!filePath || !this.histories.has(filePath)) return false;
    return !this.histories.get(filePath).present.isDefault();
  }
}
