#include "kss_play.h"
#include "kss_render.h"

#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "kssplay.h"

#define MUTE_PSG 0x3f
#define MUTE_SCC 0x1f
#define MUTE_OPLL 0x3fff
#define MUTE_OPL 0x7fff
#define FILL_CHUNK 1024
#define SILENT_LIMIT_MS 5000

static pthread_mutex_t g_lock = PTHREAD_MUTEX_INITIALIZER;
static KSS *g_kss = NULL;
static KSSPLAY *g_player = NULL;
static uint32_t g_played = 0;
static uint32_t g_max_samples = 0;
static int g_duration_ms = 0;
static int g_loop = 0;
static int g_song = 0;
static char g_mode[8] = "all";
static int g_open = 0;
static float g_volume = 1.0f;

static const char *strip_file_uri(const char *path) {
  if (path && strncmp(path, "file://", 7) == 0) {
    return path + 7;
  }
  return path;
}

static int has_kss_magic(const uint8_t *data, uint32_t size) {
  if (size < 16) return 0;
  return (memcmp(data, "KSCC", 4) == 0) || (memcmp(data, "KSSX", 4) == 0);
}

static uint8_t *read_file(const char *path, uint32_t *size_out) {
  FILE *fp = fopen(path, "rb");
  uint8_t *buf;
  long size;

  if (!fp) return NULL;
  if (fseek(fp, 0, SEEK_END) != 0) {
    fclose(fp);
    return NULL;
  }
  size = ftell(fp);
  if (size <= 0) {
    fclose(fp);
    return NULL;
  }
  if (fseek(fp, 0, SEEK_SET) != 0) {
    fclose(fp);
    return NULL;
  }

  buf = (uint8_t *)malloc((size_t)size);
  if (!buf) {
    fclose(fp);
    return NULL;
  }
  if (fread(buf, 1, (size_t)size, fp) != (size_t)size) {
    free(buf);
    fclose(fp);
    return NULL;
  }
  fclose(fp);
  *size_out = (uint32_t)size;
  return buf;
}

static void apply_mix_mode(KSSPLAY *player, const char *mode) {
  if (mode && strcmp(mode, "psg") == 0) {
    KSSPLAY_set_channel_mask(player, KSS_DEVICE_PSG, 0);
    KSSPLAY_set_channel_mask(player, KSS_DEVICE_SCC, MUTE_SCC);
    KSSPLAY_set_channel_mask(player, KSS_DEVICE_OPLL, MUTE_OPLL);
    KSSPLAY_set_channel_mask(player, KSS_DEVICE_OPL, MUTE_OPL);
    return;
  }
  if (mode && strcmp(mode, "scc") == 0) {
    KSSPLAY_set_channel_mask(player, KSS_DEVICE_PSG, MUTE_PSG);
    KSSPLAY_set_channel_mask(player, KSS_DEVICE_SCC, 0);
    KSSPLAY_set_channel_mask(player, KSS_DEVICE_OPLL, MUTE_OPLL);
    KSSPLAY_set_channel_mask(player, KSS_DEVICE_OPL, MUTE_OPL);
    return;
  }
  KSSPLAY_set_channel_mask(player, KSS_DEVICE_PSG, 0);
  KSSPLAY_set_channel_mask(player, KSS_DEVICE_SCC, 0);
  KSSPLAY_set_channel_mask(player, KSS_DEVICE_OPLL, 0);
  KSSPLAY_set_channel_mask(player, KSS_DEVICE_OPL, 0);
}

static int clamp_song(KSS *kss, int song) {
  int min_song = kss->trk_min;
  int max_song = kss->trk_max;
  if (max_song < min_song) {
    min_song = 0;
    max_song = 255;
  }
  if (song < min_song) return min_song;
  if (song > max_song) return max_song;
  return song;
}

static void close_locked(void) {
  if (g_player) {
    KSSPLAY_delete(g_player);
    g_player = NULL;
  }
  if (g_kss) {
    KSS_delete(g_kss);
    g_kss = NULL;
  }
  g_played = 0;
  g_max_samples = 0;
  g_duration_ms = 0;
  g_loop = 0;
  g_song = 0;
  memcpy(g_mode, "all", 4);
  g_open = 0;
}

static uint32_t max_samples_for_ms(int max_ms) {
  uint32_t samples = (uint32_t)(((uint64_t)KSS_PLAY_SAMPLE_RATE * (uint32_t)max_ms) / 1000);
  return samples == 0 ? 1 : samples;
}

static void apply_stop_limits_locked(void) {
  int max_ms;

  if (!g_player) return;
  if (g_loop) {
    /* Looping keeps going through playlist times and detected loops.
     * Silence still ends jingles that never raise a driver stop. */
    KSSPLAY_set_silent_limit(g_player, SILENT_LIMIT_MS);
    g_max_samples = UINT32_MAX;
    return;
  }
  /* Timed playlist tracks keep playing through rests. Untimed tracks still
   * use silence as a song-end signal. */
  KSSPLAY_set_silent_limit(g_player, g_duration_ms > 0 ? 0 : SILENT_LIMIT_MS);
  max_ms = g_duration_ms > 0 ? g_duration_ms : KSS_PLAY_DEFAULT_MAX_MS;
  g_max_samples = max_samples_for_ms(max_ms);
}

static int song_should_stop_locked(void) {
  if (!g_player) return 1;
  if (g_loop) return 0;
  if (KSSPLAY_get_stop_flag(g_player)) return 1;
  if (g_played >= g_max_samples) return 1;
  if (g_duration_ms <= 0 && KSSPLAY_get_loop_count(g_player) >= 1) return 1;
  return 0;
}

static int loop_pass_done_locked(void) {
  if (!g_loop || !g_player) return 0;
  if (g_duration_ms > 0) {
    return g_played >= max_samples_for_ms(g_duration_ms);
  }
  if (KSSPLAY_get_loop_count(g_player) >= 1) return 1;
  if (KSSPLAY_get_stop_flag(g_player)) return 1;
  return g_played >= max_samples_for_ms(KSS_PLAY_DEFAULT_MAX_MS);
}

static void restart_song_locked(void) {
  if (!g_player) return;
  KSSPLAY_reset(g_player, (uint32_t)g_song, 0);
  apply_mix_mode(g_player, g_mode);
  KSSPLAY_set_device_quality(g_player, KSS_DEVICE_PSG, 1);
  KSSPLAY_set_device_quality(g_player, KSS_DEVICE_SCC, 1);
  KSSPLAY_set_device_quality(g_player, KSS_DEVICE_OPLL, 1);
  apply_stop_limits_locked();
  g_played = 0;
}

static void apply_volume(int16_t *out, int samples) {
  int i;
  if (g_volume >= 0.999f) return;
  if (g_volume <= 0.0f) {
    memset(out, 0, (size_t)samples * sizeof(int16_t));
    return;
  }
  for (i = 0; i < samples; i++) {
    out[i] = (int16_t)(out[i] * g_volume);
  }
}

int kss_play_open(const char *kss_path, const char *mode, int song, int duration_ms, int loop) {
  const char *in_path = strip_file_uri(kss_path);
  uint32_t size = 0;
  uint8_t *bytes;
  KSS *kss = NULL;
  KSSPLAY *player = NULL;
  int result = KSS_RENDER_FAILED;

  if (!in_path) return KSS_RENDER_IO;

  bytes = read_file(in_path, &size);
  if (!bytes) return KSS_RENDER_IO;
  if (!has_kss_magic(bytes, size)) {
    free(bytes);
    return KSS_RENDER_INVALID;
  }

  kss = KSS_bin2kss(bytes, size, in_path);
  free(bytes);
  if (!kss) return KSS_RENDER_INVALID;

  player = KSSPLAY_new(KSS_PLAY_SAMPLE_RATE, 1, 16);
  if (!player) {
    KSS_delete(kss);
    return KSS_RENDER_FAILED;
  }
  if (KSSPLAY_set_data(player, kss) != 0) {
    KSSPLAY_delete(player);
    KSS_delete(kss);
    return KSS_RENDER_FAILED;
  }

  song = clamp_song(kss, song);
  KSSPLAY_reset(player, (uint32_t)song, 0);
  apply_mix_mode(player, mode);
  KSSPLAY_set_device_quality(player, KSS_DEVICE_PSG, 1);
  KSSPLAY_set_device_quality(player, KSS_DEVICE_SCC, 1);
  KSSPLAY_set_device_quality(player, KSS_DEVICE_OPLL, 1);

  pthread_mutex_lock(&g_lock);
  close_locked();
  g_kss = kss;
  g_player = player;
  g_played = 0;
  g_duration_ms = duration_ms > 0 ? duration_ms : 0;
  g_loop = loop ? 1 : 0;
  g_song = song;
  if (mode && strcmp(mode, "psg") == 0) {
    memcpy(g_mode, "psg", 4);
  } else if (mode && strcmp(mode, "scc") == 0) {
    memcpy(g_mode, "scc", 4);
  } else {
    memcpy(g_mode, "all", 4);
  }
  apply_stop_limits_locked();
  g_open = 1;
  result = KSS_RENDER_OK;
  pthread_mutex_unlock(&g_lock);
  return result;
}

int kss_play_fill(int16_t *out, int samples) {
  int written = 0;

  if (!out || samples <= 0) return 0;

  pthread_mutex_lock(&g_lock);
  if (!g_open || !g_player) {
    pthread_mutex_unlock(&g_lock);
    return 0;
  }

  while (written < samples) {
    int count = samples - written;
    uint32_t remain;
    if (count > FILL_CHUNK) count = FILL_CHUNK;
    if (g_loop && loop_pass_done_locked()) restart_song_locked();
    if (song_should_stop_locked()) break;
    if (!g_loop) {
      remain = g_max_samples - g_played;
      if ((uint32_t)count > remain) count = (int)remain;
      if (count <= 0) break;
    } else if (g_duration_ms > 0) {
      remain = max_samples_for_ms(g_duration_ms) - g_played;
      if ((uint32_t)count > remain) count = (int)remain;
      if (count <= 0) {
        restart_song_locked();
        continue;
      }
    }
    KSSPLAY_calc(g_player, out + written, (uint32_t)count);
    apply_volume(out + written, count);
    g_played += (uint32_t)count;
    written += count;
  }

  if (written < samples) {
    memset(out + written, 0, (size_t)(samples - written) * sizeof(int16_t));
  }
  if (song_should_stop_locked()) {
    g_open = 0;
  }
  pthread_mutex_unlock(&g_lock);
  return written;
}

void kss_play_close(void) {
  pthread_mutex_lock(&g_lock);
  close_locked();
  pthread_mutex_unlock(&g_lock);
}

void kss_play_set_volume(float volume) {
  if (volume < 0.0f) volume = 0.0f;
  if (volume > 1.0f) volume = 1.0f;
  pthread_mutex_lock(&g_lock);
  g_volume = volume;
  pthread_mutex_unlock(&g_lock);
}

void kss_play_set_loop(int loop) {
  pthread_mutex_lock(&g_lock);
  g_loop = loop ? 1 : 0;
  apply_stop_limits_locked();
  if (g_open && song_should_stop_locked()) {
    g_open = 0;
  }
  pthread_mutex_unlock(&g_lock);
}

int kss_play_is_open(void) {
  int open;
  pthread_mutex_lock(&g_lock);
  open = g_open;
  pthread_mutex_unlock(&g_lock);
  return open;
}
