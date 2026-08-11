/**
 * 식단용 음식 카탈로그
 * cuisine: korean | chinese | japanese | western | snack | drink
 */

export const CUISINES = [
  { id: "korean", label: "한식" },
  { id: "chinese", label: "중식" },
  { id: "japanese", label: "일식" },
  { id: "western", label: "양식" },
  { id: "snack", label: "분식·간식" },
  { id: "drink", label: "음료" },
];

/** @type {{ id:string, cuisine:string, mealType:string, name:string, aliases:string[], kcal:number, protein:number, carbs:number, fat:number }[]} */
export const FOOD_CATALOG = [
  // —— 한식 ——
  { id: "kr-bibimbap", cuisine: "korean", mealType: "점심", name: "비빔밥 1그릇", aliases: ["bibimbap", "비빔밥"], kcal: 560, protein: 21, carbs: 83, fat: 15 },
  { id: "kr-kimchi-stew", cuisine: "korean", mealType: "저녁", name: "김치찌개 + 밥", aliases: ["kimchi jjigae", "김치찌개"], kcal: 640, protein: 28, carbs: 70, fat: 24 },
  { id: "kr-doenjang", cuisine: "korean", mealType: "저녁", name: "된장찌개 + 밥", aliases: ["doenjang", "된장찌개"], kcal: 520, protein: 22, carbs: 68, fat: 16 },
  { id: "kr-samgyetang", cuisine: "korean", mealType: "점심", name: "삼계탕 1인분", aliases: ["samgyetang", "삼계탕"], kcal: 780, protein: 58, carbs: 42, fat: 38 },
  { id: "kr-bulgogi", cuisine: "korean", mealType: "저녁", name: "불고기 정식", aliases: ["bulgogi", "불고기"], kcal: 690, protein: 42, carbs: 58, fat: 28 },
  { id: "kr-galbitang", cuisine: "korean", mealType: "저녁", name: "갈비탕 1그릇", aliases: ["galbitang", "갈비탕"], kcal: 620, protein: 36, carbs: 40, fat: 32 },
  { id: "kr-samgyeopsal", cuisine: "korean", mealType: "저녁", name: "삼겹살 200g + 쌈", aliases: ["samgyeopsal", "삼겹살", "pork belly"], kcal: 820, protein: 38, carbs: 22, fat: 64 },
  { id: "kr-tteokbokki", cuisine: "korean", mealType: "간식", name: "떡볶이 1인분", aliases: ["tteokbokki", "떡볶이"], kcal: 480, protein: 10, carbs: 86, fat: 10 },
  { id: "kr-sundae", cuisine: "korean", mealType: "간식", name: "순대 1인분", aliases: ["sundae", "순대"], kcal: 410, protein: 16, carbs: 48, fat: 16 },
  { id: "kr-kimbap", cuisine: "korean", mealType: "간식", name: "김밥 1줄", aliases: ["gimbap", "kimbap", "김밥"], kcal: 430, protein: 14, carbs: 62, fat: 13 },
  { id: "kr-naengmyeon", cuisine: "korean", mealType: "점심", name: "물냉면 1그릇", aliases: ["naengmyeon", "냉면"], kcal: 480, protein: 18, carbs: 82, fat: 8 },
  { id: "kr-bibim-naeng", cuisine: "korean", mealType: "점심", name: "비빔냉면 1그릇", aliases: ["bibim naengmyeon", "비빔냉면"], kcal: 540, protein: 20, carbs: 88, fat: 12 },
  { id: "kr-seolleong", cuisine: "korean", mealType: "아침", name: "설렁탕 1그릇", aliases: ["seolleongtang", "설렁탕"], kcal: 450, protein: 32, carbs: 28, fat: 22 },
  { id: "kr-gomtang", cuisine: "korean", mealType: "점심", name: "곰탕 1그릇", aliases: ["gomtang", "곰탕"], kcal: 480, protein: 34, carbs: 26, fat: 24 },
  { id: "kr-rice-egg", cuisine: "korean", mealType: "아침", name: "현미밥 + 계란 2개", aliases: ["brown rice egg", "현미밥", "계란"], kcal: 390, protein: 19, carbs: 46, fat: 13 },
  { id: "kr-chicken-salad", cuisine: "korean", mealType: "점심", name: "닭가슴살 샐러드", aliases: ["chicken salad", "닭가슴살", "샐러드"], kcal: 320, protein: 33, carbs: 18, fat: 11 },
  { id: "kr-jeyuk", cuisine: "korean", mealType: "저녁", name: "제육볶음 + 밥", aliases: ["jeyuk", "제육"], kcal: 710, protein: 34, carbs: 72, fat: 28 },
  { id: "kr-haemul-pajeon", cuisine: "korean", mealType: "저녁", name: "해물파전", aliases: ["pajeon", "파전"], kcal: 540, protein: 22, carbs: 52, fat: 26 },
  { id: "kr-odeng", cuisine: "korean", mealType: "간식", name: "어묵탕 + 떡", aliases: ["odeng", "어묵"], kcal: 280, protein: 14, carbs: 36, fat: 8 },
  { id: "kr-bossam", cuisine: "korean", mealType: "저녁", name: "보쌈 1인분", aliases: ["bossam", "보쌈"], kcal: 680, protein: 40, carbs: 24, fat: 46 },
  { id: "kr-dakgalbi", cuisine: "korean", mealType: "저녁", name: "닭갈비 + 밥", aliases: ["dakgalbi", "닭갈비"], kcal: 720, protein: 42, carbs: 68, fat: 28 },
  { id: "kr-kimchi-fried", cuisine: "korean", mealType: "점심", name: "김치볶음밥", aliases: ["kimchi fried rice", "김치볶음밥"], kcal: 580, protein: 16, carbs: 78, fat: 20 },
  { id: "kr-sundubu", cuisine: "korean", mealType: "저녁", name: "순두부찌개 + 밥", aliases: ["sundubu", "순두부"], kcal: 500, protein: 26, carbs: 58, fat: 16 },
  { id: "kr-kalguksu", cuisine: "korean", mealType: "점심", name: "칼국수 1그릇", aliases: ["kalguksu", "칼국수"], kcal: 520, protein: 18, carbs: 86, fat: 10 },
  { id: "kr-jjajang", cuisine: "korean", mealType: "점심", name: "짜장면 1그릇", aliases: ["jajangmyeon", "짜장면"], kcal: 720, protein: 18, carbs: 110, fat: 22 },
  { id: "kr-jjamppong", cuisine: "korean", mealType: "점심", name: "짬뽕 1그릇", aliases: ["jjamppong", "짬뽕"], kcal: 650, protein: 28, carbs: 88, fat: 18 },
  { id: "kr-soy-chicken", cuisine: "korean", mealType: "저녁", name: "간장닭 + 밥", aliases: ["soy chicken", "간장닭"], kcal: 640, protein: 38, carbs: 62, fat: 22 },
  { id: "kr-fish-grill", cuisine: "korean", mealType: "저녁", name: "고등어구이 + 밥", aliases: ["mackerel", "고등어"], kcal: 580, protein: 34, carbs: 55, fat: 22 },
  { id: "kr-egg-soup", cuisine: "korean", mealType: "아침", name: "계란국 + 밥 + 김치", aliases: ["egg soup", "계란국"], kcal: 360, protein: 14, carbs: 52, fat: 8 },
  { id: "kr-yukgaejang", cuisine: "korean", mealType: "점심", name: "육개장 1그릇", aliases: ["yukgaejang", "육개장"], kcal: 480, protein: 30, carbs: 32, fat: 22 },
  { id: "kr-tteokguk", cuisine: "korean", mealType: "아침", name: "떡국 1그릇", aliases: ["tteokguk", "떡국"], kcal: 450, protein: 16, carbs: 72, fat: 10 },
  { id: "kr-japchae", cuisine: "korean", mealType: "점심", name: "잡채 1인분", aliases: ["japchae", "잡채"], kcal: 420, protein: 12, carbs: 58, fat: 16 },
  { id: "kr-mandu-guk", cuisine: "korean", mealType: "점심", name: "만두국 1그릇", aliases: ["mandu guk", "만두국"], kcal: 480, protein: 22, carbs: 52, fat: 18 },
  { id: "kr-pork-cutlet", cuisine: "korean", mealType: "점심", name: "돈까스 정식", aliases: ["donkatsu", "돈까스"], kcal: 780, protein: 30, carbs: 82, fat: 34 },
  { id: "kr-soondae-guk", cuisine: "korean", mealType: "점심", name: "순대국밥", aliases: ["sundae gukbap", "순대국"], kcal: 560, protein: 28, carbs: 48, fat: 26 },

  // —— 중식 ——
  { id: "cn-fried-rice", cuisine: "chinese", mealType: "점심", name: "볶음밥 1그릇", aliases: ["fried rice", "볶음밥"], kcal: 620, protein: 16, carbs: 88, fat: 22 },
  { id: "cn-mapo", cuisine: "chinese", mealType: "저녁", name: "마파두부 + 밥", aliases: ["mapo tofu", "마파두부"], kcal: 580, protein: 24, carbs: 62, fat: 24 },
  { id: "cn-sweet-sour", cuisine: "chinese", mealType: "저녁", name: "탕수육 + 밥", aliases: ["sweet and sour pork", "탕수육"], kcal: 780, protein: 28, carbs: 86, fat: 34 },
  { id: "cn-kungpao", cuisine: "chinese", mealType: "저녁", name: "궁보계정 + 밥", aliases: ["kung pao", "궁보계정"], kcal: 700, protein: 32, carbs: 70, fat: 30 },
  { id: "cn-dumpling", cuisine: "chinese", mealType: "간식", name: "만두 8개", aliases: ["dumpling", "만두", "교자"], kcal: 480, protein: 20, carbs: 52, fat: 20 },
  { id: "cn-hotpot", cuisine: "chinese", mealType: "저녁", name: "마라탕 1인분", aliases: ["malatang", "hot pot", "마라탕"], kcal: 650, protein: 30, carbs: 48, fat: 34 },
  { id: "cn-dimsum", cuisine: "chinese", mealType: "아침", name: "딤섬 세트", aliases: ["dim sum", "딤섬"], kcal: 520, protein: 22, carbs: 54, fat: 22 },
  { id: "cn-chowmein", cuisine: "chinese", mealType: "점심", name: "볶음면 1그릇", aliases: ["chow mein", "볶음면"], kcal: 680, protein: 20, carbs: 92, fat: 24 },
  { id: "cn-egg-drop", cuisine: "chinese", mealType: "점심", name: "계란탕 + 밥", aliases: ["egg drop soup", "계란탕"], kcal: 420, protein: 16, carbs: 58, fat: 12 },
  { id: "cn-peking", cuisine: "chinese", mealType: "저녁", name: "북경오리 1인분", aliases: ["peking duck", "오리"], kcal: 740, protein: 36, carbs: 40, fat: 46 },
  { id: "cn-sweet-sour-chicken", cuisine: "chinese", mealType: "저녁", name: "깐풍기 + 밥", aliases: ["kkanpunggi", "깐풍기"], kcal: 720, protein: 30, carbs: 78, fat: 30 },
  { id: "cn-chili-shrimp", cuisine: "chinese", mealType: "저녁", name: "칠리새우 + 밥", aliases: ["chili shrimp", "칠리새우"], kcal: 680, protein: 28, carbs: 72, fat: 26 },
  { id: "cn-yangjangpi", cuisine: "chinese", mealType: "점심", name: "양장피", aliases: ["yangjangpi", "양장피"], kcal: 450, protein: 18, carbs: 48, fat: 20 },
  { id: "cn-ulmyeon", cuisine: "chinese", mealType: "점심", name: "울면 1그릇", aliases: ["ulmyeon", "울면"], kcal: 580, protein: 22, carbs: 84, fat: 16 },
  { id: "cn-tangmyeon", cuisine: "chinese", mealType: "점심", name: "탕면 1그릇", aliases: ["tangmyeon", "탕면"], kcal: 520, protein: 18, carbs: 78, fat: 12 },
  { id: "cn-xiaolongbao", cuisine: "chinese", mealType: "간식", name: "샤오롱바오 6개", aliases: ["xiaolongbao", "샤오롱바오"], kcal: 420, protein: 18, carbs: 40, fat: 18 },
  { id: "cn-spring-roll", cuisine: "chinese", mealType: "간식", name: "춘권 4개", aliases: ["spring roll", "춘권"], kcal: 360, protein: 10, carbs: 42, fat: 16 },
  { id: "cn-egg-fried", cuisine: "chinese", mealType: "점심", name: "계란볶음밥", aliases: ["egg fried rice", "계란볶음밥"], kcal: 560, protein: 14, carbs: 78, fat: 18 },
  { id: "cn-hot-dry", cuisine: "chinese", mealType: "아침", name: "우한 핫드라이누들", aliases: ["hot dry noodles", "핫드라이"], kcal: 540, protein: 16, carbs: 72, fat: 20 },
  { id: "cn-congee", cuisine: "chinese", mealType: "아침", name: "죽 + 반찬", aliases: ["congee", "죽"], kcal: 320, protein: 10, carbs: 52, fat: 6 },
  { id: "cn-braised-pork", cuisine: "chinese", mealType: "저녁", name: "동파육 + 밥", aliases: ["dongpo", "동파육"], kcal: 760, protein: 28, carbs: 58, fat: 42 },
  { id: "cn-tofu-soup", cuisine: "chinese", mealType: "점심", name: "두부요리 + 밥", aliases: ["tofu dish", "두부"], kcal: 480, protein: 22, carbs: 55, fat: 16 },

  // —— 일식 ——
  { id: "jp-sushi", cuisine: "japanese", mealType: "점심", name: "초밥 10피스", aliases: ["sushi", "초밥", "스시"], kcal: 450, protein: 26, carbs: 62, fat: 8 },
  { id: "jp-ramen", cuisine: "japanese", mealType: "점심", name: "라멘 1그릇", aliases: ["ramen", "라멘"], kcal: 620, protein: 28, carbs: 72, fat: 22 },
  { id: "jp-donburi", cuisine: "japanese", mealType: "점심", name: "규동 1그릇", aliases: ["gyudon", "규동"], kcal: 680, protein: 30, carbs: 82, fat: 22 },
  { id: "jp-salmon-bowl", cuisine: "japanese", mealType: "저녁", name: "연어 덮밥", aliases: ["salmon bowl", "연어"], kcal: 610, protein: 31, carbs: 68, fat: 23 },
  { id: "jp-udon", cuisine: "japanese", mealType: "점심", name: "우동 1그릇", aliases: ["udon", "우동"], kcal: 480, protein: 16, carbs: 78, fat: 10 },
  { id: "jp-tonkatsu", cuisine: "japanese", mealType: "저녁", name: "돈카츠 정식", aliases: ["tonkatsu", "돈카츠"], kcal: 820, protein: 34, carbs: 78, fat: 40 },
  { id: "jp-sashimi", cuisine: "japanese", mealType: "저녁", name: "사시미 모둠", aliases: ["sashimi", "사시미", "회"], kcal: 320, protein: 42, carbs: 4, fat: 14 },
  { id: "jp-onigiri", cuisine: "japanese", mealType: "간식", name: "주먹밥 2개", aliases: ["onigiri", "주먹밥"], kcal: 360, protein: 8, carbs: 68, fat: 6 },
  { id: "jp-miso", cuisine: "japanese", mealType: "아침", name: "미소시루 + 밥 + 계란", aliases: ["miso soup", "미소"], kcal: 380, protein: 16, carbs: 52, fat: 10 },
  { id: "jp-tempura", cuisine: "japanese", mealType: "저녁", name: "덴푸라 정식", aliases: ["tempura", "덴푸라"], kcal: 720, protein: 22, carbs: 74, fat: 36 },
  { id: "jp-curry", cuisine: "japanese", mealType: "점심", name: "일본식 카레라이스", aliases: ["japanese curry", "카레"], kcal: 700, protein: 20, carbs: 98, fat: 24 },
  { id: "jp-omurice", cuisine: "japanese", mealType: "점심", name: "오므라이스", aliases: ["omurice", "오므라이스"], kcal: 650, protein: 22, carbs: 78, fat: 26 },
  { id: "jp-oyakodon", cuisine: "japanese", mealType: "점심", name: "오야코동", aliases: ["oyakodon", "오야코동"], kcal: 620, protein: 32, carbs: 72, fat: 18 },
  { id: "jp-katsudon", cuisine: "japanese", mealType: "점심", name: "가츠동", aliases: ["katsudon", "가츠동"], kcal: 780, protein: 30, carbs: 82, fat: 32 },
  { id: "jp-soba", cuisine: "japanese", mealType: "점심", name: "소바 1그릇", aliases: ["soba", "소바"], kcal: 420, protein: 16, carbs: 72, fat: 6 },
  { id: "jp-unagi", cuisine: "japanese", mealType: "저녁", name: "장어덮밥", aliases: ["unagi", "장어"], kcal: 720, protein: 34, carbs: 78, fat: 26 },
  { id: "jp-takoyaki", cuisine: "japanese", mealType: "간식", name: "타코야키 8개", aliases: ["takoyaki", "타코야키"], kcal: 420, protein: 14, carbs: 48, fat: 18 },
  { id: "jp-okonomiyaki", cuisine: "japanese", mealType: "저녁", name: "오코노미야키", aliases: ["okonomiyaki", "오코노미야키"], kcal: 580, protein: 22, carbs: 58, fat: 26 },
  { id: "jp-chirashi", cuisine: "japanese", mealType: "점심", name: "치라시 스시", aliases: ["chirashi", "치라시"], kcal: 520, protein: 28, carbs: 68, fat: 12 },
  { id: "jp-tonkotsu", cuisine: "japanese", mealType: "점심", name: "돈코츠 라멘", aliases: ["tonkotsu", "돈코츠"], kcal: 680, protein: 30, carbs: 72, fat: 28 },
  { id: "jp-bento", cuisine: "japanese", mealType: "점심", name: "일식 도시락", aliases: ["bento", "도시락"], kcal: 650, protein: 28, carbs: 78, fat: 22 },
  { id: "jp-natto", cuisine: "japanese", mealType: "아침", name: "낫토 + 밥", aliases: ["natto", "낫토"], kcal: 360, protein: 18, carbs: 52, fat: 8 },
  { id: "jp-yakitori", cuisine: "japanese", mealType: "저녁", name: "야키토리 5꼬치", aliases: ["yakitori", "야키토리"], kcal: 480, protein: 36, carbs: 12, fat: 30 },
  { id: "jp-gyoza", cuisine: "japanese", mealType: "간식", name: "교자 6개", aliases: ["gyoza", "교자"], kcal: 360, protein: 16, carbs: 32, fat: 16 },

  // —— 양식 ——
  { id: "west-pasta-cream", cuisine: "western", mealType: "점심", name: "크림 파스타", aliases: ["cream pasta", "파스타"], kcal: 780, protein: 24, carbs: 78, fat: 40 },
  { id: "west-pasta-tomato", cuisine: "western", mealType: "점심", name: "토마토 파스타", aliases: ["tomato pasta", "spaghetti"], kcal: 620, protein: 20, carbs: 88, fat: 18 },
  { id: "west-burger", cuisine: "western", mealType: "점심", name: "햄버거 세트", aliases: ["hamburger", "burger", "햄버거"], kcal: 850, protein: 32, carbs: 86, fat: 40 },
  { id: "west-pizza", cuisine: "western", mealType: "저녁", name: "피자 2조각", aliases: ["pizza", "피자"], kcal: 560, protein: 22, carbs: 58, fat: 26 },
  { id: "west-steak", cuisine: "western", mealType: "저녁", name: "스테이크 + 샐러드", aliases: ["steak", "스테이크"], kcal: 720, protein: 52, carbs: 18, fat: 46 },
  { id: "west-salad", cuisine: "western", mealType: "점심", name: "시저 샐러드", aliases: ["caesar salad", "샐러드"], kcal: 380, protein: 18, carbs: 16, fat: 28 },
  { id: "west-sandwich", cuisine: "western", mealType: "아침", name: "클럽 샌드위치", aliases: ["sandwich", "샌드위치"], kcal: 520, protein: 26, carbs: 48, fat: 24 },
  { id: "west-omelette", cuisine: "western", mealType: "아침", name: "오믈렛 + 토스트", aliases: ["omelette", "오믈렛"], kcal: 450, protein: 24, carbs: 32, fat: 24 },
  { id: "west-fried-chicken", cuisine: "western", mealType: "저녁", name: "후라이드 치킨 2조각", aliases: ["fried chicken", "치킨"], kcal: 580, protein: 36, carbs: 22, fat: 38 },
  { id: "west-rice-bowl", cuisine: "western", mealType: "점심", name: "그릴드 치킨 보울", aliases: ["chicken bowl", "보울"], kcal: 540, protein: 40, carbs: 52, fat: 16 },
  { id: "west-risotto", cuisine: "western", mealType: "저녁", name: "리조또", aliases: ["risotto", "리조또"], kcal: 620, protein: 18, carbs: 72, fat: 26 },
  { id: "west-lasagna", cuisine: "western", mealType: "저녁", name: "라자냐 1조각", aliases: ["lasagna", "라자냐"], kcal: 580, protein: 28, carbs: 48, fat: 28 },
  { id: "west-fish-chips", cuisine: "western", mealType: "점심", name: "피시앤칩스", aliases: ["fish and chips", "피시앤칩스"], kcal: 780, protein: 32, carbs: 72, fat: 38 },
  { id: "west-taco", cuisine: "western", mealType: "점심", name: "타코 3개", aliases: ["taco", "타코"], kcal: 540, protein: 26, carbs: 48, fat: 26 },
  { id: "west-burrito", cuisine: "western", mealType: "점심", name: "부리또 1개", aliases: ["burrito", "부리또"], kcal: 680, protein: 28, carbs: 78, fat: 26 },
  { id: "west-bagel", cuisine: "western", mealType: "아침", name: "베이글 + 크림치즈", aliases: ["bagel", "베이글"], kcal: 420, protein: 14, carbs: 58, fat: 14 },
  { id: "west-pancakes", cuisine: "western", mealType: "아침", name: "팬케이크 3장", aliases: ["pancake", "팬케이크"], kcal: 520, protein: 12, carbs: 78, fat: 16 },
  { id: "west-soup", cuisine: "western", mealType: "점심", name: "크림수프 + 빵", aliases: ["soup", "수프"], kcal: 380, protein: 12, carbs: 42, fat: 18 },
  { id: "west-wrap", cuisine: "western", mealType: "점심", name: "치킨 랩", aliases: ["wrap", "랩"], kcal: 480, protein: 30, carbs: 44, fat: 18 },
  { id: "west-quiche", cuisine: "western", mealType: "아침", name: "키슈 1조각", aliases: ["quiche", "키슈"], kcal: 420, protein: 16, carbs: 28, fat: 28 },
  { id: "west-bbq", cuisine: "western", mealType: "저녁", name: "BBQ 폭립 + 사이드", aliases: ["bbq ribs", "폭립"], kcal: 820, protein: 40, carbs: 48, fat: 48 },
  { id: "west-salmon", cuisine: "western", mealType: "저녁", name: "그릴 연어 + 채소", aliases: ["grilled salmon", "그릴연어"], kcal: 520, protein: 42, carbs: 18, fat: 28 },

  // —— 분식·간식 ——
  { id: "sn-yogurt", cuisine: "snack", mealType: "간식", name: "그릭요거트 + 견과", aliases: ["greek yogurt", "요거트"], kcal: 240, protein: 17, carbs: 14, fat: 12 },
  { id: "sn-banana", cuisine: "snack", mealType: "간식", name: "바나나 1개", aliases: ["banana", "바나나"], kcal: 95, protein: 1, carbs: 23, fat: 0 },
  { id: "sn-apple", cuisine: "snack", mealType: "간식", name: "사과 1개", aliases: ["apple", "사과"], kcal: 80, protein: 0, carbs: 21, fat: 0 },
  { id: "sn-protein-bar", cuisine: "snack", mealType: "간식", name: "프로틴바 1개", aliases: ["protein bar", "프로틴바"], kcal: 210, protein: 20, carbs: 18, fat: 7 },
  { id: "sn-toast", cuisine: "snack", mealType: "아침", name: "식빵 토스트 + 잼", aliases: ["toast", "토스트"], kcal: 280, protein: 6, carbs: 48, fat: 6 },
  { id: "sn-hotdog", cuisine: "snack", mealType: "간식", name: "핫도그 1개", aliases: ["hot dog", "핫도그"], kcal: 320, protein: 12, carbs: 28, fat: 16 },
  { id: "sn-tteok", cuisine: "snack", mealType: "간식", name: "호떡 1개", aliases: ["hotteok", "호떡"], kcal: 290, protein: 4, carbs: 46, fat: 10 },
  { id: "sn-fishcake", cuisine: "snack", mealType: "간식", name: "튀김 모둠", aliases: ["fried snack", "튀김"], kcal: 380, protein: 10, carbs: 36, fat: 22 },
  { id: "sn-ramen-cup", cuisine: "snack", mealType: "간식", name: "컵라면 1개", aliases: ["cup ramen", "컵라면"], kcal: 500, protein: 10, carbs: 72, fat: 18 },
  { id: "sn-tteokbokki", cuisine: "snack", mealType: "간식", name: "떡볶이 + 튀김", aliases: ["tteokbokki set", "떡튀김"], kcal: 620, protein: 14, carbs: 92, fat: 20 },
  { id: "sn-gimbap-mini", cuisine: "snack", mealType: "간식", name: "삼각김밥 2개", aliases: ["triangle gimbap", "삼각김밥"], kcal: 360, protein: 8, carbs: 64, fat: 8 },
  { id: "sn-egg-muffin", cuisine: "snack", mealType: "아침", name: "에그머핀", aliases: ["egg muffin", "머핀"], kcal: 340, protein: 16, carbs: 32, fat: 14 },
  { id: "sn-cereal", cuisine: "snack", mealType: "아침", name: "시리얼 + 우유", aliases: ["cereal", "시리얼"], kcal: 320, protein: 10, carbs: 52, fat: 8 },
  { id: "sn-nuts", cuisine: "snack", mealType: "간식", name: "견과 한줌", aliases: ["nuts", "견과"], kcal: 180, protein: 6, carbs: 8, fat: 14 },
  { id: "sn-rice-cake", cuisine: "snack", mealType: "간식", name: "떡 3개", aliases: ["rice cake", "떡"], kcal: 210, protein: 4, carbs: 46, fat: 1 },
  { id: "sn-cookie", cuisine: "snack", mealType: "간식", name: "쿠키 3개", aliases: ["cookie", "쿠키"], kcal: 240, protein: 3, carbs: 32, fat: 12 },
  { id: "sn-ice-cream", cuisine: "snack", mealType: "간식", name: "아이스크림 1개", aliases: ["ice cream", "아이스크림"], kcal: 220, protein: 4, carbs: 28, fat: 10 },
  { id: "sn-chicken-nugget", cuisine: "snack", mealType: "간식", name: "치킨너겟 6개", aliases: ["nugget", "너겟"], kcal: 320, protein: 18, carbs: 20, fat: 18 },
  { id: "sn-potato", cuisine: "snack", mealType: "간식", name: "감자튀김 M", aliases: ["fries", "감자튀김"], kcal: 340, protein: 4, carbs: 42, fat: 16 },
  { id: "sn-corn-dog", cuisine: "snack", mealType: "간식", name: "옥수수 핫도그", aliases: ["corn dog", "옥수수핫도그"], kcal: 360, protein: 10, carbs: 38, fat: 18 },

  // —— 음료 ——
  { id: "dr-americano", cuisine: "drink", mealType: "간식", name: "아메리카노", aliases: ["americano", "커피"], kcal: 10, protein: 0, carbs: 2, fat: 0 },
  { id: "dr-latte", cuisine: "drink", mealType: "간식", name: "카페라떼", aliases: ["latte", "라떼"], kcal: 150, protein: 8, carbs: 12, fat: 7 },
  { id: "dr-smoothie", cuisine: "drink", mealType: "간식", name: "과일 스무디", aliases: ["smoothie", "스무디"], kcal: 280, protein: 4, carbs: 58, fat: 4 },
  { id: "dr-protein", cuisine: "drink", mealType: "간식", name: "프로틴 쉐이크", aliases: ["protein shake", "쉐이크"], kcal: 180, protein: 30, carbs: 8, fat: 3 },
  { id: "dr-cola", cuisine: "drink", mealType: "간식", name: "콜라 355ml", aliases: ["cola", "콜라"], kcal: 140, protein: 0, carbs: 36, fat: 0 },
  { id: "dr-coke-zero", cuisine: "drink", mealType: "간식", name: "제로콜라 355ml", aliases: ["zero coke", "제로콜라"], kcal: 0, protein: 0, carbs: 0, fat: 0 },
  { id: "dr-milk", cuisine: "drink", mealType: "간식", name: "우유 200ml", aliases: ["milk", "우유"], kcal: 120, protein: 6, carbs: 10, fat: 6 },
  { id: "dr-soy", cuisine: "drink", mealType: "간식", name: "두유 200ml", aliases: ["soy milk", "두유"], kcal: 110, protein: 7, carbs: 10, fat: 4 },
  { id: "dr-orange", cuisine: "drink", mealType: "간식", name: "오렌지주스 200ml", aliases: ["orange juice", "주스"], kcal: 90, protein: 1, carbs: 21, fat: 0 },
  { id: "dr-green-tea", cuisine: "drink", mealType: "간식", name: "녹차", aliases: ["green tea", "녹차"], kcal: 0, protein: 0, carbs: 0, fat: 0 },
  { id: "dr-bubble", cuisine: "drink", mealType: "간식", name: "버블티", aliases: ["bubble tea", "버블티", "밀크티"], kcal: 320, protein: 4, carbs: 58, fat: 8 },
  { id: "dr-ade", cuisine: "drink", mealType: "간식", name: "에이드", aliases: ["ade", "에이드"], kcal: 160, protein: 0, carbs: 40, fat: 0 },
  { id: "dr-beer", cuisine: "drink", mealType: "간식", name: "맥주 500ml", aliases: ["beer", "맥주"], kcal: 200, protein: 2, carbs: 16, fat: 0 },
  { id: "dr-soju", cuisine: "drink", mealType: "간식", name: "소주 1잔", aliases: ["soju", "소주"], kcal: 100, protein: 0, carbs: 0, fat: 0 },
  { id: "dr-energy", cuisine: "drink", mealType: "간식", name: "에너지드링크", aliases: ["energy drink", "에너지"], kcal: 110, protein: 0, carbs: 28, fat: 0 },
  { id: "dr-water", cuisine: "drink", mealType: "간식", name: "물", aliases: ["water", "물"], kcal: 0, protein: 0, carbs: 0, fat: 0 },
];

export function cuisineLabel(id) {
  return CUISINES.find((c) => c.id === id)?.label || "기타";
}

export function foodsByCuisine(cuisineId) {
  if (!cuisineId || cuisineId === "all") return FOOD_CATALOG;
  return FOOD_CATALOG.filter((f) => f.cuisine === cuisineId);
}

/**
 * 음식 목록 검색 (이름·별칭).
 * 검색어 없을 때: all → 자주 먹음 프리셋, 그 외 → 해당 분류.
 * 검색어 있을 때: all → 전체 카탈로그, 그 외 → 해당 분류 안에서 필터.
 */
export function searchFoods(query = "", cuisineId = "all") {
  const q = normalize(query);
  const scoped =
    !cuisineId || cuisineId === "all"
      ? FOOD_CATALOG
      : FOOD_CATALOG.filter((f) => f.cuisine === cuisineId);

  if (!q) {
    if (!cuisineId || cuisineId === "all") return getQuickFoodPresets();
    return scoped;
  }

  return scoped.filter((food) => {
    const names = [food.name, ...(food.aliases || [])].map(normalize);
    return names.some((n) => n && (n.includes(q) || q.includes(n)));
  });
}

/** 빠른 기록용 프리셋 */
export function getQuickFoodPresets() {
  const ids = [
    "kr-chicken-salad",
    "kr-bibimbap",
    "kr-kimbap",
    "kr-kimchi-stew",
    "kr-rice-egg",
    "jp-salmon-bowl",
    "jp-ramen",
    "cn-fried-rice",
    "west-salad",
    "sn-yogurt",
    "sn-protein-bar",
    "dr-americano",
    "dr-protein",
    "west-rice-bowl",
    "kr-doenjang",
  ];
  return ids.map((id) => FOOD_CATALOG.find((f) => f.id === id)).filter(Boolean);
}

function normalize(s = "") {
  return String(s)
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[()[\]·.,]/g, "");
}

/**
 * AI가 준 음식명으로 카탈로그에서 가장 비슷한 항목을 찾는다.
 * @returns {{ food: object, score: number } | null}
 */
export function matchFoodInCatalog(query, preferredCuisine) {
  const q = normalize(query);
  if (!q) return null;

  let best = null;
  for (const food of FOOD_CATALOG) {
    if (preferredCuisine && food.cuisine !== preferredCuisine) continue;
    const names = [food.name, ...(food.aliases || [])].map(normalize);
    let score = 0;
    for (const n of names) {
      if (!n) continue;
      if (n === q) score = Math.max(score, 100);
      else if (n.includes(q) || q.includes(n)) score = Math.max(score, 80);
      else {
        // 부분 토큰 겹침
        let hit = 0;
        for (let i = 0; i < q.length - 1; i += 1) {
          if (n.includes(q.slice(i, i + 2))) hit += 1;
        }
        score = Math.max(score, Math.min(70, hit * 8));
      }
    }
    if (!best || score > best.score) best = { food, score };
  }

  // 선호 요리에서 못 찾으면 전체에서 재검색
  if ((!best || best.score < 40) && preferredCuisine) {
    return matchFoodInCatalog(query, null);
  }
  return best?.score >= 35 ? best : null;
}

/**
 * AI 결과 이름 목록 → 카탈로그 후보(중복 제거)
 */
export function resolveCandidatesFromNames(names = [], cuisineHint) {
  const seen = new Set();
  const out = [];
  for (const name of names) {
    const hit = matchFoodInCatalog(name, cuisineHint);
    if (!hit) continue;
    if (seen.has(hit.food.id)) continue;
    seen.add(hit.food.id);
    out.push({
      ...hit.food,
      matchScore: hit.score,
      cuisineLabel: cuisineLabel(hit.food.cuisine),
    });
  }
  return out;
}
