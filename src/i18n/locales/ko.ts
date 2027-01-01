export const ko = {
  common: {
    stop: '■ 정지',
    preview: '▶ 프리뷰',
    listen: '▶ 듣기',
    pause: '❚❚ 일시정지',
    resume: '▶ 이어듣기',
    shareWav: '공유 (WAV)',
    saveAlbum: '앨범 저장',
    bpm: 'BPM',
    octave: '옥타브',
    count: '{{count}}개',
    noteCount: '{{count}}개',
    notesUnit: '{{count}}음',
    noneYet: '아직 없음',
    close: '닫기',
  },
  create: {
    tagline: '흥얼 또는 코드 → 8비트 10초 BGM (숏폼용)',
    tabHum: '흥얼 ★',
    tabChords: '코드',
    octaveHint: '리드 음역을 옥타브 단위로 올리고 내립니다',
    chordPadHidden: '코드 패드가 숨겨져 있습니다 · 탭해서 다시 보기',
    legal:
      '앱에서 생성한 루프는 사용자 오리지널 BGM으로 편집 앱·숏폼에 사용할 수 있습니다.',
    settingsA11y: '설정',
  },
  hum: {
    title: '흥얼거리기',
    hint: '버튼을 누른 채 멜로디를 흥얼거려 주세요 (최대 ~12초)',
    hold: '홀드해서 흥얼',
    listening: '듣는 중…',
    livePitch: '실시간 음정',
    extracted: '추출된 노트',
  },
  chords: {
    title: '코드',
    reset: '초기화',
    hint: '코드를 순서대로 누르면 진행이 만들어집니다',
    entered: '{{count}}개 입력됨',
    progressionTitle: '코드 진행 ({{count}})',
    undoLast: '마지막 취소',
    clearAll: '전부 지우기',
    chipHint: '칩을 누르면 해당 코드만 삭제됩니다',
  },
  melody: {
    title: '멜로디 ({{count}}음)',
    chipHint: '칩을 누르면 해당 음만 삭제됩니다',
  },
  preset: {
    hint: '멜로디가 있으면 버튼을 눌러 해당 칩 버전으로 바로 재생합니다',
  },
  progression: {
    cardTitle: '인기 코드 진행',
    cardOpenHint: '다시 누르면 숨깁니다',
    cardClosedHint: '누르면 코드 진행이 보입니다',
    apply: '이 진행 넣기',
    canon: '캐논 in C',
    axis: '팝 진행',
    fifties: '50s 진행',
    sensitive: '감성 진행',
    royal: '왕도 진행',
    twoFive: '투 파이브 원',
  },
  chordGroups: {
    basic: '기본',
    common: '자주 쓰는 메이저·마이너',
    sevenths: '세븐스',
    soft7: '부드러운 7화음',
  },
  msxDemo: {
    title: 'MSX 오리지널 데모',
    cardOpenHint: '다시 누르면 숨깁니다',
    cardClosedHint: '누르면 데모 목록이 보입니다',
    hint: '게임 원곡이 아닌, 이 앱에서 만든 루프입니다',
    playing: '{{engine}} · 오리지널 데모 재생 중',
  },
  kss: {
    title: 'MSX KSS',
    cardOpenHint: '다시 누르면 숨깁니다',
    cardClosedHint: '누르면 폰에서 고른 KSS 목록이 보입니다',
    add: 'KSS 파일 추가',
    empty: '아직 추가한 KSS가 없습니다',
    mixHint: '전체, PSG, SCC 중에서 들을 칩을 고르세요',
    remove: '목록에서 삭제',
    rendering: 'KSS를 렌더하는 중…',
    playing: '{{name}} · {{mode}} 재생 중',
    paused: '{{name}} · {{mode}} 일시정지',
    added: 'KSS {{count}}개를 목록에 넣었습니다',
    volume: 'KSS 볼륨',
    mix: {
      all: '전체',
      psg: 'PSG',
      scc: 'SCC',
    },
  },
  volume: {
    label: '프리뷰 볼륨',
  },
  export: {
    dialogTitle: '10초 칩튠 루프 내보내기',
  },
  settings: {
    title: '설정',
    language: '언어',
    languageSystem: '시스템',
    languageKo: '한국어',
    languageEn: 'English',
    theme: '테마',
    themeMidnight: 'Midnight',
    themeDarkGreen: 'Dark\ngreen',
    themeLight: 'Light',
    about: '앱 정보',
    appName: 'Chiptune Hum',
    aboutLine: '흥얼 또는 코드로 8비트 10초 루프를 만듭니다.',
    version: '버전 {{version}}',
    privacy: '개인정보 · 권한',
    privacyBody:
      '흥얼 녹음은 기기 안에서만 음정을 분석합니다. 외부 서버로 보내지 않습니다. 마이크는 흥얼 입력에, 저장 권한은 WAV 내보내기에만 사용합니다.',
    openSettings: '앱 설정 열기',
    openSettingsHint: '마이크·저장 권한을 바꿀 때',
  },
  status: {
    previewStopped: '프리뷰 정지',
    needInput: '먼저 흥얼거리거나 코드를 입력해 주세요',
    playingLoop: '{{preset}} 버전 · {{sec}}초 루프 재생 중',
    playingChords: '{{preset}} · 코드 진행 · {{sec}}초 루프 재생 중',
    needChord: '코드를 하나 이상 눌러 주세요',
    presetNeedChord: '{{preset}} 선택됨 — 먼저 코드를 눌러 주세요',
    presetNeedMelody: '{{preset}} 선택됨 — 먼저 멜로디를 만들어 주세요',
    analyzingHum: '흥얼을 분석하는 중…',
    pitchFailed: '음정을 잡지 못했어요. 조금 더 크게 단음으로 흥얼해 보세요.',
    nothingToExportChords: '내보낼 코드가 없습니다',
    nothingToExportMelody: '내보낼 멜로디가 없습니다',
    shared: '공유 시트를 열었습니다',
    saved: '앨범에 저장했습니다',
    melodyCleared: '멜로디를 지웠습니다',
    chordsPreview: '코드 {{count}}개 — ▶ 프리뷰로 칩튠 확인',
  },
  errors: {
    generic: '문제가 발생했습니다',
    audio_load_failed: '오디오를 불러오지 못했습니다',
    media_permission: '미디어 라이브러리 권한이 필요합니다',
    sharing_unavailable: '이 기기에서는 공유를 사용할 수 없습니다',
    unknown_chord: '알 수 없는 코드입니다',
    no_melody_notes: '유효한 멜로디 노트가 없습니다. 조금 더 길게 흥얼해 보세요.',
    no_chords: '코드를 하나 이상 눌러 주세요.',
    mic_stream_failed: '마이크 스트림을 시작하지 못했습니다',
    mic_permission: '마이크 권한이 필요합니다',
    recording_start_failed: '녹음을 시작할 수 없습니다',
    analysis_failed: '분석에 실패했습니다',
    render_failed: '렌더 실패',
    demo_render_failed: '데모 렌더 실패',
    export_failed: '내보내기 실패',
    kss_invalid: 'KSS 파일이 아닙니다',
    kss_unsupported: 'KSS 또는 KSSX 파일만 추가할 수 있습니다',
    kss_missing: 'KSS 파일을 찾을 수 없습니다',
    kss_engine_failed: 'KSS 재생 엔진을 시작하지 못했습니다',
    kss_render_failed: 'KSS 렌더에 실패했습니다',
    kss_silent: '선택한 칩에서 나는 소리가 없습니다',
    kss_pick_failed: '파일을 불러오지 못했습니다',
  },
} as const;

type DeepString<T> = T extends string ? string : { [K in keyof T]: DeepString<T[K]> };

export type Translations = DeepString<typeof ko>;

type NestedKeyOf<T, Prefix extends string = ''> = T extends string
  ? Prefix extends ''
    ? never
    : Prefix
  : {
      [K in keyof T & string]: NestedKeyOf<
        T[K],
        Prefix extends '' ? K : `${Prefix}.${K}`
      >;
    }[keyof T & string];

export type TranslationKey = NestedKeyOf<typeof ko>;