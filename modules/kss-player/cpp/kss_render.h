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

/* Render one song from a .kss/.kssx file to a 16-bit mono WAV.
 * mode is "all", "psg", or "scc". Masks are applied after reset.
 * The requested song number is played as-is. */
int kss_render_wav(const char *kss_path, const char *wav_path, const char *mode, int song);

enum { KSS_SONG_LONG = 1 };

/* Fill songs_out with unique song numbers that produce sound in "all" mix.
 * flags_out receives KSS_SONG_LONG when the song is still playing after
 * several seconds. Duplicate-sounding numbers keep the first occurrence.
 * Returns the count (>= 0), or a negative KSS_RENDER_* error. */
int kss_scan_songs(
    const char *kss_path,
    int *songs_out,
    int *flags_out,
    int max_songs);

#ifdef __cplusplus
}
#endif

#endif
