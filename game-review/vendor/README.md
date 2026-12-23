# FFmpeg.wasm vendor files

These files are served from this site; the page does not load the FFmpeg runtime from a CDN.

- `ffmpeg/ffmpeg.js` and `ffmpeg/814.ffmpeg.js`: `@ffmpeg/ffmpeg` 0.12.15, MIT.
- `core/ffmpeg-core.js` and `core/ffmpeg-core.wasm`: `@ffmpeg/core` 0.12.10, GPL-2.0-or-later. This is the single-threaded core, not `@ffmpeg/core-mt`.

The wrapper and its worker chunk must stay together in `ffmpeg/`. The page passes local URLs for the core JavaScript and WebAssembly files.

Package sources:

- https://registry.npmjs.org/@ffmpeg/ffmpeg/-/ffmpeg-0.12.15.tgz
- https://registry.npmjs.org/@ffmpeg/core/-/core-0.12.10.tgz

The corresponding license texts are included as `LICENSE-MIT.txt` and `LICENSE-GPL-2.0.txt`.
The FFmpeg.wasm source and build scripts are available at https://github.com/ffmpegwasm/ffmpeg.wasm.
