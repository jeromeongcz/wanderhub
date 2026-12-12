// Phase 7: concise labels for where a picture or a shot gets its picture from, kept apart from approval status.
// Pure: the client shows these labels, and the tests check them.

export type PictureSource = 'Generated Image' | 'Uploaded Image';
export type ShotSource = 'Full-Shot Video' | 'Hybrid' | 'Uploaded Video' | 'Native Animation' | 'Generated Image' | 'Uploaded Image';

/** A picture's own source: an uploaded file, or a generated result. */
export function pictureSource(meta: {source?: unknown} | null | undefined): PictureSource {
  return meta?.source === 'upload' ? 'Uploaded Image' : 'Generated Image';
}

/** The source a shot's production shows. An approved entire-shot video wins; otherwise a shot whose keyframes are partly
 * uploaded video and partly native animation is Hybrid. A shot with no video shows its native picture. */
export function shotSource({fullShotVideo, videoKeyframes, animated, picture}:
  {fullShotVideo: boolean; videoKeyframes: number; animated: boolean; picture: PictureSource}): ShotSource {
  if (fullShotVideo) return 'Full-Shot Video';
  if (videoKeyframes > 0 && animated) return 'Hybrid';
  if (videoKeyframes > 0) return 'Uploaded Video';
  if (animated) return 'Native Animation';
  return picture;
}

/** A keyframe is covered when its shot plays an approved entire-shot video: it is kept, but it is not a missing blocker. */
export function keyframeCovered(shotHasFullShotVideo: boolean): boolean {
  return shotHasFullShotVideo;
}
