const fileInput = document.querySelector("#video-file");
const previewContainer = document.querySelector("#preview-container");
const videoPreview = document.querySelector("#video-preview");
const errorMessage = document.querySelector("#upload-error");

const maxFileSize = 100 * 1024 * 1024;
const maxDuration = 60;
let previewUrl = null;

function clearPreview() {
  previewContainer.hidden = true;
  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }

  videoPreview.removeAttribute("src");
  videoPreview.load();
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

fileInput.addEventListener("change", () => {
  clearPreview();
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

    previewContainer.hidden = false;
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
