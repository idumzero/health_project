export const EXERCISE_CATEGORIES = [
  {
    id: "chest",
    name: "가슴",
    exercises: [
      {
        id: "bench-press",
        name: "벤치프레스",
        targets: ["대흉근", "삼두근", "전면 삼각근"],
        method:
          "벤치에 누워 바벨을 어깨너비보다 살짝 넓게 잡고, 가슴 중앙으로 내렸다가 팔꿈치를 펴며 밀어 올립니다. 허리는 자연스러운 아치를 유지하고 발바닥은 바닥에 고정합니다.",
        videoUrl: "https://www.youtube.com/results?search_query=벤치프레스+올바른+자세",
        kcalPerSet: 8,
      },
      {
        id: "dumbbell-fly",
        name: "덤벨 플라이",
        targets: ["대흉근(내측)", "전면 삼각근"],
        method:
          "벤치에 누워 양손에 덤벨을 들고 팔을 살짝 굽힌 채 양옆으로 벌렸다가, 가슴을 모으며 호를 그리듯 모아줍니다. 팔꿈치 각도를 일정하게 유지하세요.",
        videoUrl: "https://www.youtube.com/results?search_query=덤벨+플라이+운동방법",
        kcalPerSet: 6,
      },
      {
        id: "push-up",
        name: "푸쉬업",
        targets: ["대흉근", "삼두근", "코어"],
        method:
          "손바닥을 어깨너비로 바닥에 두고 몸을 일직선으로 유지한 채 가슴이 바닥에 가까워질 때까지 내려갔다가 밀어 올립니다.",
        videoUrl: "https://www.youtube.com/results?search_query=푸쉬업+올바른+자세",
        kcalPerSet: 5,
      },
      {
        id: "chest-press",
        name: "체스트 프레스",
        targets: ["대흉근", "삼두근"],
        method:
          "머신에 앉아 손잡이를 잡고 가슴 높이에서 앞으로 밀어 올립니다. 팔꿈치를 완전히 잠그지 말고 천천히 돌아옵니다.",
        videoUrl: "https://www.youtube.com/results?search_query=체스트+프레스+머신",
        kcalPerSet: 7,
      },
    ],
  },
  {
    id: "back",
    name: "등",
    exercises: [
      {
        id: "lat-pulldown",
        name: "랫풀다운",
        targets: ["광배근", "대원근", "이두근"],
        method:
          "바를 어깨너비보다 넓게 잡고 가슴을 내민 채 바를 쇄골 방향으로 끌어내립니다. 팔이 아닌 등으로 당기는 느낌에 집중합니다.",
        videoUrl: "https://www.youtube.com/results?search_query=랫풀다운+운동방법",
        kcalPerSet: 7,
      },
      {
        id: "seated-row",
        name: "시티드 로우",
        targets: ["광배근", "능형근", "중부 승모근"],
        method:
          "케이블/머신에 앉아 손잡이를 잡고 팔꿈치를 몸통 옆으로 당기며 어깨뼈를 모읍니다. 상체는 흔들리지 않게 고정합니다.",
        videoUrl: "https://www.youtube.com/results?search_query=시티드+로우+자세",
        kcalPerSet: 7,
      },
      {
        id: "pull-up",
        name: "풀업",
        targets: ["광배근", "이두근", "코어"],
        method:
          "오버그립으로 바를 잡고 견갑을 내린 뒤 가슴을 바 쪽으로 끌어올립니다. 내려올 때 팔을 완전히 펴지 않아도 됩니다.",
        videoUrl: "https://www.youtube.com/results?search_query=풀업+초보+자세",
        kcalPerSet: 9,
      },
      {
        id: "deadlift",
        name: "데드리프트",
        targets: ["척추기립근", "둔근", "햄스트링", "광배근"],
        method:
          "바벨을 정강이 앞에 두고 힙힌지 후 바를 다리에 붙여 들어올립니다. 허리는 중립을 유지하고 등을 둥글게 말지 않습니다.",
        videoUrl: "https://www.youtube.com/results?search_query=데드리프트+올바른+자세",
        kcalPerSet: 12,
      },
    ],
  },
  {
    id: "legs",
    name: "다리",
    exercises: [
      {
        id: "squat",
        name: "스쿼트",
        targets: ["대퇴사두근", "둔근", "코어"],
        method:
          "발을 어깨너비로 벌리고 무릎이 발끝 방향으로 나가게 앉았다가 일어납니다. 허리는 중립, 가슴은 들어올립니다.",
        videoUrl: "https://www.youtube.com/results?search_query=스쿼트+올바른+자세",
        kcalPerSet: 11,
      },
      {
        id: "leg-press",
        name: "레그 프레스",
        targets: ["대퇴사두근", "둔근"],
        method:
          "발판에 발을 어깨너비로 두고 무릎을 90도 가까이 굽혔다가 밀어 올립니다. 엉덩이가 시트에서 뜨지 않게 합니다.",
        videoUrl: "https://www.youtube.com/results?search_query=레그+프레스+운동방법",
        kcalPerSet: 9,
      },
      {
        id: "leg-curl",
        name: "레그 컬",
        targets: ["햄스트링"],
        method:
          "머신에 엎드리거나 앉아 발목을 패드에 걸고 발뒤꿈치를 엉덩이 쪽으로 말아올립니다. 반동을 쓰지 않습니다.",
        videoUrl: "https://www.youtube.com/results?search_query=레그+컬+운동방법",
        kcalPerSet: 5,
      },
    ],
  },
  {
    id: "shoulders",
    name: "어깨",
    exercises: [
      {
        id: "shoulder-press",
        name: "숄더 프레스",
        targets: ["전면·측면 삼각근", "삼두근"],
        method:
          "덤벨/바벨을 귀 옆에서 머리 위로 밀어 올립니다. 허리를 과도하게 젖히지 말고 코어를 조입니다.",
        videoUrl: "https://www.youtube.com/results?search_query=숄더+프레스+자세",
        kcalPerSet: 7,
      },
      {
        id: "lateral-raise",
        name: "사이드 레터럴 레이즈",
        targets: ["측면 삼각근"],
        method:
          "덤벨을 몸 옆에 두고 팔꿈치를 살짝 굽힌 채 어깨 높이까지 옆으로 들어올립니다. 승모근이 과하게 올라가지 않게 합니다.",
        videoUrl: "https://www.youtube.com/results?search_query=사이드+레터럴+레이즈",
        kcalPerSet: 4,
      },
      {
        id: "front-raise",
        name: "프론트 레이즈",
        targets: ["전면 삼각근"],
        method:
          "덤벨을 허벅지 앞에서 어깨 높이까지 앞으로 들어올립니다. 반동을 줄이고 천천히 내립니다.",
        videoUrl: "https://www.youtube.com/results?search_query=프론트+레이즈+운동",
        kcalPerSet: 4,
      },
      {
        id: "face-pull",
        name: "페이스 풀",
        targets: ["후면 삼각근", "외회전근", "상·중부 승모근"],
        method:
          "케이블을 얼굴 높이로 당겨 팔꿈치를 바깥으로 벌리며 귀 옆까지 가져옵니다. 라운드숄더·거북목 교정에 도움이 됩니다.",
        videoUrl: "https://www.youtube.com/results?search_query=페이스+풀+운동방법",
        kcalPerSet: 5,
      },
    ],
  },
  {
    id: "arms-biceps",
    name: "팔 · 이두근",
    exercises: [
      {
        id: "barbell-curl",
        name: "바벨 컬",
        targets: ["상완이두근"],
        method: "바벨을 어깨너비로 잡고 팔꿈치를 고정한 채 바를 어깨 쪽으로 말아올립니다.",
        videoUrl: "https://www.youtube.com/results?search_query=바벨+컬+자세",
        kcalPerSet: 4,
      },
      {
        id: "dumbbell-curl",
        name: "덤벨 컬",
        targets: ["상완이두근"],
        method: "덤벨을 양손에 들고 교대로 또는 동시에 말아올립니다. 손목은 중립을 유지합니다.",
        videoUrl: "https://www.youtube.com/results?search_query=덤벨+컬+운동방법",
        kcalPerSet: 4,
      },
      {
        id: "hammer-curl",
        name: "해머 컬",
        targets: ["상완이두근", "상완근", "전완"],
        method: "덤벨을 망치 잡듯(중립 그립) 들고 팔꿈치를 고정한 채 말아올립니다.",
        videoUrl: "https://www.youtube.com/results?search_query=해머+컬+운동",
        kcalPerSet: 4,
      },
      {
        id: "arm-curl-machine",
        name: "암 컬 머신",
        targets: ["상완이두근"],
        method: "머신에 앉아 팔꿈치를 패드에 고정하고 손잡이를 말아올립니다.",
        videoUrl: "https://www.youtube.com/results?search_query=암+컬+머신",
        kcalPerSet: 4,
      },
    ],
  },
  {
    id: "arms-triceps",
    name: "팔 · 삼두근",
    exercises: [
      {
        id: "cable-pushdown",
        name: "케이블 푸쉬다운",
        targets: ["삼두근"],
        method: "케이블 손잡이를 잡고 팔꿈치를 옆구리에 붙인 채 아래로 밀어내립니다.",
        videoUrl: "https://www.youtube.com/results?search_query=케이블+푸쉬다운",
        kcalPerSet: 4,
      },
      {
        id: "skull-crusher",
        name: "라잉 트라이셉스 익스텐션",
        targets: ["삼두근(장두)"],
        method: "벤치에 누워 바/EZ바를 이마 쪽으로 내렸다가 팔을 펴며 밀어 올립니다.",
        videoUrl: "https://www.youtube.com/results?search_query=라잉+트라이셉스+익스텐션",
        kcalPerSet: 5,
      },
      {
        id: "overhead-extension",
        name: "덤벨 오버헤드 익스텐션",
        targets: ["삼두근"],
        method: "덤벨을 머리 위로 들고 팔꿈치를 구부려 머리 뒤로 내렸다가 펴 올립니다.",
        videoUrl: "https://www.youtube.com/results?search_query=덤벨+오버헤드+익스텐션",
        kcalPerSet: 5,
      },
      {
        id: "bench-dips",
        name: "벤치 딥스",
        targets: ["삼두근", "전면 삼각근"],
        method: "벤치에 손을 짚고 엉덩이를 내려 팔꿈치를 굽혔다가 밀어 올립니다.",
        videoUrl: "https://www.youtube.com/results?search_query=벤치+딥스+자세",
        kcalPerSet: 5,
      },
    ],
  },
  {
    id: "abs",
    name: "복근",
    exercises: [
      {
        id: "crunch",
        name: "크런치",
        targets: ["복직근"],
        method: "누운 상태에서 갈비뼈를 골반 쪽으로 말아올리듯 상체를 살짝 들어올립니다.",
        videoUrl: "https://www.youtube.com/results?search_query=크런치+올바른+자세",
        kcalPerSet: 3,
      },
      {
        id: "leg-raise",
        name: "레그 레이즈",
        targets: ["하복부", "고관절 굴곡근"],
        method: "누워서 다리를 곧게 들어올리거나 매달린 채 다리를 올립니다. 허리가 과도하게 뜨지 않게 합니다.",
        videoUrl: "https://www.youtube.com/results?search_query=레그+레이즈+운동",
        kcalPerSet: 4,
      },
      {
        id: "plank",
        name: "플랭크",
        targets: ["코어 전체", "견갑 안정"],
        method: "팔꿈치와 발끝으로 몸을 일직선으로 지지합니다. 엉덩이가 처지거나 올라가지 않게 합니다.",
        videoUrl: "https://www.youtube.com/results?search_query=플랭크+올바른+자세",
        kcalPerSet: 3,
      },
      {
        id: "russian-twist",
        name: "러시안 트위스트",
        targets: ["복사근", "코어"],
        method: "상체를 살짝 들어올린 채 양손을 좌우로 비틀어 회전합니다.",
        videoUrl: "https://www.youtube.com/results?search_query=러시안+트위스트",
        kcalPerSet: 4,
      },
    ],
  },
];

export function findExercise(exerciseId) {
  for (const cat of EXERCISE_CATEGORIES) {
    const found = cat.exercises.find((e) => e.id === exerciseId);
    if (found) return { ...found, category: cat.name };
  }
  return null;
}

export function getAllExercises() {
  return EXERCISE_CATEGORIES.flatMap((c) =>
    c.exercises.map((e) => ({ ...e, category: c.name, categoryId: c.id })),
  );
}

function normalizeExerciseText(s = "") {
  return String(s)
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[()[\]·.,\-_/]/g, "");
}

/**
 * 운동 검색 (이름·부위·카테고리).
 * 검색어 없을 때: categoryId 지정 시 해당 분류, 없으면 전체.
 * 검색어 있을 때: 지정 분류 안(또는 전체)에서 필터.
 */
export function searchExercises(query = "", categoryId = null) {
  const all = getAllExercises();
  const scoped =
    !categoryId || categoryId === "all"
      ? all
      : all.filter((e) => e.categoryId === categoryId);
  const q = normalizeExerciseText(query);
  if (!q) return scoped;

  return scoped.filter((ex) => {
    const haystack = [
      ex.name,
      ex.category,
      ...(ex.targets || []),
    ]
      .map(normalizeExerciseText)
      .join("");
    return haystack.includes(q);
  });
}

export const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];

export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function dateKey(y, m, d) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
