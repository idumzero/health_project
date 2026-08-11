import { useEffect, useRef, useState } from "react";
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Video, ResizeMode } from "expo-av";
import { COLORS } from "../theme";

export default function ExerciseDemoPlayer({ exercise }) {
  const [playing, setPlaying] = useState(false);
  const [frameIndex, setFrameIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef(null);
  const timerRef = useRef(null);
  const startedAtRef = useRef(0);

  const hasVideoFile = !!exercise?.videoFile;
  const frames = exercise?.demoFrames?.length ? exercise.demoFrames : null;
  const poster = frames?.[0] || exercise?.demoImage || null;
  const durationMs = exercise?.demoDurationMs || 6000;
  const frameMs = frames ? durationMs / frames.length : durationMs;

  useEffect(() => {
    setPlaying(false);
    setFrameIndex(0);
    setProgress(0);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [exercise?.id]);

  useEffect(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (!playing || hasVideoFile || !frames) {
      return undefined;
    }

    startedAtRef.current = Date.now();
    setFrameIndex(0);
    setProgress(0);

    timerRef.current = setInterval(() => {
      const elapsed = (Date.now() - startedAtRef.current) % durationMs;
      const nextIndex = Math.min(frames.length - 1, Math.floor(elapsed / frameMs));
      setFrameIndex(nextIndex);
      setProgress(elapsed / durationMs);
    }, 50);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [playing, hasVideoFile, exercise?.id, frames, durationMs, frameMs]);

  const togglePlay = async () => {
    if (hasVideoFile && videoRef.current) {
      const status = await videoRef.current.getStatusAsync();
      if (status.isLoaded && status.isPlaying) {
        await videoRef.current.pauseAsync();
        setPlaying(false);
      } else {
        await videoRef.current.playAsync();
        setPlaying(true);
      }
      return;
    }
    setPlaying((p) => !p);
  };

  const shownImage = frames
    ? frames[playing ? frameIndex : 0]
    : poster;

  return (
    <View style={styles.wrap}>
      <View style={styles.stage}>
        {hasVideoFile ? (
          <Video
            ref={videoRef}
            style={styles.media}
            source={exercise.videoFile}
            resizeMode={ResizeMode.CONTAIN}
            isLooping
            shouldPlay={false}
            onPlaybackStatusUpdate={(s) => {
              if (s.isLoaded) setPlaying(!!s.isPlaying);
            }}
          />
        ) : shownImage ? (
          <Image source={shownImage} style={styles.media} resizeMode="contain" />
        ) : (
          <View style={styles.fallbackStage}>
            <Text style={styles.fallbackTitle}>{exercise?.name}</Text>
          </View>
        )}

        {!playing && (
          <TouchableOpacity style={styles.playOverlay} onPress={togglePlay} activeOpacity={0.85}>
            <View style={styles.playBtn}>
              <Text style={styles.playIcon}>▶</Text>
            </View>
            <Text style={styles.playHint}>탭하여 재생</Text>
          </TouchableOpacity>
        )}

        {playing && (
          <TouchableOpacity style={styles.pauseChip} onPress={togglePlay}>
            <Text style={styles.pauseChipText}>일시정지</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${(hasVideoFile ? 0 : playing ? progress : 0) * 100}%` },
          ]}
        />
      </View>

      <View style={styles.metaRow}>
        {(exercise?.targets || []).map((t) => (
          <View key={t} style={styles.targetChip}>
            <Text style={styles.targetChipText}>{t}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  stage: {
    height: 260,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#1a1f24",
    borderWidth: 1,
    borderColor: COLORS.border,
    position: "relative",
    justifyContent: "center",
  },
  media: { width: "100%", height: "100%" },
  fallbackStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#151a20",
  },
  fallbackTitle: { color: COLORS.foreground, fontSize: 21, fontWeight: "800" },
  playOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.25)",
    gap: 8,
  },
  playBtn: {
    width: 64,
    height: 64,
    borderRadius: 999,
    backgroundColor: "rgba(72,210,220,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  playIcon: { color: COLORS.bg, fontSize: 26, marginLeft: 3 },
  playHint: { color: "#fff", fontWeight: "700", fontSize: 15 },
  pauseChip: {
    position: "absolute",
    top: 12,
    right: 12,
    backgroundColor: "rgba(10,14,18,0.75)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pauseChipText: { color: COLORS.foreground, fontSize: 15, fontWeight: "700" },
  progressTrack: {
    height: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
    overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: COLORS.primary },
  metaRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  targetChip: {
    backgroundColor: "rgba(232,93,93,0.15)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  targetChipText: { color: "#ff8a8a", fontSize: 15, fontWeight: "700" },
});
