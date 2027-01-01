#ifndef KSS_RENDER_H
#define KSS_RENDER_H

#ifdef __cplusplus
extern "C" {
#endif

enum {
  KSS_RENDER_OK = 0,
  KSS_RENDER_INVALID = 1,
  KSS_RENDER_FAILED = 2,
  KSS_RENDER_SILENT = 3,
  KSS_RENDER_IO = 4,
};

/* Render a .kss/.kssx file to a 16-bit mono WAV.
 * mode is "all", "psg", or "scc". Masks are applied after reset.
 * If the requested song is silent or only a short effect, the first
 * sustained song is used. */
int kss_render_wav(const char *kss_path, const char *wav_path, const char *mode, int song);

#ifdef __cplusplus
}
#endif

#endif
