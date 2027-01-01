export type ErrorCode =
  | 'generic'
  | 'audio_load_failed'
  | 'media_permission'
  | 'sharing_unavailable'
  | 'unknown_chord'
  | 'no_melody_notes'
  | 'no_chords'
  | 'mic_stream_failed'
  | 'mic_permission'
  | 'recording_start_failed'
  | 'analysis_failed'
  | 'render_failed'
  | 'demo_render_failed'
  | 'export_failed'
  | 'kss_invalid'
  | 'kss_unsupported'
  | 'kss_missing'
  | 'kss_engine_failed'
  | 'kss_render_failed'
  | 'kss_silent'
  | 'kss_pick_failed'
  | 'kss_playlist_unmatched';

export class AppError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode) {
    super(code);
    this.name = 'AppError';
    this.code = code;
  }
}