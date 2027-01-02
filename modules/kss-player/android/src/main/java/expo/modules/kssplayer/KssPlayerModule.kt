package expo.modules.kssplayer

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.net.Uri
import android.provider.OpenableColumns
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class KssRenderException(code: String) : CodedException(code, code, null)

class KssPlayerModule : Module() {
  companion object {
    init {
      System.loadLibrary("kssplayer")
    }

    private const val SAMPLE_RATE = 44100
    private const val PLAYBACK_FINISHED_EVENT = "onPlaybackFinished"
  }

  private external fun nativeRenderWav(
    kssPath: String,
    wavPath: String,
    mode: String,
    song: Int,
  ): Int

  private external fun nativeScanSongs(kssPath: String): IntArray?

  private external fun nativePlayOpen(
    kssPath: String,
    mode: String,
    song: Int,
    durationMs: Int,
    loop: Int,
  ): Int

  private external fun nativePlayFill(buffer: ShortArray): Int

  private external fun nativePlayClose()

  private external fun nativePlaySetVolume(volume: Float)

  private external fun nativePlaySetLoop(loop: Int)

  @Volatile private var liveRunning = false
  @Volatile private var livePaused = false
  @Volatile private var liveGeneration = 0
  private var liveThread: Thread? = null
  private var liveTrack: AudioTrack? = null
  private val liveLock = Any()

  private fun queryDisplayName(uriString: String): String? {
    val uri = Uri.parse(uriString)
    if (uri.scheme == "file") {
      return uri.lastPathSegment
    }

    val resolver = appContext.reactContext?.contentResolver ?: return null
    resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
      if (cursor.moveToFirst()) {
        val index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
        if (index >= 0) {
          val name = cursor.getString(index)
          if (!name.isNullOrBlank()) return name
        }
      }
    }

    return uri.lastPathSegment
  }

  private fun throwPlayError(code: Int): Nothing {
    when (code) {
      1 -> throw KssRenderException("kss_invalid")
      3 -> throw KssRenderException("kss_silent")
      4 -> throw KssRenderException("kss_missing")
      else -> throw KssRenderException("kss_engine_failed")
    }
  }

  private fun stopLive(notifyFinished: Boolean) {
    val generation: Int
    synchronized(liveLock) {
      generation = liveGeneration
      liveRunning = false
      livePaused = false
      liveTrack?.pause()
      liveTrack?.flush()
      try {
        liveTrack?.stop()
      } catch (_: IllegalStateException) {
      }
    }
    liveThread?.join(800)
    synchronized(liveLock) {
      liveTrack?.release()
      liveTrack = null
      liveThread = null
      nativePlayClose()
    }
    if (notifyFinished && generation == liveGeneration) {
      sendEvent(PLAYBACK_FINISHED_EVENT, emptyMap<String, Any>())
    }
  }

  private fun startLive(
    kssPath: String,
    mode: String,
    song: Int,
    durationMs: Int,
    volume: Float,
    loop: Boolean,
  ) {
    stopLive(false)
    nativePlaySetVolume(volume)
    val opened = nativePlayOpen(kssPath, mode, song, durationMs, if (loop) 1 else 0)
    if (opened != 0) throwPlayError(opened)

    val minBuf = AudioTrack.getMinBufferSize(
      SAMPLE_RATE,
      AudioFormat.CHANNEL_OUT_MONO,
      AudioFormat.ENCODING_PCM_16BIT,
    )
    if (minBuf <= 0) {
      nativePlayClose()
      throw KssRenderException("kss_engine_failed")
    }

    val track = AudioTrack.Builder()
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_MEDIA)
          .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
          .build(),
      )
      .setAudioFormat(
        AudioFormat.Builder()
          .setSampleRate(SAMPLE_RATE)
          .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
          .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
          .build(),
      )
      .setBufferSizeInBytes(minBuf * 2)
      .setTransferMode(AudioTrack.MODE_STREAM)
      .build()

    val generation: Int
    synchronized(liveLock) {
      liveGeneration += 1
      generation = liveGeneration
      liveTrack = track
      liveRunning = true
      livePaused = false
    }

    val buffer = ShortArray((minBuf / 2).coerceAtLeast(1024))
    val thread = Thread({
      var naturalFinish = false
      try {
        track.play()
        while (liveRunning && generation == liveGeneration) {
          if (livePaused) {
            Thread.sleep(20)
            continue
          }
          val written = nativePlayFill(buffer)
          if (written <= 0) {
            naturalFinish = liveRunning && generation == liveGeneration
            break
          }
          var offset = 0
          while (offset < written && liveRunning && generation == liveGeneration && !livePaused) {
            val wrote = track.write(buffer, offset, written - offset)
            if (wrote < 0) break
            offset += wrote
          }
        }
      } catch (_: InterruptedException) {
      } finally {
        if (naturalFinish && generation == liveGeneration) {
          liveRunning = false
          try {
            track.stop()
          } catch (_: IllegalStateException) {
          }
          synchronized(liveLock) {
            if (liveTrack === track) {
              track.release()
              liveTrack = null
            }
          }
          nativePlayClose()
          sendEvent(PLAYBACK_FINISHED_EVENT, emptyMap<String, Any>())
        }
      }
    }, "kss-live")
    liveThread = thread
    thread.start()
  }

  override fun definition() = ModuleDefinition {
    Name("KssPlayer")

    Events(PLAYBACK_FINISHED_EVENT)

    OnDestroy {
      stopLive(false)
    }

    Function("displayName") { uri: String ->
      queryDisplayName(uri)
    }

    AsyncFunction("renderWav") { kssPath: String, wavPath: String, mode: String, song: Int ->
      when (nativeRenderWav(kssPath, wavPath, mode, song)) {
        0 -> true
        1 -> throw KssRenderException("kss_invalid")
        3 -> throw KssRenderException("kss_silent")
        4 -> throw KssRenderException("kss_missing")
        else -> throw KssRenderException("kss_render_failed")
      }
    }

    AsyncFunction("scanSongs") { kssPath: String ->
      val packed = nativeScanSongs(kssPath) ?: throw KssRenderException("kss_invalid")
      packed.toList().chunked(2).map { pair ->
        mapOf(
          "song" to pair[0],
          "long" to (pair.getOrElse(1) { 0 } != 0),
        )
      }
    }

    AsyncFunction("play") { kssPath: String, mode: String, song: Int, durationMs: Int, volume: Double, loop: Boolean ->
      startLive(kssPath, mode, song, durationMs, volume.toFloat(), loop)
      true
    }

    Function("pause") {
      synchronized(liveLock) {
        if (liveRunning) {
          livePaused = true
          liveTrack?.pause()
        }
      }
    }

    Function("resume") {
      synchronized(liveLock) {
        if (liveRunning) {
          livePaused = false
          liveTrack?.play()
        }
      }
    }

    Function("stop") {
      stopLive(false)
    }

    Function("setVolume") { volume: Double ->
      nativePlaySetVolume(volume.toFloat())
    }

    Function("setLoop") { loop: Boolean ->
      nativePlaySetLoop(if (loop) 1 else 0)
    }
  }
}
