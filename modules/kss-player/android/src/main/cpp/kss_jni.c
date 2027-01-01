#include <jni.h>
#include <stdlib.h>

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
