const fileInput = document.querySelector("#video-file");
const previewContainer = document.querySelector("#preview-container");
const videoPreview = document.querySelector("#video-preview");
const errorMessage = document.querySelector("#upload-error");
const createButton = document.querySelector("#create-review-button");
const processingStatus = document.querySelector("#processing-status");
const statusMessage = document.querySelector("#status-message");
const processingProgress = document.querySelector("#processing-progress");
const resultContainer = document.querySelector("#result-container");
const resultPreview = document.querySelector("#result-preview");
const downloadLink = document.querySelector("#download-link");

const maxFileSize = 100 * 1024 * 1024;
const maxDuration = 60;
const ratingDuration = 4;
let previewUrl = null;
let resultUrl = null;
let selectedFile = null;
let selectedClipDuration = null;
let ffmpeg = null;
let ffmpegLoading = null;
let isProcessing = false;

function clearPreview() {
  previewContainer.hidden = true;
  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }

  videoPreview.removeAttribute("src");
  videoPreview.load();
}

function clearResult() {
  resultContainer.hidden = true;
  if (resultUrl) {
    URL.revokeObjectURL(resultUrl);
    resultUrl = null;
  }

  resultPreview.removeAttribute("src");
  resultPreview.load();
  downloadLink.removeAttribute("href");
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function setStatus(message, percent) {
  processingStatus.hidden = false;
  statusMessage.textContent = message;
  processingProgress.value = percent;
}

function updateCreateButton() {
  fileInput.disabled = isProcessing;
  createButton.disabled = isProcessing || !selectedFile;
}

function getVideoDuration(url) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";

    const cleanUp = () => {
      video.removeAttribute("src");
      video.load();
    };

    video.addEventListener("loadedmetadata", () => {
      const duration = video.duration;
      cleanUp();
      if (Number.isFinite(duration)) {
        resolve(duration);
      } else {
        reject(new Error("The wheel video duration could not be read."));
      }
    }, { once: true });

    video.addEventListener("error", () => {
      cleanUp();
      reject(new Error("The wheel video could not be loaded."));
    }, { once: true });

    video.src = url;
  });
}

async function loadFFmpeg() {
  if (ffmpeg && ffmpeg.loaded) {
    return ffmpeg;
  }
  if (ffmpegLoading) {
    return ffmpegLoading;
  }

  const instance = new FFmpegWASM.FFmpeg();
  instance.on("progress", ({ progress }) => {
    if (isProcessing && Number.isFinite(progress)) {
      const percent = Math.max(0, Math.min(99, Math.round(progress * 100)));
      setStatus(`Creating review video: ${percent}%`, percent);
    }
  });

  ffmpeg = instance;
  ffmpegLoading = instance.load({
    coreURL: new URL("vendor/core/ffmpeg-core.js", document.baseURI).href,
    wasmURL: new URL("vendor/core/ffmpeg-core.wasm", document.baseURI).href
  }).then(() => instance).catch((error) => {
    instance.terminate();
    ffmpeg = null;
    throw error;
  }).finally(() => {
    ffmpegLoading = null;
  });

  return ffmpegLoading;
}

async function readAsset(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Could not load ${path} (${response.status}).`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

function videoSegmentFilter(inputIndex, label) {
  return `[${inputIndex}:v:0]scale=720:1280:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos,pad=720:1280:(ow-iw)/2:(oh-ih)/2:black,fps=30,setsar=1,format=yuv420p,setpts=PTS-STARTPTS[${label}]`;
}

fileInput.addEventListener("change", () => {
  selectedFile = null;
  selectedClipDuration = null;
  updateCreateButton();
  clearPreview();
  clearResult();
  processingStatus.hidden = true;
  errorMessage.textContent = "";
  errorMessage.hidden = true;

  const file = fileInput.files[0];
  if (!file) {
    return;
  }

  if (file.size > maxFileSize) {
    showError("This video is too large. Choose a file that is 100 MB or smaller.");
    fileInput.value = "";
    return;
  }

  previewUrl = URL.createObjectURL(file);
  const selectedPreviewUrl = previewUrl;
  videoPreview.src = selectedPreviewUrl;

  videoPreview.addEventListener("loadedmetadata", () => {
    if (previewUrl !== selectedPreviewUrl) {
      return;
    }

    if (!Number.isFinite(videoPreview.duration)) {
      clearPreview();
      showError("The video duration could not be read. Choose a different video.");
      fileInput.value = "";
      return;
    }

    if (videoPreview.duration > maxDuration) {
      clearPreview();
      showError("This video is too long. Choose a clip that is 60 seconds or shorter.");
      fileInput.value = "";
      return;
    }

    selectedFile = file;
    selectedClipDuration = videoPreview.duration;
    previewContainer.hidden = false;
    updateCreateButton();
  }, { once: true });

  videoPreview.addEventListener("error", () => {
    if (previewUrl !== selectedPreviewUrl) {
      return;
    }

    clearPreview();
    showError("This video could not be previewed. Choose a different video.");
    fileInput.value = "";
  }, { once: true });
});

createButton.addEventListener("click", async () => {
  if (!selectedFile || !selectedClipDuration || isProcessing) {
    return;
  }

  const file = selectedFile;
  const clipDuration = selectedClipDuration.toFixed(3);
  const wheelPath = new URL("assets/wheel.mp4", document.baseURI).href;
  const musicPath = new URL("assets/music.mp3", document.baseURI).href;
  const ratingNumber = Math.floor(Math.random() * 3) + 1;
  const ratingPath = new URL(`assets/rating-${ratingNumber}.png`, document.baseURI).href;
  const outputPath = "review.mp4";

  isProcessing = true;
  updateCreateButton();
  clearResult();
  errorMessage.textContent = "";
  errorMessage.hidden = true;
  setStatus("Loading the video engine...", 0);

  try {
    const instance = await loadFFmpeg();

    setStatus("Preparing the selected rating and built-in media...", 0);
    const [wheelBytes, musicBytes, ratingBytes, wheelDurationValue] = await Promise.all([
      readAsset(wheelPath),
      readAsset(musicPath),
      readAsset(ratingPath),
      getVideoDuration(wheelPath)
    ]);
    const wheelDuration = wheelDurationValue.toFixed(3);
    const clipBytes = new Uint8Array(await file.arrayBuffer());

    await instance.writeFile("gameplay.mp4", clipBytes);
    await instance.writeFile("wheel.mp4", wheelBytes);
    await instance.writeFile("rating.png", ratingBytes);
    await instance.writeFile("music.mp3", musicBytes);

    const totalDuration = (Number(clipDuration) + Number(wheelDuration) + ratingDuration).toFixed(3);
    const filters = [
      videoSegmentFilter(0, "clipVideo"),
      videoSegmentFilter(1, "wheelVideo"),
      "[2:v:0]scale=720:1280:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos,pad=720:1280:(ow-iw)/2:(oh-ih)/2:black,fps=30,setsar=1,format=yuv420p,trim=duration=4,setpts=PTS-STARTPTS[ratingVideo]",
      "[clipVideo][wheelVideo][ratingVideo]concat=n=3:v=1:a=0[videoOut]",
      `[3:a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=0.7,apad,atrim=duration=${totalDuration},asetpts=PTS-STARTPTS[audioOut]`
    ];

    setStatus("Encoding your review video...", 0);
    const exitCode = await instance.exec([
      "-y",
      "-i", "gameplay.mp4",
      "-i", "wheel.mp4",
      "-loop", "1",
      "-framerate", "30",
      "-t", String(ratingDuration),
      "-i", "rating.png",
      "-stream_loop", "-1",
      "-i", "music.mp3",
      "-filter_complex", filters.join(";"),
      "-map", "[videoOut]",
      "-map", "[audioOut]",
      "-c:v", "libx264",
      "-preset", "ultrafast",
      "-crf", "23",
      "-threads", "1",
      "-pix_fmt", "yuv420p",
      "-r", "30",
      "-c:a", "aac",
      "-b:a", "128k",
      "-shortest",
      "-movflags", "+faststart",
      outputPath
    ]);

    if (exitCode !== 0) {
      throw new Error(`FFmpeg could not encode the video (exit code ${exitCode}).`);
    }

    const output = await instance.readFile(outputPath);
    for (const path of ["gameplay.mp4", "wheel.mp4", "rating.png", "music.mp3", outputPath]) {
      await instance.deleteFile(path);
    }

    resultUrl = URL.createObjectURL(new Blob([output], { type: "video/mp4" }));
    resultPreview.src = resultUrl;
    downloadLink.href = resultUrl;
    resultContainer.hidden = false;
    setStatus("Review created. Preview or download your video.", 100);
  } catch (error) {
    showError(`Could not create the review video. ${error instanceof Error ? error.message : String(error)}`);
    if (ffmpeg) {
      ffmpeg.terminate();
      ffmpeg = null;
      ffmpegLoading = null;
    }
  } finally {
    isProcessing = false;
    updateCreateButton();
  }
});