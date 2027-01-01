package expo.modules.kssplayer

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
  }

  private external fun nativeRenderWav(
    kssPath: String,
    wavPath: String,
    mode: String,
    song: Int,
  ): Int

  private external fun nativeScanSongs(kssPath: String): IntArray?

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

  override fun definition() = ModuleDefinition {
    Name("KssPlayer")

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
  }
}
