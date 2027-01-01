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
