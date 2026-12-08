// Screen recordings made with the extension's "record an area" tool.
//
// The extension records the whole tab (that's all tabCapture can do) and
// Cloudinary crops it to the chosen box, as the first step of the transcode.
//
// The extension uploads the raw recording straight to Cloudinary (a video is
// far too big to pass through a Vercel Function, whose request bodies cap at
// 4.5 MB), using a signature from /sign-upload. Cloudinary then transcodes it
// while the upload request is still open (eager, synchronous), so the moment
// the extension hears back, the compressed copy already exists.
//
// The transcode settings are chosen for frame-by-frame review on webmark:
//   vc_h264:high      H.264 plays everywhere, including Safari/iOS
//   q_auto:good       Cloudinary picks the bitrate; UI footage compresses well
//   fps_60            tab capture is variable frame rate (it only emits a frame
//                     when the page repaints); resampling to a constant 60fps
//                     makes "one frame" always mean 16.67ms
//   ki_0.5            a keyframe every 0.5s, so seeking to any frame decodes at
//                     most 30 frames instead of the whole clip
//   ac_none           recordings carry no audio
//   c_limit,w/h_2560  cap huge retina recordings
const FOLDER = "webmark_recordings";
const FPS = 60;
const VIDEO_TRANSFORM = "vc_h264:high,q_auto:good,fps_60,ki_0.5,ac_none,c_limit,w_2560,h_2560";
const POSTER_TRANSFORM = "so_0,c_limit,w_1280,h_1280,q_auto:good";
const MAX_SIDE = 8192;

// `{ x, y, width, height }` in captured pixels → a Cloudinary crop step, or
// null if it isn't a sane rectangle. No crop at all is allowed (empty string).
function cropStep(crop) {
  if (crop == null) return "";
  const { x, y, width, height } = crop;
  const ok =
    [x, y, width, height].every((n) => Number.isInteger(n) && n >= 0 && n <= MAX_SIDE) &&
    width >= 2 &&
    height >= 2;
  return ok ? `c_crop,x_${x},y_${y},w_${width},h_${height}/` : null;
}

function eagerFor(step) {
  return `${step}${VIDEO_TRANSFORM}/mp4|${step}${POSTER_TRANSFORM}/jpg`;
}

function deliveryUrls(cloudName, publicId, version, step = "") {
  const base = `https://res.cloudinary.com/${cloudName}/video/upload`;
  return {
    imageUrl: `${base}/${step}${VIDEO_TRANSFORM}/v${version}/${publicId}.mp4`,
    posterUrl: `${base}/${step}${POSTER_TRANSFORM}/v${version}/${publicId}.jpg`,
  };
}

// Only accept assets this tool could have created.
function isRecordingPublicId(publicId) {
  return typeof publicId === "string" && new RegExp(`^${FOLDER}/[\\w-]{1,128}$`).test(publicId);
}

module.exports = { FOLDER, FPS, cropStep, eagerFor, deliveryUrls, isRecordingPublicId };
