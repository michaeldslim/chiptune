# Chiptune Hum

흥얼거리거나 코드를 찍으면 **10초짜리 8비트 칩튠 루프**를 만들어 주는 Expo / React Native 앱입니다. 숏폼용 BGM을 빠르게 뽑는 용도로 만들었습니다.

- 앱 이름: Chiptune Hum
- Android 패키지: `com.mike008.chiptune`
- Expo SDK 58

앱이 만드는 루프는 사용자 오리지널 BGM입니다. 상용 게임 원곡이나 샘플은 들어 있지 않습니다.

## 기능

- **흥얼 입력**: 버튼을 누른 채 멜로디를 흥얼하면 음정을 추출해 칩튠으로 편곡합니다. 최대 약 12초입니다.
- **코드 입력**: 대중적으로 쓰는 코드 패드로 진행을 찍습니다. 코드 탭을 다시 누르면 패드를 숨기거나 다시 볼 수 있습니다.
- **인기 코드 진행**: 카드와 샘플이 모두 접힌 아코디언입니다. 펼친 뒤 `이 진행 넣기`로 8코드 샘플을 넣을 수 있습니다.
- **칩 프리셋**: 멜로디나 코드가 있으면 프리셋 버튼을 눌러 해당 칩 버전으로 바로 재생합니다. 기본값은 **Chip Piano**입니다.
- **BPM / 옥타브**: BPM은 80–180, 옥타브는 −2부터 +2까지 조절합니다.
- **편집**: 추출된 노트와 입력한 코드를 지우거나 비울 수 있습니다.
- **내보내기**: WAV로 공유하거나 기기 앨범에 저장합니다.
- **MSX KSS**: 폰에서 같은 이름의 `.kss` / `.kssx` 와 `.m3u` 를 함께 골라 목록에 넣고, 플레이리스트 곡과 전체 / PSG / SCC를 고른 뒤 들을 수 있습니다. M3U가 없으면 길게 이어지는 곡 번호를 보여 줍니다. 재생은 기기 안의 libkss로 바로 합니다. M3U에 시간이 있으면 그 시간만큼 틀고, 중간의 짧은 무음으로는 끊지 않습니다. 시간이 없으면 곡이 끝나거나 한 바퀴 돌 때 멈추며, 그것도 없으면 기본 상한을 씁니다.

## 칩 프리셋

칩 프리셋은 **가로 스크롤 한 줄**이며, 순서는 아래와 같습니다.

| 프리셋 | 사운드 |
| --- | --- |
| MSX SCC | 오리지널 웨이브테이블 보이스 |
| MSX PSG | AY-3-8910 3채널 PSG |
| Arcade | Dual square stack |
| Chip Piano | 배음 + 감쇠로 만든 칩 피아노 |

## 인기 코드 진행

- 캐논 in C: `C – G – Am – Em – F – C – F – G`
- 팝 진행: `C – G – Am – F – C – G – F – G`
- 50s 진행: `C – Am – F – G – C – Am – Dm – G`
- 감성 진행: `Am – F – C – G – Am – F – Dm – E`
- 왕도 진행: `F – G – Em – Am – Dm – G – C – C`
- 투 파이브 원: `Dm7 – G7 – Em7 – A7 – Dm7 – G7 – Cmaj7 – Cmaj7`

## 사용 방법

1. **흥얼** 탭에서 버튼을 누른 채 단음으로 흥얼합니다. 손을 떼면 루프가 재생됩니다.
2. 또는 **코드** 탭에서 코드를 찍거나 인기 진행을 넣습니다.
3. 칩 프리셋, BPM, 옥타브를 바꿉니다.
4. `▶ 프리뷰`로 듣고, `■ 정지`로 멈춥니다.
5. `공유 (WAV)` 또는 `앨범 저장`으로 10초 루프를 내보냅니다.

마이크 권한이 필요합니다. 앨범 저장에는 미디어 라이브러리 권한이 필요합니다.

## 개발

이 프로젝트는 Expo Go와 호환되지 않습니다. Android 네이티브 프로젝트가 포함되어 있습니다.

```sh
npm install
npx expo run:android
```

연결된 Android 기기에 설치하려면:

```sh
npm run android:device
```

타입 검사와 린트:

```sh
npx tsc --noEmit
npm run lint
```

## EAS 테스트 배포

Android 테스트 APK는 `preview` 프로필로 만듭니다.

```sh
npx eas-cli@latest build --platform android --profile preview
```

`preview`는 내부 배포용 APK입니다. `production`도 내부 배포 채널을 사용합니다.

## 프로젝트 구조

```text
src/audio/          음정 추출, 편곡, 칩 렌더링, KSS 재생, WAV
src/kss/            폰에서 고른 KSS 목록 저장
src/presets/        칩 프리셋
src/export/         루프 렌더 및 공유/저장
src/screens/        메인 화면
src/components/     흥얼, 코드 패드, 프리셋 등 UI
modules/kss-player/ 네이티브 libkss 렌더러
android/            Android 네이티브 프로젝트
app.json            Expo 앱 설정
eas.json            EAS Build 프로필
```

화면 진입점은 `index.ts` → `src/App.tsx` → `src/screens/CreateScreen.tsx`입니다.

### First-time Android setup

If the `android/` folder is missing or you changed icons/splash assets:

```bash
npx expo prebuild --platform android --clean
npx expo run:android
```

## EAS Build

```bash
eas build --platform android --profile production
eas build --platform ios --profile production
eas build --platform all --profile production
```

### OTA Update (JS-only changes)

```bash
eas update --channel production --message "Fix bug / update description"
```

`runtimeVersion` in `app.json` and EAS Update channels are used for JS-only updates. A new native build is required after native changes (icons, permissions, new native modules).
