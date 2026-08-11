/**
 * Expo Config Plugin — MediaPipe Pose Landmarker (Android · Vision Camera v4)
 *
 * expo-vision-camera-v4-mediapipe 대신 쓰는 포즈 전용 플러그인.
 * 그 패키지는 매 프레임 손 검출을 먼저 돌리고, 손 검출에서 예외가 나면
 * 포즈 검출을 아예 실행하지 않고 결과 전체를 error로 반환한다. 이 앱은 손을
 * 쓰지 않으므로 실패 지점과 연산량을 함께 없앤다.
 *
 * 그 외 달라진 점:
 * - Frame이 소유한 android.media.Image를 닫지 않는다.
 *   (VisionCamera 규약: "Don't call .close() on this, as VisionCamera handles that.")
 * - visibility가 비어 있으면 0이 아니라 1로 채운다. 0으로 채우면 JS에서
 *   신뢰도 낮은 점으로 오해해 전부 걸러진다.
 * - 예외를 예외 클래스명까지 담아 돌려준다. 기기 로그를 못 볼 때 화면으로 확인해야 한다.
 *
 * @platform Android
 */

const { withAppBuildGradle, withDangerousMod, withMainApplication } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const MODEL = "pose_landmarker_lite.task";
const PLUGIN_NAME = "poseLandmarker";
const CLASS_NAME = "PoseLandmarkerPlugin";
const MEDIAPIPE_DEP = "com.google.mediapipe:tasks-vision:0.10.21";

const DEFAULTS = {
  minDetectionConfidence: 0.3,
  minPresenceConfidence: 0.3,
  minTrackingConfidence: 0.3,
};

function resolveOptions(userOptions = {}) {
  const opts = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS)) {
    const value = userOptions[key];
    if (typeof value === "number" && value >= 0 && value <= 1) opts[key] = value;
  }
  return opts;
}

function kotlinSource(packageName, options) {
  return `package ${packageName}

import android.media.Image
import android.util.Log
import com.google.mediapipe.framework.image.MPImage
import com.google.mediapipe.framework.image.MediaImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker
import com.mrousavy.camera.frameprocessors.Frame
import com.mrousavy.camera.frameprocessors.FrameProcessorPlugin
import com.mrousavy.camera.frameprocessors.VisionCameraProxy

/**
 * MediaPipe Pose Landmarker를 Vision Camera v4 프레임 프로세서로 노출한다.
 * 결과: { pose: [{ x, y, z, visibility }] } 또는 { error: "..." }
 *
 * 이 파일은 plugins/withPoseLandmarker.js가 prebuild에서 생성한다. 직접 수정하지 말 것.
 */
class ${CLASS_NAME}(
    proxy: VisionCameraProxy,
    options: Map<String, Any>?
) : FrameProcessorPlugin() {

    companion object {
        private const val TAG = "${CLASS_NAME}"
    }

    private var poseLandmarker: PoseLandmarker? = null
    private var initError: String? = null

    init {
        try {
            val baseOptions = BaseOptions.builder()
                .setModelAssetPath("${MODEL}")
                .build()

            val poseOptions = PoseLandmarker.PoseLandmarkerOptions.builder()
                .setBaseOptions(baseOptions)
                .setRunningMode(RunningMode.IMAGE)
                .setNumPoses(1)
                .setMinPoseDetectionConfidence(${options.minDetectionConfidence}f)
                .setMinPosePresenceConfidence(${options.minPresenceConfidence}f)
                .setMinTrackingConfidence(${options.minTrackingConfidence}f)
                .build()

            poseLandmarker = PoseLandmarker.createFromOptions(proxy.context, poseOptions)
            Log.d(TAG, "PoseLandmarker created")
        } catch (e: Throwable) {
            initError = "\${e.javaClass.simpleName}: \${e.message ?: "no message"}"
            Log.e(TAG, "PoseLandmarker init failed", e)
        }
    }

    override fun callback(frame: Frame, params: Map<String, Any>?): Any? {
        val landmarker = poseLandmarker
            ?: return hashMapOf<String, Any>("error" to "init \${initError ?: "not initialized"}")

        return try {
            // Frame의 Image는 VisionCamera가 소유한다. 여기서 닫으면 안 된다.
            val mediaImage: Image = frame.image
            val mpImage: MPImage = MediaImageBuilder(mediaImage).build()

            // 회전은 MediaPipe에 넣지 않는다.
            // 센서 버퍼 좌표(0~1)를 그대로 반환하고, JS에서 미리보기용으로 변환한다.
            // (네이티브 회전 + 미리보기 미러가 겹치면 스켈레톤이 몸에 안 붙는다)
            val orientation = frame.orientation
            val result = landmarker.detect(mpImage)

            val output = hashMapOf<String, Any>()
            output["orientation"] = orientation.name
            output["rotationDegrees"] = 0
            output["frameWidth"] = frame.width
            output["frameHeight"] = frame.height
            if (result.landmarks().isNotEmpty()) {
                val points = mutableListOf<Map<String, Double>>()
                for (lm in result.landmarks()[0]) {
                    points.add(
                        hashMapOf(
                            "x" to lm.x().toDouble(),
                            "y" to lm.y().toDouble(),
                            "z" to lm.z().toDouble(),
                            // 비어 있으면 1로 둔다. 0으로 두면 JS가 신뢰도 없는 점으로 보고 버린다.
                            "visibility" to lm.visibility().orElse(1f).toDouble()
                        )
                    )
                }
                output["pose"] = points
            }
            output
        } catch (e: Throwable) {
            Log.e(TAG, "detect failed", e)
            hashMapOf<String, Any>(
                "error" to "\${e.javaClass.simpleName}: \${e.message ?: "no message"}"
            )
        }
    }
}
`;
}

function withPoseLandmarker(config, userOptions = {}) {
  const options = resolveOptions(userOptions);

  config = withAppBuildGradle(config, (mod) => {
    const gradle = mod.modResults.contents;
    if (!gradle.includes("com.google.mediapipe:tasks-vision")) {
      mod.modResults.contents = gradle.replace(
        /dependencies\s*\{/,
        `dependencies {\n    // MediaPipe Tasks Vision — Pose Landmarker (plugins/withPoseLandmarker.js)\n    implementation("${MEDIAPIPE_DEP}")\n`,
      );
    }
    return mod;
  });

  config = withMainApplication(config, (mod) => {
    let contents = mod.modResults.contents;

    if (!contents.includes("FrameProcessorPluginRegistry")) {
      contents = contents.replace(
        /^(package .+)$/m,
        `$1\n\nimport com.mrousavy.camera.frameprocessors.FrameProcessorPluginRegistry`,
      );
    }

    if (!contents.includes(`"${PLUGIN_NAME}"`)) {
      contents = contents.replace(
        /class MainApplication\s*:\s*Application\(\)\s*,\s*ReactApplication\s*\{/,
        `class MainApplication : Application(), ReactApplication {\n\n    companion object {\n        init {\n            FrameProcessorPluginRegistry.addFrameProcessorPlugin("${PLUGIN_NAME}") { proxy: com.mrousavy.camera.frameprocessors.VisionCameraProxy, options: Map<String, Any>? ->\n                ${CLASS_NAME}(proxy, options)\n            }\n        }\n    }\n`,
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });

  config = withDangerousMod(config, [
    "android",
    async (mod) => {
      const projectRoot = mod.modRequest.projectRoot;
      const packageName = config.android?.package;
      if (!packageName) {
        throw new Error("[withPoseLandmarker] android.package가 app.json에 없습니다");
      }

      const javaDir = path.join(
        projectRoot,
        "android",
        "app",
        "src",
        "main",
        "java",
        packageName.replace(/\./g, "/"),
      );
      const assetsDir = path.join(projectRoot, "android", "app", "src", "main", "assets");
      fs.mkdirSync(javaDir, { recursive: true });
      fs.mkdirSync(assetsDir, { recursive: true });

      fs.writeFileSync(
        path.join(javaDir, `${CLASS_NAME}.kt`),
        kotlinSource(packageName, options),
      );

      const dest = path.join(assetsDir, MODEL);
      if (!fs.existsSync(dest)) {
        const sources = [
          path.join(projectRoot, "assets", MODEL),
          path.join(projectRoot, "assets", "mediapipe", MODEL),
          path.join(projectRoot, MODEL),
        ];
        const src = sources.find((p) => fs.existsSync(p));
        if (!src) {
          throw new Error(
            `[withPoseLandmarker] "${MODEL}"을 찾을 수 없습니다. 확인한 위치:\n` +
              sources.map((s) => `  - ${s}`).join("\n"),
          );
        }
        fs.copyFileSync(src, dest);
      }

      return mod;
    },
  ]);

  return config;
}

module.exports = withPoseLandmarker;
