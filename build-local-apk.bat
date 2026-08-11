@echo off
set JAVA_HOME=C:\Program Files\Microsoft\jdk-17.0.20.8-hotspot
set ANDROID_HOME=C:\Users\USER\AppData\Local\Android\Sdk
set ANDROID_SDK_ROOT=%ANDROID_HOME%
set GRADLE_USER_HOME=C:\g
set ORG_GRADLE_PROJECT_reactNativeArchitectures=arm64-v8a
set PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%PATH%
cd /d C:\Git\health\android
echo GRADLE_USER_HOME=%GRADLE_USER_HOME%
echo CD=%CD%
call gradlew.bat assembleRelease --no-daemon
echo gradle_exit=%ERRORLEVEL%
