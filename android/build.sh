#!/bin/bash
# Gera o APK sem Gradle. Precisa de aapt, dalvik-exchange, zipalign, apksigner e da plataforma 23 do Android.
# A chave de assinatura fica fora do repositório: APK_KEY (arquivo) e APK_PASS (senha).
set -e; cd "$(dirname "$0")"; unset JAVA_TOOL_OPTIONS; J=/usr/lib/android-sdk/platforms/android-23/android.jar; rm -rf out gen; mkdir -p out/classes gen
aapt package -f -m -J gen -M AndroidManifest.xml -S res -I $J --min-sdk-version 23 --target-sdk-version 34
javac -nowarn -source 8 -target 8 -bootclasspath $J -d out/classes $(find src gen -name '*.java') 2>&1 | grep -v "^warning\|Picked\|^[0-9] warn" || true
dalvik-exchange --dex --min-sdk-version=23 --output=out/classes.dex out/classes
aapt package -f -M AndroidManifest.xml -S res -I $J --min-sdk-version 23 --target-sdk-version 34 -0 arsc -F out/raw.apk
(cd out && aapt add raw.apk classes.dex >/dev/null)
zipalign -f -p 4 out/raw.apk out/aligned.apk
apksigner sign --ks "$APK_KEY" --ks-pass env:APK_PASS --min-sdk-version 23 --out out/Platin.ai.apk out/aligned.apk
apksigner verify -v --min-sdk-version 23 out/Platin.ai.apk | head -5; zipalign -c -p 4 out/Platin.ai.apk && echo alinhado
aapt dump badging out/Platin.ai.apk | grep -E "^package|sdkVersion|targetSdk|launchable|permission|application:"; ls -la out/Platin.ai.apk
