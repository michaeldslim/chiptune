#include "kss_render.h"

#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "kssplay.h"

#define SAMPLE_RATE 44100
#define MAX_DURATION_SEC 45
#define STOP_AFTER_LOOPS 1
#define SILENCE_PEAK 32
#define SCAN_SEC 2
#define LONG_PROBE_SEC 8
#define LONG_AUDIBLE_SEC 6
#define FINGERPRINT_SEC 4

#define MUTE_PSG 0x3f
#define MUTE_SCC 0x1f
#define MUTE_OPLL 0x3fff
#define MUTE_OPL 0x7fff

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

static void write_u16le(FILE *fp, uint16_t value) {
  uint8_t bytes[2] = {(uint8_t)(value & 0xff), (uint8_t)((value >> 8) & 0xff)};
  fwrite(bytes, 1, 2, fp);
}

static void write_u32le(FILE *fp, uint32_t value) {
  uint8_t bytes[4] = {
      (uint8_t)(value & 0xff),
      (uint8_t)((value >> 8) & 0xff),
      (uint8_t)((value >> 16) & 0xff),
      (uint8_t)((value >> 24) & 0xff),
  };
  fwrite(bytes, 1, 4, fp);
}

static int write_wav(const char *path, const int16_t *pcm, uint32_t samples) {
  FILE *fp = fopen(path, "wb");
  uint32_t data_size = samples * 2;

  if (!fp) return KSS_RENDER_IO;

  fwrite("RIFF", 1, 4, fp);
  write_u32le(fp, 36 + data_size);
  fwrite("WAVE", 1, 4, fp);
  fwrite("fmt ", 1, 4, fp);
  write_u32le(fp, 16);
  write_u16le(fp, 1);
  write_u16le(fp, 1);
  write_u32le(fp, SAMPLE_RATE);
  write_u32le(fp, SAMPLE_RATE * 2);
  write_u16le(fp, 2);
  write_u16le(fp, 16);
  fwrite("data", 1, 4, fp);
  write_u32le(fp, data_size);
  fwrite(pcm, sizeof(int16_t), samples, fp);

  fclose(fp);
  return KSS_RENDER_OK;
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

static int peak_abs(const int16_t *pcm, uint32_t samples) {
  int peak = 0;
  uint32_t i;
  for (i = 0; i < samples; i++) {
    int amp = pcm[i] < 0 ? -pcm[i] : pcm[i];
    if (amp > peak) peak = amp;
  }
  return peak;
}

static void prepare_player(KSSPLAY *player, const char *mode, int song, int quality) {
  KSSPLAY_reset(player, (uint32_t)song, 0);
  apply_mix_mode(player, mode);
  KSSPLAY_set_device_quality(player, KSS_DEVICE_PSG, quality);
  KSSPLAY_set_device_quality(player, KSS_DEVICE_SCC, quality);
  KSSPLAY_set_device_quality(player, KSS_DEVICE_OPLL, quality);
  KSSPLAY_set_silent_limit(player, 0);
}

static void song_range(KSS *kss, int *min_song, int *max_song) {
  *min_song = kss->trk_min;
  *max_song = kss->trk_max;
  if (*max_song < *min_song) {
    *min_song = 0;
    *max_song = 255;
  }
}

static int clamp_song(KSS *kss, int song) {
  int min_song;
  int max_song;
  song_range(kss, &min_song, &max_song);
  if (song < min_song) return min_song;
  if (song > max_song) return max_song;
  return song;
}

static uint32_t hash_pcm(const int16_t *pcm, int samples) {
  uint32_t hash = 2166136261u;
  int i;
  for (i = 0; i < samples; i += 16) {
    int quantized = pcm[i] / 128;
    hash ^= (uint32_t)(quantized + 32768);
    hash *= 16777619u;
  }
  return hash;
}

static int seen_hash(const uint32_t *hashes, int count, uint32_t hash) {
  int i;
  for (i = 0; i < count; i++) {
    if (hashes[i] == hash) return 1;
  }
  return 0;
}

/* Probe one song: skip quickly when silent, otherwise listen long enough to
 * tell a short effect from a song that keeps playing. */
static int classify_song(
    KSSPLAY *player,
    int16_t *chunk,
    int16_t *fingerprint_pcm,
    int song,
    int *long_out,
    uint32_t *hash_out) {
  int peak = 0;
  int audible_secs = 0;
  int last_audible = 0;
  int second;
  int captured = 0;

  prepare_player(player, "all", song, 0);
  memset(fingerprint_pcm, 0, SAMPLE_RATE * FINGERPRINT_SEC * sizeof(int16_t));

  for (second = 0; second < LONG_PROBE_SEC; second++) {
    int chunk_peak;
    KSSPLAY_calc(player, chunk, SAMPLE_RATE);
    chunk_peak = peak_abs(chunk, SAMPLE_RATE);
    if (chunk_peak > peak) peak = chunk_peak;
    if (chunk_peak >= SILENCE_PEAK) {
      audible_secs++;
      last_audible = 1;
    } else {
      last_audible = 0;
    }
    if (second < FINGERPRINT_SEC) {
      memcpy(
          fingerprint_pcm + second * SAMPLE_RATE,
          chunk,
          SAMPLE_RATE * sizeof(int16_t));
      captured = (second + 1) * SAMPLE_RATE;
    }
    if (peak < SILENCE_PEAK && (second + 1) >= SCAN_SEC) break;
  }

  if (peak < SILENCE_PEAK) return 0;
  if (long_out) {
    *long_out = (audible_secs >= LONG_AUDIBLE_SEC) && last_audible;
  }
  if (hash_out) *hash_out = hash_pcm(fingerprint_pcm, captured);
  return peak;
}

int kss_render_wav(const char *kss_path, const char *wav_path, const char *mode, int song) {
  const char *in_path = strip_file_uri(kss_path);
  const char *out_path = strip_file_uri(wav_path);
  uint32_t size = 0;
  uint8_t *bytes;
  KSS *kss = NULL;
  KSSPLAY *player = NULL;
  int16_t *chunk = NULL;
  int16_t *pcm = NULL;
  uint32_t rendered = 0;
  uint32_t max_samples = SAMPLE_RATE * MAX_DURATION_SEC;
  int peak = 0;
  int result = KSS_RENDER_FAILED;

  if (!in_path || !out_path) return KSS_RENDER_IO;

  bytes = read_file(in_path, &size);
  if (!bytes) return KSS_RENDER_IO;
  if (!has_kss_magic(bytes, size)) {
    free(bytes);
    return KSS_RENDER_INVALID;
  }

  kss = KSS_bin2kss(bytes, size, in_path);
  free(bytes);
  if (!kss) return KSS_RENDER_INVALID;

  player = KSSPLAY_new(SAMPLE_RATE, 1, 16);
  chunk = (int16_t *)malloc(SAMPLE_RATE * sizeof(int16_t));
  pcm = (int16_t *)malloc(max_samples * sizeof(int16_t));
  if (!player || !chunk || !pcm) goto cleanup;

  if (KSSPLAY_set_data(player, kss) != 0) goto cleanup;

  song = clamp_song(kss, song);
  prepare_player(player, mode, song, 1);
  KSSPLAY_set_silent_limit(player, 5000);

  while (rendered < max_samples) {
    uint32_t count = SAMPLE_RATE;
    if (count > max_samples - rendered) count = max_samples - rendered;
    KSSPLAY_calc(player, chunk, count);
    memcpy(pcm + rendered, chunk, count * sizeof(int16_t));
    peak = peak_abs(chunk, count) > peak ? peak_abs(chunk, count) : peak;
    rendered += count;
    if (KSSPLAY_get_loop_count(player) >= STOP_AFTER_LOOPS) break;
    if (KSSPLAY_get_stop_flag(player)) break;
  }

  if (peak < SILENCE_PEAK) {
    result = KSS_RENDER_SILENT;
    goto cleanup;
  }

  result = write_wav(out_path, pcm, rendered);

cleanup:
  free(chunk);
  free(pcm);
  if (player) KSSPLAY_delete(player);
  if (kss) KSS_delete(kss);
  return result;
}

int kss_scan_songs(
    const char *kss_path,
    int *songs_out,
    int *flags_out,
    int max_songs) {
  const char *in_path = strip_file_uri(kss_path);
  uint32_t size = 0;
  uint8_t *bytes;
  KSS *kss = NULL;
  KSSPLAY *player = NULL;
  int16_t *chunk = NULL;
  int16_t *fingerprint_pcm = NULL;
  uint32_t hashes[256];
  int min_song;
  int max_song;
  int song;
  int count = 0;
  int result = KSS_RENDER_FAILED;

  if (!in_path || !songs_out || !flags_out || max_songs <= 0) return -KSS_RENDER_IO;

  bytes = read_file(in_path, &size);
  if (!bytes) return -KSS_RENDER_IO;
  if (!has_kss_magic(bytes, size)) {
    free(bytes);
    return -KSS_RENDER_INVALID;
  }

  kss = KSS_bin2kss(bytes, size, in_path);
  free(bytes);
  if (!kss) return -KSS_RENDER_INVALID;

  player = KSSPLAY_new(SAMPLE_RATE, 1, 16);
  chunk = (int16_t *)malloc(SAMPLE_RATE * sizeof(int16_t));
  fingerprint_pcm = (int16_t *)malloc(SAMPLE_RATE * FINGERPRINT_SEC * sizeof(int16_t));
  if (!player || !chunk || !fingerprint_pcm) goto cleanup;
  if (KSSPLAY_set_data(player, kss) != 0) goto cleanup;

  song_range(kss, &min_song, &max_song);
  for (song = min_song; song <= max_song && count < max_songs; song++) {
    int is_long = 0;
    uint32_t hash = 0;
    if (classify_song(player, chunk, fingerprint_pcm, song, &is_long, &hash) < SILENCE_PEAK) {
      continue;
    }
    if (seen_hash(hashes, count, hash)) continue;
    hashes[count] = hash;
    songs_out[count] = song;
    flags_out[count] = is_long ? KSS_SONG_LONG : 0;
    count++;
  }
  result = count;

cleanup:
  free(chunk);
  free(fingerprint_pcm);
  if (player) KSSPLAY_delete(player);
  if (kss) KSS_delete(kss);
  return result == KSS_RENDER_FAILED ? -KSS_RENDER_FAILED : result;
}
