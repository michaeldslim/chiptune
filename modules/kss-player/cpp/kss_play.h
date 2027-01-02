#ifndef KSS_PLAY_H
#define KSS_PLAY_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

enum { KSS_PLAY_SAMPLE_RATE = 44100 };
enum { KSS_PLAY_DEFAULT_MAX_MS = 180000 };

/* Open one song for live PCM fill.
 * loop != 0: restart the same song at duration, one loop, song end, or the default cap.
 * loop == 0 && duration_ms > 0: play that long. Driver stop still ends the song.
 * Mid-song silence does not cut a timed track.
 * loop == 0 && duration_ms <= 0: stop on song end, one loop, or the default cap. */
int kss_play_open(const char *kss_path, const char *mode, int song, int duration_ms, int loop);
int kss_play_fill(int16_t *out, int samples);
void kss_play_close(void);
void kss_play_set_volume(float volume);
void kss_play_set_loop(int loop);
int kss_play_is_open(void);

#ifdef __cplusplus
}
#endif

#endif
