/** Desktop folder size in px; narrower screens shrink the width to what fits. */
export const FOLDER_WIDTH = 340;
export const FOLDER_HEIGHT = 246;
/** How much of each folder behind shows above the one in front. */
export const RISE = 24;
/** Folders drawn behind the front one. */
export const DEPTH = 9;
/** Room under the front folder for the passed ones to stick out into. */
export const BELOW = 140;
/** The highest the front folder rests, so that pulling it out always lifts it. */
export const REST_TOP = 176;
/** Where a pulled out folder's top sits, leaving room above it for the papers. */
export const PULL_TOP = 136;
/** How much of each paper shows above the one in front of it. */
export const PAPER_STRIP = 22;
/** One height for every state and any number of folders, so nothing on the page moves. */
export const STAGE_HEIGHT = DEPTH * RISE + FOLDER_HEIGHT + BELOW;

const SCALE_STEP = 0.035;

/** Outline of a folder: a wide tab on the left that curves down to the right part. */
export function folderPath(width: number, height: number): string {
  const tab = Math.min(188, Math.round(width * 0.56));
  return [
    `M0 18Q0 0 18 0H${tab - 36}`,
    `C${tab - 18} 0 ${tab - 18} 30 ${tab} 30`,
    `H${width - 18}Q${width} 30 ${width} 48`,
    `V${height - 18}Q${width} ${height} ${width - 18} ${height}`,
    `H18Q0 ${height} 0 ${height - 18}Z`,
  ].join('');
}

export type Pose = { y: number; tilt: number; scale: number; opacity: number };

const mix = (from: number, to: number, part: number) => from + (to - from) * part;

/**
 * Where a folder sits, by its distance from the front one: positive is behind, negative is passed.
 * Folders turn on their bottom edge, so `y` is how far that edge moved; a positive tilt leans back.
 */
export function folderPose(offset: number): Pose {
  if (offset >= 0) {
    const scale = 1 - SCALE_STEP * offset;
    return {
      // The second part makes up for the top dropping as the folder shrinks toward its bottom.
      y: -(RISE * offset + FOLDER_HEIGHT * (1 - scale)),
      tilt: Math.min(8, offset * 4),
      scale,
      opacity: Math.min(1, Math.max(0, DEPTH + 1 - offset)),
    };
  }
  const passed = -offset;
  if (passed <= 1) {
    return { y: 120 * passed, tilt: -58 * passed, scale: 1, opacity: 1 };
  }
  const further = Math.min(1, passed - 1);
  return {
    y: mix(120, 136, further),
    tilt: mix(-58, -80, further),
    scale: 1,
    opacity: passed <= 2 ? mix(1, 0.4, further) : Math.max(0, 0.4 * (3 - passed)),
  };
}
