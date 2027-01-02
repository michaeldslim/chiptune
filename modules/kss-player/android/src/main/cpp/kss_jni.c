#include <jni.h>
#include <stdlib.h>

#include "kss_play.h"
#include "kss_render.h"

JNIEXPORT jint JNICALL
Java_expo_modules_kssplayer_KssPlayerModule_nativeRenderWav(
    JNIEnv *env,
    jobject thiz,
    jstring kss_path,
    jstring wav_path,
    jstring mode,
    jint song) {
  const char *kss = (*env)->GetStringUTFChars(env, kss_path, NULL);
  const char *wav = (*env)->GetStringUTFChars(env, wav_path, NULL);
  const char *mix = (*env)->GetStringUTFChars(env, mode, NULL);
  int result;

  (void)thiz;
  if (!kss || !wav || !mix) {
    if (kss) (*env)->ReleaseStringUTFChars(env, kss_path, kss);
    if (wav) (*env)->ReleaseStringUTFChars(env, wav_path, wav);
    if (mix) (*env)->ReleaseStringUTFChars(env, mode, mix);
    return KSS_RENDER_IO;
  }

  result = kss_render_wav(kss, wav, mix, song);

  (*env)->ReleaseStringUTFChars(env, kss_path, kss);
  (*env)->ReleaseStringUTFChars(env, wav_path, wav);
  (*env)->ReleaseStringUTFChars(env, mode, mix);
  return result;
}

JNIEXPORT jintArray JNICALL
Java_expo_modules_kssplayer_KssPlayerModule_nativeScanSongs(
    JNIEnv *env,
    jobject thiz,
    jstring kss_path) {
  const char *kss;
  int songs[256];
  int flags[256];
  int count;
  jintArray out;
  jint *values;
  int i;

  (void)thiz;
  if (!kss_path) return NULL;
  kss = (*env)->GetStringUTFChars(env, kss_path, NULL);
  if (!kss) return NULL;

  count = kss_scan_songs(kss, songs, flags, 256);
  (*env)->ReleaseStringUTFChars(env, kss_path, kss);
  if (count < 0) return NULL;

  out = (*env)->NewIntArray(env, count * 2);
  if (!out) return NULL;
  if (count == 0) return out;

  values = (*env)->GetIntArrayElements(env, out, NULL);
  if (!values) return NULL;
  for (i = 0; i < count; i++) {
    values[i * 2] = songs[i];
    values[i * 2 + 1] = flags[i];
  }
  (*env)->ReleaseIntArrayElements(env, out, values, 0);
  return out;
}

JNIEXPORT jint JNICALL
Java_expo_modules_kssplayer_KssPlayerModule_nativePlayOpen(
    JNIEnv *env,
    jobject thiz,
    jstring kss_path,
    jstring mode,
    jint song,
    jint duration_ms,
    jint loop) {
  const char *kss;
  const char *mix;
  int result;

  (void)thiz;
  if (!kss_path || !mode) return KSS_RENDER_IO;
  kss = (*env)->GetStringUTFChars(env, kss_path, NULL);
  mix = (*env)->GetStringUTFChars(env, mode, NULL);
  if (!kss || !mix) {
    if (kss) (*env)->ReleaseStringUTFChars(env, kss_path, kss);
    if (mix) (*env)->ReleaseStringUTFChars(env, mode, mix);
    return KSS_RENDER_IO;
  }
  result = kss_play_open(kss, mix, song, duration_ms, loop);
  (*env)->ReleaseStringUTFChars(env, kss_path, kss);
  (*env)->ReleaseStringUTFChars(env, mode, mix);
  return result;
}

JNIEXPORT jint JNICALL
Java_expo_modules_kssplayer_KssPlayerModule_nativePlayFill(
    JNIEnv *env,
    jobject thiz,
    jshortArray buffer) {
  jshort *samples;
  jsize count;
  int written;

  (void)thiz;
  if (!buffer) return 0;
  count = (*env)->GetArrayLength(env, buffer);
  samples = (*env)->GetShortArrayElements(env, buffer, NULL);
  if (!samples) return 0;
  written = kss_play_fill((int16_t *)samples, count);
  (*env)->ReleaseShortArrayElements(env, buffer, samples, 0);
  return written;
}

JNIEXPORT void JNICALL
Java_expo_modules_kssplayer_KssPlayerModule_nativePlayClose(JNIEnv *env, jobject thiz) {
  (void)env;
  (void)thiz;
  kss_play_close();
}

JNIEXPORT void JNICALL
Java_expo_modules_kssplayer_KssPlayerModule_nativePlaySetVolume(
    JNIEnv *env,
    jobject thiz,
    jfloat volume) {
  (void)env;
  (void)thiz;
  kss_play_set_volume(volume);
}

JNIEXPORT void JNICALL
Java_expo_modules_kssplayer_KssPlayerModule_nativePlaySetLoop(
    JNIEnv *env,
    jobject thiz,
    jint loop) {
  (void)env;
  (void)thiz;
  kss_play_set_loop(loop);
}
