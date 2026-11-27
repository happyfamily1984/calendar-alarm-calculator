# 척척일상 (calendar-alarm-calculator)

달력(공휴일·국경일·음력) · 알람 · 계산기 · 원/달러 환율을 묶은 안드로이드 앱.
패키지명 `com.happyfamily.chukchuk`

## 구조
- `app/src/main/assets/www/` — 화면(UI) 전체: `index.html`, `style.css`, `app.js`, `holidays.js`(자동 생성), `img/`(일러스트), `fonts/`(Pretendard)
- `app/src/main/java/com/happyfamily/chukchuk/` — 네이티브
  - `MainActivity` 웹뷰 셸, 뒤로가기 → JS `window.onBack()`, `WebBridge`(알람 저장, Yahoo 시세 요청, 종료)
  - `AlarmStore`/`AlarmScheduler` 알람 저장·`setAlarmClock` 예약, `AlarmReceiver`/`BootReceiver`
  - `AlarmService` 알람음·진동·전체화면 알림, `AlarmActivity` 잠금화면 알람 화면
- `design/` — 확정 디자인 시안(`mockups/`), 앱 아이콘 원본(`app-icon-original.png`, 1254px), 참고 스크린샷
- `tools/gen_holidays.py` — 공휴일 데이터 재생성, `tools/screenshot.js` — Playwright로 화면 캡쳐

## 빌드 (새 클라우드 세션)
1. Android SDK 설치
   ```
   mkdir -p /opt/android-sdk/cmdline-tools && cd /tmp
   curl -sO https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
   unzip -q commandlinetools-linux-11076708_latest.zip -d /opt/android-sdk/cmdline-tools
   mv /opt/android-sdk/cmdline-tools/cmdline-tools /opt/android-sdk/cmdline-tools/latest
   yes | /opt/android-sdk/cmdline-tools/latest/bin/sdkmanager --sdk_root=/opt/android-sdk "platforms;android-36" "build-tools;36.0.0" "platform-tools"
   echo "sdk.dir=/opt/android-sdk" > local.properties
   ```
2. 서명 키: 사용자가 보관 중인 `upload.jks`와 비밀번호를 받아 저장소 루트에 두고 `keystore.properties` 작성
   (git 제외 대상 — 절대 커밋 금지)
   ```
   storeFile=upload.jks
   storePassword=...
   keyAlias=upload
   keyPassword=...
   ```
3. `./gradlew assembleRelease` → `app/build/outputs/apk/release/app-release.apk`
   (Maven Central이 429를 주면 잠시 후 재시도)

업데이트마다 `app/build.gradle.kts`의 `versionCode` +1.
