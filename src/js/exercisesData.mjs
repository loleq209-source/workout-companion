// Canonical 75-exercise catalog
export const EXERCISES = [
  {
    "id": "home_smr",
    "mode": "home",
    "category": "웜업·이완",
    "presets": [
      "all",
      "warmup",
      "riding_recovery"
    ],
    "name": "폼롤러 등 상부·광배근 이완 (SMR)",
    "equipment": "폼롤러",
    "targetMuscle": "흉추(등 상부)·광배근·능형근",
    "defaultWeightKg": null,
    "defaultSets": 2,
    "defaultReps": "45초",
    "restSec": 20,
    "pairName": "스트레칭 존 매트 이완",
    "prep": "매트에 무릎을 세우고 누워 날개뼈 아래(등 상부)에 폼롤러를 가로로 받친 뒤 머리 뒤를 가볍게 감쌉니다.",
    "steps": [
      "날개뼈 아래 흉추 셋업: 엉덩이를 살짝 들어 등 상부에 체중을 싣고 날개뼈를 양옆으로 열어줍니다.",
      "등 상부 천천히 롤링: 15~20초간 위아래 짧은 폭으로 천천히 굴리며 뭉친 지점을 이완합니다. (요추 직접 압박 금지)",
      "겨드랑이 아래 광배근 이완: 옆으로 돌아 누워 겨드랑이 아래쪽 광배근 옆면을 롤러에 대고 좌우 각 20초씩 풀어줍니다."
    ],
    "breathing": "압박 지점에서 숨을 참지 말고 길게 내쉬며 등·어깨 힘을 뺍니다.",
    "tips": "허리(요추) 뼈를 직접 굴리지 말고 등 상부와 겨드랑이 아래 광배근에만 집중하세요."
  },
  {
    "id": "home_thoracic_rot",
    "mode": "home",
    "category": "웜업·이완",
    "presets": [
      "all",
      "warmup",
      "riding_recovery"
    ],
    "name": "네발기기 흉추 회전 스트레칭",
    "equipment": "맨몸·매트",
    "targetMuscle": "등 상부(흉추) 회전 가동성·어깨",
    "defaultWeightKg": null,
    "defaultSets": 2,
    "defaultReps": "좌우 각 10회",
    "restSec": 20,
    "pairName": "리버스 팩덱플라이 (후면어깨 보강)",
    "prep": "손목은 어깨 아래, 무릎은 골반 아래에 두는 네발기기 자세를 취합니다.",
    "steps": [
      "한쪽 손바닥으로 바닥을 밀고 반대쪽 손끝을 귀 뒤나 관자놀이에 댑니다.",
      "골반을 고정한 채 팔꿈치를 바닥 쪽으로 살짝 넣었다가 천장 방향으로 활짝 엽니다.",
      "정점에서 1~2초 가슴을 편 뒤 천천히 제자리로 돌아옵니다."
    ],
    "breathing": "팔꿈치를 천장으로 열 때 길게 내쉬고, 내려올 때 들이마십니다.",
    "tips": "요추가 꺾이지 않도록 복부에 가벼운 긴장을 유지해 흉추만 회전하세요."
  },
  {
    "id": "home_band_pullup",
    "mode": "home",
    "category": "상체 당기기",
    "presets": [
      "all",
      "upper_core",
      "lower_core"
    ],
    "name": "치닝디핑 밴드 풀업 (오버그립)",
    "equipment": "치닝디핑·어시스트 밴드",
    "targetMuscle": "광배근·대원근·승모근 하부",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "4회",
    "restSec": 90,
    "pairName": "하이풀리 (랫풀다운)",
    "prep": "어시스트 밴드를 발/무릎에 걸고 어깨너비보다 약간 넓게 손등이 얼굴을 향하는 오버그립으로 바를 잡습니다.",
    "steps": [
      "매달린 상태에서 어깨를 아래로 끌어내려 숄더 패킹을 완료합니다.",
      "팔꿈치를 옆구리 방향으로 강하게 당겨 쇄골이 바에 가까워지도록 올라갑니다.",
      "정점에서 1초 수축한 뒤 2~3초간 버티며 천천히 시작 위치로 내려옵니다."
    ],
    "breathing": "몸을 당겨 올릴 때 내쉬고, 내려올 때 들이마십니다.",
    "tips": "반동(키핑)이나 목을 앞으로 빼는 자세를 피하고 광배근 수축에 집중하세요."
  },
  {
    "id": "home_band_chinup",
    "mode": "home",
    "category": "상체 당기기",
    "presets": [
      "all",
      "upper_core",
      "lower_core"
    ],
    "name": "치닝디핑 밴드 친업 (언더그립)",
    "equipment": "치닝디핑·어시스트 밴드",
    "targetMuscle": "광배근 하부·이두근·전완근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "4회",
    "restSec": 90,
    "pairName": "케이블 언더그립 랫풀다운",
    "prep": "어시스트 밴드를 걸고 어깨너비로 손바닥이 얼굴을 향하는 언더그립으로 바를 잡습니다.",
    "steps": [
      "가슴을 천장 쪽으로 살짝 열며 숄더 패킹을 잡습니다.",
      "팔꿈치를 몸통 앞쪽 아래로 끌어내리며 가슴 상단이 바에 닿는 느낌으로 당깁니다.",
      "이두와 광배근의 긴장을 유지하며 2~3초간 통제해 내려옵니다."
    ],
    "breathing": "당겨 올릴 때 내쉬고, 내려올 때 깊게 들이마십니다.",
    "tips": "팔로만 당기지 말고 팔꿈치를 골반 쪽으로 내린다는 느낌으로 등 근육을 함께 쓰세요."
  },
  {
    "id": "home_kb_row",
    "mode": "home",
    "category": "상체 당기기",
    "presets": [
      "all",
      "upper_core",
      "lower_core",
      "riding_recovery"
    ],
    "name": "14kg 케틀벨 원암 로우",
    "equipment": "14kg 케틀벨·치닝디핑 지지",
    "targetMuscle": "광배근·능형근·승모근 중부·후면 삼각근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 10회",
    "restSec": 60,
    "pairName": "롱 풀 / 시티드 로우 (45kg)",
    "prep": "한 손으로 치닝디핑 프레임을 짚고 상체를 약 45도 숙여 반대손으로 14kg 케틀벨을 잡습니다.",
    "steps": [
      "척추 중립을 유지하고 허리가 말리지 않도록 복압을 세웁니다.",
      "팔꿈치를 골반 뒤쪽 주머니로 보낸다는 궤적으로 배꼽 옆까지 당깁니다.",
      "정점에서 1초 수축 후 광배근 신장을 느끼며 천천히 내립니다."
    ],
    "breathing": "케틀벨을 당길 때 내쉬고, 내릴 때 들이마십니다.",
    "tips": "몸통이 과도하게 회전하거나 어깨가 으쓱 올라가지 않도록 고정하세요."
  },
  {
    "id": "home_kb_curl",
    "mode": "home",
    "category": "상체 당기기",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "14kg 케틀벨 양손 바이셉 컬",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "상완이두근·상완근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 45,
    "pairName": "암 컬 머신 (25kg)",
    "prep": "발을 어깨너비로 벌리고 서서 양손으로 케틀벨 손잡이(혼) 양옆 기둥을 감싸 쥡니다.",
    "steps": [
      "팔꿈치를 옆구리에 밀착 고정하고 가슴을 펴 어깨 말림을 방지합니다.",
      "손목을 중립으로 유지하며 팔꿈치만 접어 쇄골 높이까지 수직으로 들어 올립니다.",
      "정점에서 강하게 수축한 뒤 반동 없이 2초간 버티며 내립니다."
    ],
    "breathing": "들어 올릴 때 내쉬고, 내릴 때 들이마십니다.",
    "tips": "상체를 뒤로 젖히는 허리 반동을 쓰지 않도록 둔근과 코어를 긴장시키세요."
  },
  {
    "id": "home_scapular_pullup",
    "mode": "home",
    "category": "상체 당기기",
    "presets": [
      "all",
      "upper_core",
      "warmup",
      "riding_recovery"
    ],
    "name": "치닝디핑 스카풀라 풀업",
    "equipment": "치닝디핑",
    "targetMuscle": "하부 승모근·전거근·견갑골 안정화",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "10회",
    "restSec": 45,
    "pairName": "하이풀리 견갑 하강 웜업",
    "prep": "치닝디핑 상단 바를 오버그립으로 잡고 팔꿈치를 완전히 편 채 매달립니다.",
    "steps": [
      "팔꿈치를 굽히지 않은 상태에서 귀와 어깨 거리를 멀리하며 날개뼈만 아래·안쪽으로 끌어내립니다.",
      "몸통이 3~5cm 올라간 정점에서 1~2초 멈춰 수축감을 느낍니다.",
      "통제하며 천천히 시작 자세로 돌아옵니다."
    ],
    "breathing": "날개뼈를 끌어내릴 때 내쉬고, 힘을 풀며 내려올 때 들이마십니다.",
    "tips": "본 세트 풀업 전 견갑골 움직임을 깨우거나 요추 감압용으로 활용하세요."
  },
  {
    "id": "home_deep_pushup",
    "mode": "home",
    "category": "상체 밀기·어깨",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "푸시업 바 딥 푸시업",
    "equipment": "푸시업 바",
    "targetMuscle": "대흉근 전반·전면 삼각근·삼두근",
    "defaultWeightKg": null,
    "defaultSets": 4,
    "defaultReps": "10회",
    "restSec": 75,
    "pairName": "벤치프레스 (40kg) / 체스트프레스 (45kg)",
    "prep": "푸시업 바를 어깨너비의 1.2~1.5배로 두고 손목 중립으로 잡아 플랭크 자세를 만듭니다.",
    "steps": [
      "날개뼈를 가볍게 모으고 팔꿈치가 몸통과 약 45도를 이루도록 굽히며 내려갑니다.",
      "가슴이 바 높이 아래로 살짝 내려갈 때까지 깊게 내려가 대흉근을 이완합니다.",
      "손바닥 전체로 바를 밀어내며 시작 자세로 복귀합니다."
    ],
    "breathing": "몸을 내릴 때 들이마시고, 밀어 올릴 때 내쉽니다.",
    "tips": "엉덩이가 솟거나 허리가 처지지 않도록 복부와 둔근 긴장을 유지하세요."
  },
  {
    "id": "home_pike_pushup",
    "mode": "home",
    "category": "상체 밀기·어깨",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "푸시업 바 파이크 푸시업",
    "equipment": "푸시업 바",
    "targetMuscle": "전면·측면 삼각근·삼두근·상부 가슴",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "10회",
    "restSec": 75,
    "pairName": "숄더 프레스 머신 (30kg)",
    "prep": "푸시업 바를 어깨너비로 짚고 엉덩이를 천장 쪽으로 높게 들어 역 V자(ㅅ자)를 만듭니다.",
    "steps": [
      "시선은 발끝을 향해 목과 척추를 일직선으로 맞춥니다.",
      "팔꿈치를 뒤쪽 사선 45도로 굽히며 정수리가 바 사이 앞쪽 바닥을 향하게 내려갑니다.",
      "어깨에 체중을 집중한 후 밀어 올려 역 V자 자세로 돌아옵니다."
    ],
    "breathing": "내려갈 때 들이마시고, 밀어 올라올 때 내쉽니다.",
    "tips": "팔꿈치가 좌우로 과하게 벌어지면 어깨 충돌이 생길 수 있으니 45도를 유지하세요."
  },
  {
    "id": "home_kb_halo",
    "mode": "home",
    "category": "상체 밀기·어깨",
    "presets": [
      "all",
      "upper_core",
      "warmup"
    ],
    "name": "14kg 케틀벨 헤일로",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "회전근개·삼각근 전체·상부 승모·코어",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "8회",
    "restSec": 45,
    "pairName": "팩덱플라이 / 리버스 팩덱플라이",
    "prep": "발을 어깨너비로 벌리고 서서 14kg 케틀벨 뿔 양옆을 잡고 가슴 앞에 위치시킵니다.",
    "steps": [
      "복부와 엉덩이에 힘을 주어 몸통과 머리가 흔들리지 않게 고정합니다.",
      "한쪽 귀 옆을 스쳐 뒤통수로 넘긴 뒤 반대쪽 귀 옆을 지나 가슴 앞으로 원을 그립니다.",
      "시계 방향과 반시계 방향을 번갈아 통제된 속도로 회전합니다."
    ],
    "breathing": "원을 그리는 동안 멈추지 않고 일정하게 호흡합니다.",
    "tips": "고개를 숙이지 말고 머리를 고정한 채 케틀벨만 머리 둘레로 회전시키세요."
  },
  {
    "id": "home_kb_press",
    "mode": "home",
    "category": "상체 밀기·어깨",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "14kg 케틀벨 양손 숄더 프레스",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "전면·측면 삼각근·삼두근·상부 가슴",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "10회",
    "restSec": 60,
    "pairName": "숄더 프레스 머신 (30kg)",
    "prep": "케틀벨 손잡이 양옆을 손바닥으로 강하게 조여 쥐고(Crush Grip) 쇄골 높이에 세웁니다.",
    "steps": [
      "엉덩이와 복부를 단단히 조여 척추 중립을 유지합니다.",
      "팔꿈치가 벌어지지 않게 주의하며 정수리 위 수직 방향으로 끝까지 밀어 올립니다.",
      "2초간 통제하며 버티는 느낌으로 쇄골 앞 시작 자세로 내립니다."
    ],
    "breathing": "머리 위로 밀어 올릴 때 내쉬고, 내릴 때 들이마십니다.",
    "tips": "갈비뼈가 들리거나 허리가 뒤로 젖혀지지 않도록 복압을 강하게 잠그세요."
  },
  {
    "id": "home_kb_floor_1arm",
    "mode": "home",
    "category": "상체 밀기·어깨",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "14kg 케틀벨 원암 플로어 프레스",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "대흉근·전면 삼각근·삼두근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 10회",
    "restSec": 45,
    "pairName": "벤치프레스 (40kg) / 체스트프레스 (45kg)",
    "prep": "바닥에 등을 대고 누워 무릎을 세우고 케틀벨 몸통이 손목 바깥 전완근 위에 얹히게 쥡니다.",
    "steps": [
      "위팔과 팔꿈치가 바닥에 닿은 상태에서 날개뼈를 바닥에 단단히 고정합니다.",
      "가슴과 삼두근 힘으로 케틀벨을 천장 방향으로 수직으로 끝까지 밀어 올립니다.",
      "정점에서 1초 멈춘 뒤 2초간 천천히 통제하며 팔꿈치가 바닥에 가볍게 닿게 내립니다."
    ],
    "breathing": "밀어 올릴 때 내쉬고, 내릴 때 들이마십니다.",
    "tips": "바닥에 팔꿈치가 쿵 부딪히지 않게 내리는 속도를 제어하세요."
  },
  {
    "id": "home_kb_floor_2arm",
    "mode": "home",
    "category": "상체 밀기·어깨",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "14kg 케틀벨 양손 플로어 프레스",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "대흉근 중앙·삼두근·전면 삼각근",
    "defaultWeightKg": 14,
    "defaultSets": 4,
    "defaultReps": "12회",
    "restSec": 45,
    "pairName": "벤치프레스 (40kg) / 팩덱플라이 (30kg)",
    "prep": "바닥에 누워 무릎을 세우고 양손으로 14kg 케틀벨 손잡이 양옆 기둥을 감싸 쥐고 가슴 위에 둡니다.",
    "steps": [
      "날개뼈를 고정하고 팔꿈치를 약 45도로 굽혀 바닥에 가볍게 닿을 때까지 내립니다.",
      "양손으로 손잡이를 안쪽으로 조이면서 천장 방향으로 수직으로 밀어 올립니다.",
      "정점에서 가슴 안쪽 수축을 1초 느낀 뒤 2초간 통제하며 내립니다."
    ],
    "breathing": "밀어 올릴 때 내쉬고, 내릴 때 들이마십니다.",
    "tips": "원암이 무거울 때 양손으로 분산해 관절 부담을 줄이며 가슴 자극에 집중할 수 있습니다."
  },
  {
    "id": "home_close_pushup",
    "mode": "home",
    "category": "상체 밀기·어깨",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "푸시업 바 클로즈 그립 푸시업",
    "equipment": "푸시업 바",
    "targetMuscle": "상완삼두근·대흉근 안쪽·전면 삼각근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 75,
    "pairName": "팩덱플라이 (정방향 · 가슴, 30kg)",
    "prep": "푸시업 바 두 개를 가슴 중앙 폭(약 20~25cm)으로 나란히 두고 플랭크 자세를 취합니다.",
    "steps": [
      "팔꿈치가 몸통 옆구리를 스치듯 뒤쪽으로 접히며 가슴이 바 사이로 내려갑니다.",
      "가슴이 바 높이에 닿기 직전까지 깊게 내려간 뒤 강하게 밀어 올립니다."
    ],
    "breathing": "내려갈 때 들이마시고, 밀어 올릴 때 내쉽니다.",
    "tips": "무릎이나 정강이가 바닥에 닿지 않도록 복압과 둔근에 힘을 유지하세요."
  },
  {
    "id": "home_goblet_squat",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 고블릿 스쿼트",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "대퇴사두근·대둔근·내전근·코어",
    "defaultWeightKg": 14,
    "defaultSets": 4,
    "defaultReps": "10회",
    "restSec": 60,
    "pairName": "레그프레스 (105kg)",
    "prep": "발을 어깨너비보다 넓게 벌리고 발끝을 15~30도 밖으로 둔 채 케틀벨을 가슴에 밀착합니다.",
    "steps": [
      "가슴을 펴고 코어를 잠근 채 엉덩이를 뒤로 빼며 무릎을 발끝 방향으로 굽혀 앉습니다.",
      "허벅지가 평행 이하로 내려가면 팔꿈치로 허벅지 안쪽을 살짝 밀어냅니다.",
      "발바닥 전체로 지면을 강하게 밀어내며 수직으로 일어납니다."
    ],
    "breathing": "깊게 앉을 때 들이마시고, 일어날 때 내쉽니다.",
    "tips": "무릎이 안쪽으로 모이지 않게 통제하고 상체가 과하게 숙여지지 않도록 하세요."
  },
  {
    "id": "home_bulgarian",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 불가리안 스플릿 스쿼트",
    "equipment": "14kg 케틀벨·의자/스텝",
    "targetMuscle": "대퇴사두근·대둔근·햄스트링·고관절 안정근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 10회",
    "restSec": 60,
    "pairName": "레그 익스텐션 (40kg) / 인어 사이 (45kg)",
    "prep": "지지대에서 한 걸음 반 앞에 서서 한쪽 발등을 뒤쪽 지지대에 올려놓습니다.",
    "steps": [
      "상체를 살짝 앞으로 기울인 채 앞다리 무릎을 굽혀 수직으로 앉습니다. (앞발 체중 80~85%)",
      "앞허벅지가 바닥과 평행해지면 앞발 뒤꿈치로 차올리듯 일어납니다."
    ],
    "breathing": "내려갈 때 들이마시고, 올라올 때 내쉽니다.",
    "tips": "앞다리 무릎이 두 번째 발가락 방향과 일직선을 유지하도록 집중하세요."
  },
  {
    "id": "home_kickstand_rdl",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 킥스탠드 RDL",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "햄스트링·대둔근·척추기립근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 12회",
    "restSec": 60,
    "pairName": "레그컬 - 시티드 타입 (37.5kg)",
    "prep": "앞발에 체중 85%를 싣고 반대발은 한 뼘 뒤로 빼 발가락 끝만 대어 균형을 잡습니다.",
    "steps": [
      "앞다리 무릎을 살짝 굽혀 고정하고 엉덩이를 뒤로 길게 빼며(Hip Hinge) 상체를 숙입니다.",
      "케틀벨이 정강이 중간까지 내려가며 앞다리 햄스트링이 늘어나는 자극을 확인합니다.",
      "엉덩이를 앞으로 밀어 넣는 힘으로 상체를 세워 복귀합니다."
    ],
    "breathing": "힙힌지 시 들이마시고, 상체를 세울 때 내쉽니다.",
    "tips": "허리가 둥글게 말리지 않도록 가슴을 열고 보조 발로 밀지 마세요."
  },
  {
    "id": "home_kb_swing",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 양손 스윙",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "대둔근·햄스트링·코어·심폐 지구력",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "15회",
    "restSec": 60,
    "pairName": "레그컬 + 심폐 컨디셔닝",
    "prep": "발을 어깨너비보다 넓게 벌리고 양손으로 케틀벨 손잡이를 잡습니다.",
    "steps": [
      "힙힌지로 케틀벨을 허벅지 안쪽 뒤편으로 깊숙이 당겨 넣습니다(Backswing).",
      "둔근과 햄스트링을 폭발적으로 수축해 골반을 정면으로 튕겨 케틀벨을 가슴 높이까지 띄웁니다.",
      "낙하하는 중력을 받아 다시 가랑이 사이로 힌지하며 리드미컬하게 반복합니다."
    ],
    "breathing": "골반을 튕겨 올릴 때 짧고 강하게 내쉬고, 내려올 때 들이마십니다.",
    "tips": "팔 힘으로 들지 말고 엉덩이 탄력을 이용하며, 정점에서 허리가 과신전되지 않게 잠그세요."
  },
  {
    "id": "home_hanging_knee",
    "mode": "home",
    "category": "코어·마무리",
    "presets": [
      "all",
      "upper_core",
      "lower_core"
    ],
    "name": "치닝디핑 캡틴스 체어 니레이즈 (팔걸이 지지)",
    "equipment": "치닝디핑 (팔걸이·등받이)",
    "targetMuscle": "복직근 하부·장요근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 45,
    "pairName": "플랭크 (코어 집중)",
    "prep": "전완을 팔걸이 패드에 올리고 수직 손잡이를 잡은 채 등받이에 허리를 밀착합니다.",
    "steps": [
      "어깨를 아래로 내리고 아랫배 힘으로 골반을 말아 올리며 무릎을 가슴 높이까지 들어 올립니다.",
      "정점에서 1초 멈춘 뒤 허리가 등받이에서 뜨지 않게 통제하며 천천히 내립니다."
    ],
    "breathing": "무릎을 올릴 때 내쉬고, 내릴 때 들이마십니다.",
    "tips": "악력 부담 없이 하복부에만 집중하세요. 여유로우면 무릎을 펴 레그레이즈나 상단 바 행잉으로 올리세요."
  },
  {
    "id": "home_forearm_plank",
    "mode": "home",
    "category": "코어·마무리",
    "presets": [
      "all",
      "upper_core",
      "lower_core",
      "riding_recovery"
    ],
    "name": "포어암 플랭크",
    "equipment": "맨몸·매트",
    "targetMuscle": "복횡근(심부 코어)·복직근·어깨 안정근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "50초",
    "restSec": 45,
    "pairName": "플랭크 (매트 엘보우 플랭크)",
    "prep": "매트 위에서 팔꿈치를 어깨 수직 아래에 두고 발끝을 세워 머리부터 발뒤꿈치까지 일직선을 만듭니다.",
    "steps": [
      "팔꿈치로 바닥을 밀어 날개뼈가 모이지 않게 유지합니다.",
      "배꼽을 척추 쪽으로 당기고 엉덩이를 가볍게 조여 허리 꺾임을 막습니다.",
      "호흡을 멈추지 않고 50초간 흔들림 없이 코어 복압을 유지합니다."
    ],
    "breathing": "숨을 참지 말고 짧고 규칙적인 호흡을 이어갑니다.",
    "tips": "허리가 아래로 처지면 엉덩이를 살짝 높여 복부 긴장을 먼저 되찾으세요."
  },
  {
    "id": "home_deadbug",
    "mode": "home",
    "category": "코어·마무리",
    "presets": [
      "all",
      "upper_core",
      "lower_core",
      "riding_recovery"
    ],
    "name": "데드버그 (허리 밀착 코어)",
    "equipment": "맨몸·매트",
    "targetMuscle": "복횡근·복직근 하부·요추 안정화",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "좌우 각 8회",
    "restSec": 45,
    "pairName": "매트 코어 안정화",
    "prep": "매트에 천장을 보고 누워 양팔은 수직으로 뻗고, 무릎과 고관절을 90도로 들어 올립니다.",
    "steps": [
      "배꼽을 바닥으로 눌러 허리와 매트 사이 빈틈을 완전히 밀착합니다.",
      "허리가 뜨지 않는 범위에서 오른팔과 왼다리를 동시에 천천히 뻗습니다.",
      "복부 힘으로 시작 자세로 돌아온 뒤 반대쪽 팔다리를 교차하며 좌우 각 8회(총 16교차) 반복합니다."
    ],
    "breathing": "팔다리를 뻗을 때 길게 내쉬며 복압을 잠그고, 돌아올 때 들이마십니다.",
    "tips": "다리를 내릴 때 허리가 바닥에서 뜨면 다리 각도를 높여 가동범위를 줄이세요."
  },
  {
    "id": "home_hip_flexor_stretch",
    "mode": "home",
    "category": "웜업·이완",
    "presets": [
      "all",
      "warmup",
      "riding_recovery"
    ],
    "name": "장요근 스트레칭",
    "equipment": "맨몸·매트",
    "targetMuscle": "고관절 장요근·대퇴직근",
    "defaultWeightKg": null,
    "defaultSets": 2,
    "defaultReps": "좌우 각 30초",
    "restSec": 20,
    "pairName": "하체 쿨다운 스트레칭",
    "prep": "매트 위에서 한쪽 무릎을 바닥에 대고 앞다리는 90도로 세운 반무릎 런지 자세를 취합니다.",
    "steps": [
      "상체를 곧게 세우고 뒤쪽 엉덩이에 가볍게 힘을 줍니다.",
      "허리를 꺾지 않은 상태에서 골반 전체를 지그시 앞으로 이동합니다.",
      "뒤쪽 서혜부(고관절 앞쪽)가 늘어나는 느낌을 느끼며 30초간 유지 후 반대쪽을 진행합니다."
    ],
    "breathing": "길고 부드럽게 내쉬며 골반 앞쪽 긴장을 풀어줍니다.",
    "tips": "상체를 뒤로 젖히면 허리에 부담이 가므로 골반만 수평으로 앞으로 미세요."
  },
  {
    "id": "home_calf_stretch",
    "mode": "home",
    "category": "웜업·이완",
    "presets": [
      "all",
      "warmup",
      "riding_recovery"
    ],
    "name": "벽 종아리 스트레칭",
    "equipment": "맨몸·벽",
    "targetMuscle": "비복근·가자미근·아킬레스건",
    "defaultWeightKg": null,
    "defaultSets": 2,
    "defaultReps": "좌우 각 30초",
    "restSec": 20,
    "pairName": "하체 쿨다운 스트레칭",
    "prep": "벽 앞에 서서 양손을 벽에 대고 한쪽 발 앞꿈치를 벽면에 대며 뒤꿈치는 바닥에 붙입니다.",
    "steps": [
      "벽에 댄 앞쪽 무릎을 곧게 편 상태로 자세를 고정합니다.",
      "발뒤꿈치가 바닥에서 뜨지 않도록 유지하며 골반과 상체를 벽 쪽으로 기울입니다.",
      "종아리 뒤쪽이 팽팽하게 늘어나는 지점에서 30초간 유지 후 반대발을 진행합니다."
    ],
    "breathing": "일정하고 깊은 호흡을 유지하며 반동 없이 정적으로 늘립니다.",
    "tips": "무릎을 살짝 구부리면 깊은 가자미근까지 이완할 수 있습니다."
  },
  {
    "id": "home_side_bend",
    "mode": "home",
    "category": "코어·마무리",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "14kg 케틀벨 스탠딩 사이드 벤드",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "외복사근·내복사근·요방형근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 12회",
    "restSec": 45,
    "pairName": "코어 측면 안정화",
    "prep": "오른손으로 14kg 케틀벨을 쥐고 몸 옆에 내린 채 정면을 바라보고 섭니다.",
    "steps": [
      "골반이 빠지지 않게 고정한 상태에서 케틀벨을 든 쪽으로 상체를 천천히 기울입니다.",
      "반대쪽 옆구리 근육을 강하게 수축하는 힘으로 상체를 수직으로 세워 돌아옵니다."
    ],
    "breathing": "기울일 때 들이마시고, 세우며 내쉽니다.",
    "tips": "무릎을 굽히지 않고 서서 수행 가능하며 과도하게 깊게 꺾지 마세요."
  },
  {
    "id": "home_core_twist",
    "mode": "home",
    "category": "코어·마무리",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "14kg 케틀벨 스탠딩 코어 트위스트",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "외복사근·내복사근·복횡근·전면 삼각근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "15회",
    "restSec": 45,
    "pairName": "코어 회전 안정화",
    "prep": "양손으로 케틀벨 양옆 손잡이를 쥐고 명치 높이에서 몸통에서 한 뼘 띄워 듭니다.",
    "steps": [
      "복부와 둔근에 힘을 주어 골반을 정면으로 고정합니다.",
      "흉추만 오른쪽으로 45도 천천히 회전했다가 정면, 이어서 왼쪽 45도로 왕복합니다."
    ],
    "breathing": "몸통을 회전할 때 길게 내쉬고, 정면으로 돌아올 때 들이마십니다.",
    "tips": "하체가 따라 돌아가지 않게 골반을 고정하고 통제된 속도로 진행하세요."
  },
  {
    "id": "gym_leg_press",
    "mode": "gym",
    "category": "하체 머신",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "레그프레스",
    "equipment": "레그프레스 머신",
    "targetMuscle": "대퇴사두근·대둔근·슬근",
    "defaultWeightKg": 105,
    "defaultSets": 4,
    "defaultReps": "10회",
    "restSec": 90,
    "pairName": "14kg 케틀벨 고블릿 스쿼트",
    "prep": "등받이와 엉덩이를 시트에 완전히 밀착하고 발판을 어깨너비로 둡니다.",
    "steps": [
      "발판을 중앙에 맞추고 엉덩이를 시트에 밀착해 하단에서 시작합니다. (엉덩이 뜨지 않게)",
      "안전바를 풀고 발바닥 전체로 밀어내며 무릎을 95%까지만 펴고(소프트 락아웃), 3초간 버티며 90도로 통제 하강합니다."
    ],
    "breathing": "발판을 밀어낼 때 내쉬고, 통제하며 내릴 때 들이마십니다.",
    "tips": "상단에서 무릎을 100% 락아웃하지 말고 요추 밀착 상태를 유지하세요."
  },
  {
    "id": "gym_leg_ext",
    "mode": "gym",
    "category": "하체 머신",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "레그 익스텐션",
    "equipment": "레그 익스텐션 머신",
    "targetMuscle": "대퇴사두근(대퇴직근·내측광근 VMO)",
    "defaultWeightKg": 40,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 60,
    "pairName": "14kg 케틀벨 불가리안 스플릿 스쿼트",
    "prep": "무릎 회전축을 머신 축에 맞추고 발목 패드를 정강이 하단에 둡니다.",
    "steps": [
      "발끝을 몸쪽으로 당긴 상태에서 앞허벅지 힘으로 다리를 끝까지 들어 올립니다.",
      "상단 정점에서 1초 스퀴즈한 뒤 천천히 버티며 내립니다."
    ],
    "breathing": "다리를 들어 올릴 때 내쉬고, 내릴 때 들이마십니다.",
    "tips": "상체가 뒤로 들리지 않도록 손잡이를 꽉 잡고 내측광근 자극에 집중하세요."
  },
  {
    "id": "gym_leg_curl",
    "mode": "gym",
    "category": "하체 머신",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "레그컬 (시티드 타입)",
    "equipment": "시티드 레그컬 머신",
    "targetMuscle": "햄스트링 3두(후면 허벅지)",
    "defaultWeightKg": 37.5,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 60,
    "pairName": "14kg 케틀벨 킥스탠드 RDL",
    "prep": "등받이에 허리를 붙이고 앉아 무릎 위 허벅지 고정 패드를 단단히 내리며 발목 패드를 아킬레스건 뒤에 맞춥니다.",
    "steps": [
      "허벅지 패드로 골반을 고정하고 등받이에 등을 붙인 채 뒤꿈치를 의자 아래 방향으로 힘껏 굽힙니다.",
      "무릎이 최대로 굽혀진 정점에서 햄스트링을 1초간 강하게 쥐어짭니다.",
      "긴장을 유지하며 3초간 버티면서 천천히 다리를 앞으로 뻗습니다."
    ],
    "breathing": "아래로 감아 당길 때 내쉬고, 앞으로 뻗을 때 들이마십니다.",
    "tips": "당길 때 엉덩이가 시트에서 뜨거나 반동으로 패드를 튕기지 않도록 허벅지 패드를 단단히 고정하세요."
  },
  {
    "id": "gym_inner_thigh",
    "mode": "gym",
    "category": "하체 머신",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "인어 사이 (Inner Thigh)",
    "equipment": "인어 사이 머신",
    "targetMuscle": "고관절 내전근군·박근",
    "defaultWeightKg": 45,
    "defaultSets": 3,
    "defaultReps": "15회",
    "restSec": 60,
    "pairName": "케틀벨 스모 스쿼트 / 불가리안",
    "prep": "등받이에 허리를 붙이고 양쪽 무릎 안쪽 패드에 다리를 벌려 위치시킵니다.",
    "steps": [
      "허벅지 안쪽 근육 힘으로 양 무릎을 중앙으로 강하게 모아 조입니다.",
      "모은 상태에서 1~2초 스퀴즈한 뒤 통제하며 천천히 벌립니다."
    ],
    "breathing": "다리를 모을 때 내쉬고, 벌릴 때 들이마십니다.",
    "tips": "페달링 시 무릎 좌우 흔들림을 잡아주는 핵심 보조 운동입니다."
  },
  {
    "id": "gym_chest_press",
    "mode": "gym",
    "category": "상체 머신",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "시티드 체스트프레스",
    "equipment": "체스트프레스 머신",
    "targetMuscle": "대흉근 중·하부·전면 삼각근·삼두근",
    "defaultWeightKg": 45,
    "defaultSets": 4,
    "defaultReps": "10회",
    "restSec": 90,
    "pairName": "푸시업 바 딥 푸시업",
    "prep": "의자 높이를 손잡이가 가슴 중앙~유두 라인에 오도록 조절하고 풋레일로 안전하게 세팅합니다.",
    "steps": [
      "날개뼈를 뒤로 모으고(후인 하강) 가슴을 편 상태에서 앞으로 강하게 밀어냅니다.",
      "팔꿈치를 완전히 락아웃하지 않고 가슴 자극을 유지하며 천천히 돌아옵니다."
    ],
    "breathing": "앞으로 밀 때 내쉬고, 돌아올 때 들이마십니다.",
    "tips": "어깨가 앞으로 말려 나오지 않게 날개뼈를 등받이에 고정하세요."
  },
  {
    "id": "gym_bench_press",
    "mode": "gym",
    "category": "상체 머신",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "벤치프레스",
    "equipment": "바벨 벤치프레스 (20kg + 양쪽 각 10kg)",
    "targetMuscle": "대흉근 전체·전면 삼각근·삼두근",
    "defaultWeightKg": 40,
    "defaultSets": 4,
    "defaultReps": "10회",
    "restSec": 90,
    "pairName": "푸시업 바 딥 푸시업 / 케틀벨 플로어 프레스",
    "prep": "바벨(20kg) 양쪽에 10kg 원판씩 장착(총 40kg) 후 눈이 바 아래에 오도록 눕습니다.",
    "steps": [
      "어깨너비 1.5배로 바를 잡고 날개뼈를 후인 하강해 가슴을 아치형으로 띄웁니다.",
      "바를 명치~가슴 하단 라인으로 천천히 내린 뒤 발바닥으로 바닥을 밀며 수직으로 밀어 올립니다."
    ],
    "breathing": "바를 내릴 때 들이마시고, 밀어 올릴 때 내쉽니다.",
    "tips": "손목이 뒤로 꺾이지 않게 전완근과 수직을 유지하고 팔꿈치는 약 45~60도로 내리세요."
  },
  {
    "id": "gym_pec_deck",
    "mode": "gym",
    "category": "상체 머신",
    "presets": [
      "all",
      "upper_core",
      "riding_recovery"
    ],
    "name": "팩덱플라이 (정방향 · 가슴)",
    "equipment": "팩덱플라이 머신",
    "targetMuscle": "대흉근 내측·전면 삼각근",
    "defaultWeightKg": 30,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 60,
    "pairName": "클로즈 푸시업 / 딥 푸시업",
    "prep": "등받이에 등을 편히 붙이고 손잡이가 가슴 중앙 높이에 오도록 의자를 조절해 잡습니다.",
    "steps": [
      "팔꿈치를 살짝 굽힌 각도를 고정한 채 큰 호를 그리며 가슴 중앙으로 모아 1초 수축합니다.",
      "어깨선과 나란한 지점까지만 천천히 열어 가슴 이완을 유지합니다."
    ],
    "breathing": "가슴 앞으로 모을 때 내쉬고, 열며 돌아올 때 들이마십니다.",
    "tips": "승모근이 으쓱 올라가지 않게 어깨를 내리고 팔꿈치가 어깨선 뒤로 과하게 넘어가지 않게 통제하세요."
  },
  {
    "id": "gym_reverse_pec_deck",
    "mode": "gym",
    "category": "상체 머신",
    "presets": [
      "all",
      "upper_core",
      "riding_recovery"
    ],
    "name": "리버스 팩덱플라이 (역방향 · 후면어깨)",
    "equipment": "팩덱플라이 머신 (역방향)",
    "targetMuscle": "후면 삼각근(리어델트)·능형근·승모근 상부",
    "defaultWeightKg": 25,
    "defaultSets": 3,
    "defaultReps": "15회",
    "restSec": 60,
    "pairName": "프라운 Y-T-W / 인버티드 로우",
    "prep": "가슴을 등받이 패드에 대고 마주 보며 앉아 앞쪽 손잡이를 어깨 높이로 잡습니다.",
    "steps": [
      "팔꿈치를 살짝 편 채 양팔을 좌우 바깥쪽 뒤로 넓게 펼칩니다.",
      "팔이 몸통과 일직선이 된 정점에서 후면어깨·등 상부를 1초간 강하게 조입니다.",
      "반동 없이 후면어깨 긴장을 유지하며 천천히 정면으로 돌아옵니다."
    ],
    "breathing": "팔을 뒤로 벌려 조일 때 내쉬고, 정면으로 돌아올 때 들이마십니다.",
    "tips": "승모근이 올라가지 않게 어깨를 내리고 팔을 등 뒤로 너무 젖혀 허리가 꺾이지 않도록 주의하세요."
  },
  {
    "id": "gym_shoulder_press",
    "mode": "gym",
    "category": "상체 머신",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "숄더 프레스 머신",
    "equipment": "숄더 프레스 머신",
    "targetMuscle": "전면·측면 삼각근·상부 승모 안정화",
    "defaultWeightKg": 30,
    "defaultSets": 3,
    "defaultReps": "10회",
    "restSec": 90,
    "pairName": "파이크 푸시업 / 14kg 케틀벨 숄더 프레스",
    "prep": "손잡이가 귀~턱 높이에 오도록 의자를 조절하고 허리를 등받이에 밀착합니다.",
    "steps": [
      "전완근을 지면과 수직으로 유지한 채 손잡이를 머리 위로 밀어 올립니다.",
      "정점에서 팔꿈치를 살짝 남겨 긴장을 유지하고 귀 높이까지 천천히 내립니다."
    ],
    "breathing": "밀어 올릴 때 내쉬고, 내릴 때 들이마십니다.",
    "tips": "허리가 등받이에서 떨어지지 않게 복압을 잡고 승모근 개입을 줄이세요."
  },
  {
    "id": "gym_high_pulley",
    "mode": "gym",
    "category": "상체 머신",
    "presets": [
      "all",
      "upper_core",
      "lower_core"
    ],
    "name": "하이풀리 (랫풀다운)",
    "equipment": "하이풀리 머신",
    "targetMuscle": "광배근 상·외측·대원근·이두근",
    "defaultWeightKg": 47.5,
    "defaultSets": 3,
    "defaultReps": "10회",
    "restSec": 90,
    "pairName": "치닝디핑 풀업 / 친업",
    "prep": "허벅지 패드에 다리를 단단히 고정하고 어깨너비보다 약간 넓게 바를 잡습니다.",
    "steps": [
      "어깨를 먼저 아래로 끌어내려(견갑 하강) 광배근에 텐션을 겁니다.",
      "가슴을 살짝 들고 바를 쇄골 상단 방향으로 수직 견인한 뒤 천천히 이완합니다."
    ],
    "breathing": "바를 아래로 당길 때 내쉬고, 올라갈 때 들이마십니다.",
    "tips": "상체를 과도하게 뒤로 눕히지 말고 광배근이 늘어나는 범위를 끝까지 활용하세요."
  },
  {
    "id": "gym_long_pull",
    "mode": "gym",
    "category": "상체 머신",
    "presets": [
      "all",
      "upper_core",
      "lower_core",
      "riding_recovery"
    ],
    "name": "롱 풀 (시티드 로우)",
    "equipment": "롱 풀 머신",
    "targetMuscle": "능형근·중하부 승모근·광배근",
    "defaultWeightKg": 45,
    "defaultSets": 3,
    "defaultReps": "10회",
    "restSec": 90,
    "pairName": "14kg 케틀벨 원암 로우",
    "prep": "발판에 발을 대고 무릎을 살짝 굽힌 채 가슴을 펴고 그립을 잡습니다.",
    "steps": [
      "상체가 앞뒤로 흔들리지 않게 고정하고 팔꿈치를 뒤로 보내 그립을 배꼽 쪽으로 당깁니다.",
      "날개뼈를 등 중앙으로 1초 모아 굽은 등을 펴준 뒤 천천히 앞으로 보냅니다."
    ],
    "breathing": "배꼽 쪽으로 당길 때 내쉬고, 앞으로 이완할 때 들이마십니다.",
    "tips": "라이딩으로 말린 흉추와 굽은 등을 교정하는 데 가장 핵심적인 기구입니다."
  },
  {
    "id": "gym_arm_curl",
    "mode": "gym",
    "category": "상체 머신",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "암 컬 머신",
    "equipment": "암 컬 머신",
    "targetMuscle": "상완이두근·전완근",
    "defaultWeightKg": 25,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 60,
    "pairName": "14kg 케틀벨 양손 바이셉 컬",
    "prep": "겨드랑이를 패드 상단에 밀착하고 팔꿈치 회전축을 머신 축에 맞춥니다.",
    "steps": [
      "손목을 중립으로 유지하며 이두근 힘으로 손잡이를 어깨 쪽으로 말아 올립니다.",
      "정점에서 1초 수축 후 반동 없이 천천히 내립니다."
    ],
    "breathing": "들어 올릴 때 내쉬고, 내릴 때 들이마십니다.",
    "tips": "팔꿈치가 패드에서 떨어지지 않게 고정해 이두근을 완전 고립하세요."
  },
  {
    "id": "gym_plank",
    "mode": "gym",
    "category": "코어",
    "presets": [
      "all",
      "upper_core",
      "lower_core",
      "riding_recovery"
    ],
    "name": "매트 엘보우 플랭크",
    "equipment": "헬스장 매트",
    "targetMuscle": "복횡근·복직근·척추기립근·둔근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "50초",
    "restSec": 45,
    "pairName": "포어암 플랭크 / 푸시업 바 하이 플랭크",
    "prep": "팔꿈치를 어깨 아래에 두고 머리부터 발뒤꿈치까지 일직선으로 세팅합니다.",
    "steps": [
      "골반을 살짝 후방경사(꼬리뼈를 안으로 말기)하고 복부와 둔근에 힘을 잠급니다.",
      "호흡을 멈추지 않고 50~60초간 흔들림 없이 버팁니다."
    ],
    "breathing": "짧고 고르게 복압을 유지하며 호흡합니다.",
    "tips": "허리가 아래로 꺾이지 않도록 엉덩이와 복부 긴장을 끝까지 유지하세요."
  },
  {
    "id": "home_smr_suboccipital",
    "mode": "home",
    "presets": [
      "all",
      "warmup",
      "riding_recovery"
    ],
    "name": "폼롤러 후두하근 도리도리 이완",
    "equipment": "폼롤러",
    "targetMuscle": "후두하근·상부 승모근·경추 정렬",
    "defaultWeightKg": null,
    "defaultSets": 2,
    "defaultReps": "45초",
    "restSec": 20,
    "pairName": "스트레칭 존 매트 이완",
    "prep": "매트에 무릎을 세우고 누워 뒤통수 바로 아래 뼈와 목이 만나는 지점에 폼롤러를 가로로 받칩니다.",
    "steps": [
      "턱을 가볍게 몸 쪽으로 당겨 목 뒷면이 길어지게 만듭니다.",
      "머리를 좌우로 30도씩 천천히 도리도리 돌리며 후두하근을 지그시 압박합니다.",
      "뭉친 지점에서 3초간 정지해 호흡한 뒤 45초 동안 부드럽게 반복합니다."
    ],
    "breathing": "고개를 돌릴 때 길게 내쉬며 목과 어깨의 힘을 완전히 뺍니다.",
    "tips": "턱을 천장으로 치켜들거나 목을 빠르게 꺾지 않도록 아주 천천히 움직이세요.",
    "category": "웜업·이완"
  },
  {
    "id": "home_smr_chest_open",
    "mode": "home",
    "presets": [
      "all",
      "warmup",
      "riding_recovery"
    ],
    "name": "폼롤러 세로 눕기 가슴 열기",
    "equipment": "폼롤러",
    "targetMuscle": "소흉근·대흉근·전면 삼각근",
    "defaultWeightKg": null,
    "defaultSets": 2,
    "defaultReps": "45초",
    "restSec": 20,
    "pairName": "스트레칭 존 매트 이완",
    "prep": "폼롤러를 세로로 두고 끝부분에 엉덩이를 댄 뒤 척추와 머리 전체가 폼롤러 위에 놓이도록 눕습니다.",
    "steps": [
      "무릎을 세워 발바닥으로 균형을 잡고 허리가 과하게 뜨지 않게 복부에 가볍게 힘을 줍니다.",
      "양팔을 옆으로 벌린 뒤 팔꿈치를 90도로 접어 W자 형태로 바닥 쪽으로 내려놓습니다.",
      "중력에 맡겨 가슴 앞쪽과 어깨 전면이 시원하게 열리는 상태로 45초간 호흡합니다."
    ],
    "breathing": "코로 깊게 들이마시며 흉곽을 넓히고, 입으로 내쉬며 팔과 어깨를 바닥에 맡깁니다.",
    "tips": "어깨가 귀 쪽으로 으쓱 올라가지 않도록 날개뼈를 아래로 내려 유지하세요.",
    "category": "웜업·이완"
  },
  {
    "id": "home_smr_glute",
    "mode": "home",
    "presets": [
      "all",
      "warmup",
      "riding_recovery"
    ],
    "name": "폼롤러 4자 둔근·이상근 이완",
    "equipment": "폼롤러",
    "targetMuscle": "대둔근·이상근·고관절 외회전근",
    "defaultWeightKg": null,
    "defaultSets": 2,
    "defaultReps": "좌우 각 45초",
    "restSec": 20,
    "pairName": "스트레칭 존 매트 이완",
    "prep": "폼롤러 위에 앉아 양손을 뒤쪽 바닥에 짚고, 한쪽 발목을 반대쪽 무릎 위에 올려 4자 다리를 만듭니다.",
    "steps": [
      "다리를 올린 쪽 엉덩이로 체중을 살짝 기울여 이상근 부위에 롤러를 맞춥니다.",
      "위아래 5cm 정도의 짧은 폭으로 천천히 굴리며 뭉친 지점을 탐색합니다.",
      "자극이 큰 부위에서 잠시 멈춰 호흡을 내쉬며 45초간 풀어준 뒤 반대쪽을 진행합니다."
    ],
    "breathing": "통증 부위에서 숨을 참지 말고 길게 내쉬며 힘을 뺍니다.",
    "tips": "꼬리뼈나 요추를 직접 누르지 말고 엉덩이 바깥쪽 근육 부위에만 체중을 실으세요.",
    "category": "웜업·이완"
  },
  {
    "id": "home_smr_thoracic",
    "mode": "home",
    "presets": [
      "all",
      "warmup",
      "riding_recovery"
    ],
    "name": "폼롤러 흉추 신전 스트레칭",
    "equipment": "폼롤러",
    "targetMuscle": "흉추 신전근·광배근·어깨 가동성",
    "defaultWeightKg": null,
    "defaultSets": 2,
    "defaultReps": "45초",
    "restSec": 20,
    "pairName": "스트레칭 존 매트 이완",
    "prep": "폼롤러를 날개뼈 하단에 가로로 대고 엉덩이는 바닥에 붙인 채 무릎을 세우고 눕습니다.",
    "steps": [
      "엉덩이가 바닥에서 뜨지 않도록 고정하고, 머리 뒤로 깍지를 끼거나 팔을 앞으로 듭니다.",
      "숨을 내쉬며 등 상부(흉추)만 폼롤러 위로 부드럽게 뒤로 넘겨 가슴을 엽니다.",
      "양팔을 머리 위로 만세 자세(Y자)로 뻗어 2~3초 머문 뒤 천천히 돌아옵니다."
    ],
    "breathing": "등을 뒤로 젖혀 가슴을 열 때 길게 내쉬고, 돌아올 때 들이마십니다.",
    "tips": "허리(요추)에 폼롤러를 대거나 과도하게 꺾지 않도록 주의하세요.",
    "category": "웜업·이완"
  },
  {
    "id": "home_dead_hang",
    "mode": "home",
    "category": "웜업·이완",
    "presets": [
      "all",
      "warmup",
      "riding_recovery"
    ],
    "name": "치닝디핑 데드행 (척추 감압·악력)",
    "equipment": "치닝디핑",
    "targetMuscle": "척추 감압·광배근·전완 악력",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "30초",
    "restSec": 45,
    "pairName": "치닝디핑 스카풀라 풀업 (연계)",
    "prep": "치닝디핑 바를 어깨보다 약간 넓게 오버핸드 그립으로 단단히 잡습니다.",
    "steps": [
      "오버그립 준비: 어깨너비로 바를 잡고 발판에서 발을 뗄 준비를 합니다.",
      "완전 감압 매달리기: 발을 떼고 온몸의 힘을 빼 척추 마디마디가 길게 늘어나도록 수동 매달리기를 유지합니다.",
      "안전한 착지: 악력이 풀리기 전 양발을 발판에 먼저 안전하게 딛고 손을 놓습니다."
    ],
    "breathing": "매달린 상태에서 편안하고 깊은 심호흡을 일정하게 유지합니다.",
    "tips": "어깨를 으쓱 올려 귀와 붙이거나 발로 반동을 주지 말고, 중력에 몸을 자연스럽게 맡기세요."
  },
  {
    "id": "home_gyro_ball",
    "mode": "home",
    "category": "상체 당기기",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "윤마이 자이로볼 전완근·악력 강화",
    "equipment": "윤마이 자이로볼",
    "targetMuscle": "전완굴근·전완신근·손목 안정근",
    "defaultWeightKg": null,
    "defaultSets": 2,
    "defaultReps": "좌우 각 45초",
    "restSec": 45,
    "pairName": "14kg 케틀벨 양손 바이셉 컬",
    "prep": "화살표 방향으로 내부 로터를 감았다가 튕겨 회전을 시작합니다.",
    "steps": [
      "로터 스타트: 태엽을 끝까지 감은 뒤 손가락으로 튕겨 초기 회전력을 생성합니다.",
      "손목 원형 스냅: 손목을 부드럽게 시계 방향으로 돌려 자이로 회전 저항을 끌어올립니다.",
      "정점 부하 유지: 강한 원심력을 버티며 전완근 전체에 일정한 텐션을 45초간 유지합니다. (좌우 교대)"
    ],
    "breathing": "팔꿈치를 몸통에 고정한 채 일정한 리듬으로 호흡을 유지합니다.",
    "tips": "손목 스트랩을 반드시 착용하세요. 팔 전체를 크게 휘두르지 말고 손목 스냅을 유지하며, 종료 시 손으로 억지로 멈추지 않고 자연 감속시키세요."
  },
  {
    "id": "home_dips",
    "mode": "home",
    "category": "상체 밀기",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "치닝디핑 밴드 딥스",
    "equipment": "치닝디핑·어시스트 밴드",
    "targetMuscle": "하부 대흉근·삼두근·전면 삼각근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "8회",
    "restSec": 75,
    "pairName": "시티드 체스트프레스 (61kg)",
    "prep": "평행바 사이에 밴드를 걸고 무릎을 얹어 팔을 펴서 지지합니다.",
    "steps": [
      "밴드 서포트 셋업: 평행바를 단단히 잡고 밴드에 무릎을 걸어 상체를 띄웁니다.",
      "상체 경사 하강: 상체를 15~20도 앞으로 기울이며 팔꿈치가 90도가 될 때까지 내려갑니다.",
      "가슴·삼두 밀기: 손바닥으로 바를 강하게 밀어내며 팔꿈치를 펴 원위치로 올라옵니다."
    ],
    "breathing": "내려가며 천천히 들이마시고, 바를 밀어 올라올 때 힘차게 내쉽니다.",
    "tips": "어깨가 앞으로 말려 과도하게 깊이 내려가지 않도록 팔꿈치 90도 각도를 엄수하세요."
  },
  {
    "id": "home_decline_pushup",
    "mode": "home",
    "category": "상체 밀기",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "푸시업 바 디클라인 푸시업",
    "equipment": "푸시업 바",
    "targetMuscle": "상부 대흉근·전면 삼각근·삼두근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "10회",
    "restSec": 75,
    "pairName": "인클라인 벤치프레스",
    "prep": "푸시업 바를 바닥에 어깨너비로 두고 발을 의자나 침대 위에 올립니다.",
    "steps": [
      "발 높임 셋업: 발을 의자에 올리고 푸시업 바를 잡아 하이 플랭크 자세를 잡습니다.",
      "가슴 상단 하강: 머리부터 발끝까지 일직선을 유지하며 가슴 상단이 바 높이까지 깊게 내려갑니다.",
      "쇄골 방향 밀기: 쇄골 부위를 모으듯 바닥을 밀어 몸을 곧게 올려 원위치합니다."
    ],
    "breathing": "내려가며 들이마시고, 바를 강하게 밀어 올리며 내쉽니다.",
    "tips": "엉덩이가 아래로 처져 허리가 꺾이지 않도록 복부와 둔근을 단단히 조이세요."
  },
  {
    "id": "home_kb_triceps",
    "mode": "home",
    "category": "상체 밀기",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "14kg 케틀벨 오버헤드 트라이셉스",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "상완삼두근 장두·코어",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "10회",
    "restSec": 45,
    "pairName": "케이블 트라이셉스 푸시다운",
    "prep": "케틀벨 손잡이를 양손으로 단단히 쥐고 머리 위로 수직으로 뻗습니다.",
    "steps": [
      "오버헤드 셋업: 케틀벨을 양손으로 머리 위로 들고 팔꿈치를 귀 옆에 고정합니다.",
      "팔꿈치 굴곡 하강: 팔꿈치 각도를 모은 채 케틀벨을 뒤통수 뒤로 천천히 내립니다.",
      "수직 오버헤드 신전: 삼두근 힘으로 케틀벨을 수직 위로 밀어 정수리 위에서 1초 수축합니다."
    ],
    "breathing": "케틀벨을 내릴 때 들이마시고, 머리 위로 밀어 올릴 때 내쉽니다.",
    "tips": "팔꿈치가 양옆으로 벌어지거나 허리가 활처럼 뒤로 꺾이지 않도록 코어를 잠그세요."
  },
  {
    "id": "home_kb_glute_bridge",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core",
      "riding_recovery"
    ],
    "name": "14kg 케틀벨 글루트 브릿지",
    "equipment": "14kg 케틀벨·매트",
    "targetMuscle": "대둔근·햄스트링·골반 안정화",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "15회",
    "restSec": 45,
    "pairName": "레그프레스 (120kg)",
    "prep": "무릎을 세우고 누워 골반 접히는 부위에 케틀벨을 얹어 양손으로 잡습니다.",
    "steps": [
      "매트 브릿지 셋업: 누운 상태에서 발을 골반 너비로 두고 케틀벨을 안전하게 고정합니다.",
      "둔근 수축 리프트: 발뒤꿈치로 매트를 강하게 밀어 무릎~어깨가 일직선이 될 때까지 엉덩이를 듭니다.",
      "정점 조임 & 통제 복귀: 엉덩이를 2초간 쥐어짠 후 닿기 직전까지 천천히 내립니다."
    ],
    "breathing": "엉덩이를 들어 올릴 때 강하게 내쉬고, 바닥으로 내릴 때 들이마십니다.",
    "tips": "허리를 과도하게 꺾어 들지 말고 오직 둔근과 햄스트링 힘으로 골반을 밀어 올리세요."
  },
  {
    "id": "home_kb_suitcase_carry",
    "mode": "home",
    "category": "코어·마무리",
    "presets": [
      "all",
      "upper_core",
      "lower_core",
      "riding_recovery"
    ],
    "name": "14kg 케틀벨 수트케이스 제자리 행진",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "외복사근·요방형근·악력",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 40초",
    "restSec": 45,
    "pairName": "포어암 플랭크 & 데드버그",
    "prep": "한 손으로 케틀벨을 들고 상체가 기울지 않게 수직을 유지합니다.",
    "steps": [
      "수직 기립 셋업: 케틀벨을 가방 들듯 한 손으로 쥐고 반대편 옆구리와 복부에 강한 힘을 줍니다.",
      "교대 무릎 리프트: 상체 수직 균형을 유지한 채 한쪽 무릎씩 골반 높이까지 천천히 들어 올립니다.",
      "좌우 교대 스위치: 40초간 리듬을 맞춰 제자리 행진 후 반대 손으로 옮겨 반복합니다."
    ],
    "breathing": "무릎을 들어 올릴 때 짧게 내쉬며 복압을 유지하고 일정한 호흡을 유지합니다.",
    "tips": "케틀벨 무게에 상체가 옆으로 무너지거나 무릎을 낮게 끌지 않도록 똑바로 서세요."
  },
  {
    "id": "home_kb_sumo_deadlift",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core",
      "riding_recovery"
    ],
    "name": "14kg 케틀벨 스모 데드리프트",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "내전근·대둔근·햄스트링",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "15회",
    "restSec": 60,
    "pairName": "레그프레스 / 인어 사이",
    "prep": "양발을 어깨너비 1.5배 이상 넓게 벌리고 발끝을 35~45도 바깥쪽으로 열어 중앙에 케틀벨을 둡니다.",
    "steps": [
      "척추 중립을 유지한 채 엉덩이를 뒤로 빼며 무릎을 발끝 방향으로 열어 케틀벨 손잡이를 잡습니다.",
      "발바닥 전체로 바닥을 강하게 밀어내며 무릎과 고관절을 동시에 펴고 일어납니다.",
      "정점에서 대둔근과 허벅지 안쪽(내전근)을 수축한 뒤 힙 힌지로 천천히 내려놓습니다."
    ],
    "breathing": "내려가며 깊게 들이마시고, 바닥을 밀며 일어날 때 강하게 내쉽니다.",
    "tips": "무릎이 안쪽으로 모이지 않도록 발끝과 같은 방향을 유지하세요."
  },
  {
    "id": "home_kb_reverse_lunge",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 리버스 런지",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "대퇴사두근·대둔근·고관절 안정근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 10회",
    "restSec": 60,
    "pairName": "레그프레스 / 레그 익스텐션",
    "prep": "케틀벨을 가슴 앞(고블릿 그립)에 단단히 받쳐 들고 양발을 골반 너비로 섭니다.",
    "steps": [
      "한쪽 다리를 뒤로 길게 뻗으며 뒷무릎이 바닥에 닿기 직전까지 수직으로 앉습니다.",
      "앞발 뒤꿈치로 지면을 힘껏 눌러 앞쪽 대퇴사두와 둔근 힘으로 제자리로 돌아옵니다.",
      "좌우 각 10회씩 골반이 좌우로 흔들리지 않게 진행합니다."
    ],
    "breathing": "뒤로 앉을 때 들이마시고, 앞다리로 밀어 올라올 때 내쉽니다.",
    "tips": "무릎 전방 부담이 적어 스쿼트 대체로 적합하며, 앞무릎이 안쪽으로 쓰러지지 않게 유지하세요."
  },
  {
    "id": "home_kb_calf_raise",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core",
      "riding_recovery"
    ],
    "name": "14kg 케틀벨 스탠딩 카프 레이즈",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "비복근·가자미근(종아리)·발목 안정화",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "15회",
    "restSec": 45,
    "pairName": "종아리·아킬레스건 강화",
    "prep": "한 손으로 케틀벨을 들고 다른 손은 벽이나 치닝디핑 프레임을 가볍게 잡아 균형을 맞춥니다.",
    "steps": [
      "양발(또는 한 발)을 골반 너비로 두고 무릎을 곧게 편 상태를 유지합니다.",
      "엄지발가락 아래 볼 부분으로 바닥을 밀어 뒤꿈치를 최대한 높게 들어 1초 수축합니다.",
      "종아리 신전을 느끼며 2초간 천천히 뒤꿈치를 바닥 가까이 내립니다."
    ],
    "breathing": "뒤꿈치를 들어 올릴 때 내쉬고, 천천히 내릴 때 들이마십니다.",
    "tips": "반동으로 튕기지 말고 최고점에서 1초 정지해 종아리 수축을 극대화하세요."
  },
  {
    "id": "home_kb_clean_press",
    "mode": "home",
    "category": "상체 밀기·어깨",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "14kg 케틀벨 원암 클린 & 프레스",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "전면·측면 삼각근·삼두근·코어·둔근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 8회",
    "restSec": 60,
    "pairName": "숄더 프레스 머신",
    "prep": "발보다 반 발짝 앞 바닥에 케틀벨을 두고 한 손으로 잡아 힙 힌지 자세를 취합니다.",
    "steps": [
      "둔근·힙 스냅 탄력으로 케틀벨을 당기며 팔꿈치를 안으로 말아 랙 포지션(가슴 앞)으로 부드럽게 올립니다.",
      "복부와 엉덩이를 단단히 잠근 뒤 손바닥이 정면을 향하게 회전하며 머리 위로 프레스합니다.",
      "다시 랙 포지션을 거쳐 힙 힌지로 가랑이 사이를 지나며 다음 반복을 이어갑니다."
    ],
    "breathing": "랙으로 올릴 때 짧게 뱉고, 프레스 전 숨을 참고 코어를 잠근 뒤 정점에서 내쉽니다.",
    "tips": "클린 시 케틀벨이 손목을 때리지 않도록 팔을 뻗지 말고 몸 가까이 당겨 감아올리세요."
  },
  {
    "id": "home_pushup_scapula",
    "mode": "home",
    "category": "상체 밀기·어깨",
    "presets": [
      "all",
      "upper_core",
      "warmup"
    ],
    "name": "푸시업 바 스카풀라 푸시업",
    "equipment": "푸시업 바",
    "targetMuscle": "전거근·견갑 안정근·전면 삼각근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 45,
    "pairName": "견갑 전인·어깨 안정화",
    "prep": "푸시업 바를 어깨 수직 아래에 두고 팔꿈치를 완전히 편 하이 플랭크 자세를 취합니다.",
    "steps": [
      "팔꿈치를 전혀 구부리지 않은 상태에서 가슴만 아래로 내려 양 날개뼈를 가운데로 모읍니다(후인).",
      "푸시업 바를 강하게 아래로 밀어 등을 천장 쪽으로 살짝 둥글게 밀어 올립니다(전인).",
      "정점에서 겨드랑이 아래 전거근 수축을 1초 유지한 뒤 천천히 반복합니다."
    ],
    "breathing": "날개뼈를 모으며 내려갈 때 들이마시고, 강하게 밀어 올릴 때 내쉽니다.",
    "tips": "허리가 아래로 꺾이지 않도록 복부와 엉덩이 긴장을 유지하고 견갑골만 움직이세요."
  },
  {
    "id": "home_kb_upright_row",
    "mode": "home",
    "category": "상체 당기기",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "14kg 케틀벨 하이풀 (업라이트 로우)",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "측면 삼각근·상부 승모근·능형근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 45,
    "pairName": "측면 어깨·등 상부 당기기",
    "prep": "케틀벨 손잡이 양옆을 두 손으로 잡고 어깨너비로 바르게 서서 어깨를 아래로 내립니다.",
    "steps": [
      "코어 긴장을 유지한 채 팔꿈치가 손목보다 항상 위쪽에 오도록 옆·위 방향으로 당깁니다.",
      "어깨 충돌 방지를 위해 턱 밑까지 억지로 당기지 않고 가슴 상단(쇄골 아래) 높이까지만 끌어올립니다.",
      "측면 삼각근과 승모근 긴장을 유지하며 2초간 천천히 내려옵니다."
    ],
    "breathing": "당겨 올릴 때 내쉬고, 천천히 내릴 때 들이마십니다.",
    "tips": "어깨 충돌 증후군 예방을 위해 반드시 가슴 상단 높이까지만 당기고, 어깨를 귀 쪽으로 으쓱하지 마세요."
  },
  {
    "id": "home_inverted_row",
    "mode": "home",
    "category": "상체 당기기",
    "presets": [
      "all",
      "upper_core",
      "lower_core",
      "riding_recovery"
    ],
    "name": "치닝디핑 인버티드 로우",
    "equipment": "치닝디핑",
    "targetMuscle": "광배근·능형근·후면 삼각근·이두근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "8회",
    "restSec": 75,
    "pairName": "롱 풀 (시티드 로우)",
    "prep": "치닝디핑 딥스 손잡이(또는 낮은 바)를 오버그립으로 잡고 다리를 앞으로 뻗어 몸을 대각선 일직선으로 만듭니다.",
    "steps": [
      "복부와 엉덩이에 힘을 주어 머리부터 발뒤꿈치까지 처지지 않게 고정합니다.",
      "가슴을 바/손잡이 사이로 끌어당기며 양 날개뼈를 등 중앙으로 강하게 조입니다.",
      "정점에서 1초 정지한 뒤 2초간 통제하며 팔을 펴 내려옵니다."
    ],
    "breathing": "가슴을 당겨 올릴 때 내쉬고, 내려갈 때 들이마십니다.",
    "tips": "무릎을 굽혀 발을 당기면 난이도를 쉽게 조절할 수 있으며, 서서 허리를 숙이는 로우보다 요추 부담이 적습니다."
  },
  {
    "id": "home_side_plank",
    "mode": "home",
    "category": "코어·마무리",
    "presets": [
      "all",
      "upper_core",
      "lower_core",
      "riding_recovery"
    ],
    "name": "사이드 플랭크",
    "equipment": "맨몸·매트",
    "targetMuscle": "외복사근·요방형근·중둔근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "좌우 각 35초",
    "restSec": 45,
    "pairName": "측면 코어·골반 안정화",
    "prep": "옆으로 누워 한쪽 팔꿈치를 어깨 수직 아래 바닥에 대고 양발을 위아래로 포개거나 앞뒤로 둡니다.",
    "steps": [
      "발 옆면과 팔뚝으로 매트를 밀어내며 골반을 들어 머리-척추-발끝 일직선을 만듭니다.",
      "아래쪽 옆구리(외복사근)와 중둔근으로 골반이 아래로 처지지 않게 버팁니다.",
      "규칙적으로 호흡하며 좌우 각 35초씩 버팁니다."
    ],
    "breathing": "숨을 참지 말고 흉곽을 열어 일정하게 호흡합니다.",
    "tips": "엉덩이가 뒤로 빠지거나 어깨가 귀로 솟지 않도록 몸을 수직 평면에 세워 유지하세요."
  },
  {
    "id": "home_bird_dog",
    "mode": "home",
    "category": "코어·마무리",
    "presets": [
      "all",
      "upper_core",
      "lower_core",
      "riding_recovery"
    ],
    "name": "버드독 (척추 중립 코어)",
    "equipment": "맨몸·매트",
    "targetMuscle": "척추기립근·복횡근·대둔근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "좌우 각 10회",
    "restSec": 45,
    "pairName": "요추 중립 코어 재활",
    "prep": "매트 위 네발기기 자세(어깨 아래 손목, 골반 아래 무릎)를 잡고 복압을 가볍게 채웁니다.",
    "steps": [
      "허리가 꺾이거나 골반이 한쪽으로 기울지 않도록 고정합니다.",
      "오른팔을 귀 옆으로, 왼쪽 다리를 뒤로 수평이 되게 천천히 뻗어 2초간 정지합니다.",
      "제자리로 돌아온 뒤 반대쪽 팔다리를 교차로 뻗으며 좌우 각 10회 진행합니다."
    ],
    "breathing": "팔다리를 뻗고 멈출 때 내쉬며 복압을 유지하고, 돌아올 때 들이마십니다.",
    "tips": "다리를 높이 차올리면 허리가 꺾이므로 발뒤꿈치를 뒤쪽 벽으로 민다는 느낌으로 수평까지만 뻗으세요."
  },
  {
    "id": "home_smr_quad_itb",
    "mode": "home",
    "category": "웜업·이완",
    "presets": [
      "all",
      "warmup",
      "riding_recovery"
    ],
    "name": "폼롤러 앞허벅지·장경인대 이완",
    "equipment": "폼롤러",
    "targetMuscle": "대퇴사두근·외측광근·장경인대",
    "defaultWeightKg": null,
    "defaultSets": 2,
    "defaultReps": "좌우 각 45초",
    "restSec": 20,
    "pairName": "라이딩 후 허벅지 근막 이완",
    "prep": "플랭크 자세처럼 팔꿈치를 바닥에 대고 엎드려 한쪽 허벅지 앞·바깥쪽 아래에 폼롤러를 가로로 둡니다.",
    "steps": [
      "반대쪽 발을 바닥에 지지해 체중 압력을 조절하며 앞허벅지(대퇴사두근)를 위아래로 천천히 굴립니다.",
      "몸을 30도 옆으로 살짝 틀어 외측광근·장경인대 부위를 부드럽게 지그시 풀어줍니다.",
      "무릎 뼈와 고관절 뼈 바로 위는 피하고 좌우 각 45초씩 진행합니다."
    ],
    "breathing": "자극이 큰 지점에서 숨을 멈추지 말고 길게 내쉬며 허벅지 힘을 뺍니다.",
    "tips": "옆허벅지 통증이 너무 심하면 반대 다리로 체중을 많이 분산시켜 부드럽게 굴리세요."
  },
  {
    "id": "home_kb_step_up",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 스텝업",
    "equipment": "14kg 케틀벨·의자/스텝",
    "targetMuscle": "대퇴사두근·대둔근·고관절 안정근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 10회",
    "restSec": 60,
    "pairName": "레그프레스 (편측 대퇴사두·둔근)",
    "prep": "케틀벨을 가슴 앞(고블릿 그립)에 바짝 안고 튼튼한 의자나 스텝박스 위에 한쪽 발 전체를 단단히 올립니다.",
    "steps": [
      "뒷발로 바닥을 차오르지 말고 앞발 뒤꿈치로 박스를 강하게 밀며 수직으로 일어섭니다.",
      "정점에서 대퇴사두와 둔근에 힘을 주며 중심을 1초 잡습니다.",
      "앞무릎이 안쪽으로 흔들리지 않게 통제하며 2초간 천천히 뒷발을 바닥으로 내려놓습니다."
    ],
    "breathing": "박스를 밀어 올라설 때 내쉬고, 천천히 내려올 때 들이마십니다.",
    "tips": "자전거 페달링 다운스트로크와 동일한 수직 추진 궤적이므로 앞다리 힘으로만 올라서는 데 집중하세요."
  },
  {
    "id": "home_kb_lateral_lunge",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 사이드 런지",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "내전근·중둔근·대퇴사두근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 10회",
    "restSec": 60,
    "pairName": "인어 사이 / 레그프레스",
    "prep": "케틀벨을 가슴 앞에 단단히 안고 양발을 골반 너비로 벌려 바르게 섭니다.",
    "steps": [
      "한쪽 다리를 옆으로 넓게 디디며 엉덩이를 뒤로 빼고 반대쪽 다리는 곧게 펴 내전근을 늘립니다.",
      "양 발끝은 정면을 유지하고 구부린 무릎이 발끝 방향을 향하도록 깊게 앉습니다.",
      "구부린 쪽 발바닥 전체로 지면을 강하게 밀어내며 한 번에 시작 자세로 복귀합니다."
    ],
    "breathing": "옆으로 앉으며 들이마시고, 바닥을 밀어 복귀할 때 내쉽니다.",
    "tips": "상체가 앞으로 무너지거나 뻗은 쪽 발바닥 바깥쪽이 바닥에서 들리지 않게 유지하세요."
  },
  {
    "id": "home_kb_curtsy_lunge",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 커시 런지",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "중둔근·대둔근 측면·대퇴사두근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 10회",
    "restSec": 60,
    "pairName": "중둔근 안정화·무릎 정렬",
    "prep": "케틀벨을 가슴 앞에 바짝 붙이고 골반과 가슴을 정면으로 정렬해 섭니다.",
    "steps": [
      "한 다리를 반대쪽 다리 뒤 사선 방향으로 길게 교차해 내리며 앞쪽 엉덩이 바깥쪽을 늘립니다.",
      "뒷무릎이 바닥 직전까지 내려갈 때도 골반은 끝까지 정면을 유지합니다.",
      "앞발 뒤꿈치로 지면을 강하게 밀며 엉덩이 측면 힘으로 안정적으로 일어섭니다."
    ],
    "breathing": "사선으로 내려갈 때 들이마시고, 앞발로 밀어 올라올 때 내쉽니다.",
    "tips": "앞무릎이 지나치게 안쪽으로 비틀리지 않게 체중을 앞발 뒤꿈치에 실어주세요."
  },
  {
    "id": "home_kb_cossack_squat",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 코삭 스쿼트",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "내전근·대둔근·고관절 가동성",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 8회",
    "restSec": 60,
    "pairName": "인어 사이 + 고관절 모빌리티",
    "prep": "케틀벨을 가슴 앞에 들고 어깨너비 2배 가까이 넓게 서서 발끝을 살짝 바깥으로 둡니다.",
    "steps": [
      "한쪽으로 체중을 옮겨 깊게 앉으며 반대쪽 다리는 곧게 펴 발끝을 천장으로 세웁니다.",
      "앉는 쪽 뒤꿈치가 바닥에 완전히 닿도록 유지하고 가슴을 곧게 세웁니다.",
      "앉은 쪽 발바닥 전체로 지면을 밀어 중앙으로 복귀한 뒤 반대쪽을 진행합니다."
    ],
    "breathing": "깊게 내려갈 때 들이마시고, 밀어 일어날 때 내쉽니다.",
    "tips": "뒤꿈치가 들리거나 허리가 심하게 말리지 않는 가동범위 내에서 깊이를 점차 늘려가세요."
  },
  {
    "id": "home_kb_single_rdl",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 싱글레그 RDL",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "햄스트링·대둔근·중둔근·밸런스",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 8회",
    "restSec": 60,
    "pairName": "레그컬 (편측 햄스트링·밸런스)",
    "prep": "지지하는 발의 반대쪽 손에 케틀벨을 들고 지지발 무릎을 살짝 굽혀 외발 중심을 잡습니다.",
    "steps": [
      "등을 평평하게 편 채 엉덩이를 뒤로 빼며 반대쪽 다리를 뒤로 곧게 뻗어 몸을 T자로 만듭니다.",
      "케틀벨을 정강이 가까이 수직으로 내리며 지지발 햄스트링이 팽팽히 늘어나는 것을 느낍니다.",
      "지지발 뒤꿈치와 둔근 힘으로 골반을 앞으로 밀며 매끄럽게 기립합니다."
    ],
    "breathing": "상체를 숙이며 들이마시고, 둔근을 조여 일어설 때 내쉽니다.",
    "tips": "들어 올린 쪽 골반이 옆으로 열리지 않도록 바닥과 수평을 유지하는 것이 핵심입니다."
  },
  {
    "id": "home_kb_stiff_rdl",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 양발 루마니안 데드리프트",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "햄스트링·대둔근·척추기립근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "15회",
    "restSec": 60,
    "pairName": "레그컬 (후면 사슬 집중)",
    "prep": "양발을 골반 너비로 벌리고 두 손으로 케틀벨 핸들을 잡아 허벅지 앞에 둡니다.",
    "steps": [
      "무릎 각도를 15도 내외로 고정한 채 엉덩이를 뒤로 쭉 빼며 케틀벨을 정강이 중간까지 내립니다.",
      "케틀벨이 허벅지와 정강이를 스치듯 수직으로 이동하며 햄스트링 신장을 느낍니다.",
      "둔근을 강하게 조이며 골반을 앞으로 밀어 바르게 일어섭니다."
    ],
    "breathing": "힙 힌지로 내릴 때 들이마시고, 일어설 때 내쉽니다.",
    "tips": "무게를 더 내리려고 허리를 둥글게 말거나 정점에서 허리를 뒤로 꺾지 않도록 주의하세요."
  },
  {
    "id": "home_kb_squat_15",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 1.5 고블릿 스쿼트",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "대퇴사두근·대둔근·근지구력",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "10회",
    "restSec": 75,
    "pairName": "레그프레스 / 업힐 지구력",
    "prep": "발을 어깨너비보다 넓게 벌리고 케틀벨을 가슴 앞에 바짝 안아 고블릿 자세를 잡습니다.",
    "steps": [
      "엉덩이를 뒤로 빼며 허벅지가 지면과 평행 이하가 될 때까지 3초간 깊게 내려갑니다.",
      "최저점에서 절반(약 45도)만 펴 올라왔다가 반동 없이 다시 최저점으로 깊게 앉습니다.",
      "발바닥 전체로 지면을 밀어 완전히 일어서며 1회를 마무리합니다."
    ],
    "breathing": "내려갈 때 들이마시고 0.5 펄스 구간은 복압을 유지한 뒤 완전 기립 시 내쉽니다.",
    "tips": "14kg 고정 중량으로 대퇴사두근 긴장 시간(TUT)을 극대화하는 종목이므로 튕기지 말고 통제하세요."
  },
  {
    "id": "home_wall_sit",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 월 싯",
    "equipment": "벽·14kg 케틀벨",
    "targetMuscle": "대퇴사두근 등척성 지구력·슬개건",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "45초",
    "restSec": 60,
    "pairName": "레그 익스텐션 (등척성 지구력)",
    "prep": "등과 후두부를 벽에 기대고 발을 앞으로 한 보 내디뎌 무릎과 고관절이 90도가 되게 앉습니다.",
    "steps": [
      "정강이를 바닥과 수직으로 정렬하고 14kg 케틀벨을 양손으로 잡아 허벅지 위쪽에 올립니다.",
      "허리를 벽에 밀착한 채 대퇴사두근 힘으로 목표 시간 동안 버팁니다.",
      "완료 후 발바닥으로 바닥을 밀며 벽을 타고 천천히 올라옵니다."
    ],
    "breathing": "숨을 참지 말고 45초 내내 일정하고 규칙적인 호흡을 유지하세요.",
    "tips": "무릎 움직임이 없어 층간소음과 관절 충격이 적으면서 업힐 버티기 지구력 향상에 탁월합니다."
  },
  {
    "id": "home_kb_single_calf_raise",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core",
      "riding_recovery"
    ],
    "name": "14kg 케틀벨 싱글레그 카프 레이즈",
    "equipment": "14kg 케틀벨·벽",
    "targetMuscle": "비복근·가자미근·발목 안정성",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 각 15회",
    "restSec": 45,
    "pairName": "편측 종아리·발목 강성 강화",
    "prep": "운동하는 쪽 손에 케틀벨을 들고 반대쪽 손으로 벽이나 치닝디핑 프레임을 가볍게 짚어 한 발로 섭니다.",
    "steps": [
      "지지발 무릎을 곧게 편 채 엄지·검지 발볼로 지면을 밀어 뒤꿈치를 최고점까지 들어 올립니다.",
      "최고점에서 종아리를 1초 강하게 수축하며 정지합니다.",
      "근육 긴장을 유지하며 2초간 천천히 뒤꿈치를 바닥에 내립니다."
    ],
    "breathing": "뒤꿈치를 들며 내쉬고, 천천히 내리며 들이마십니다.",
    "tips": "아킬레스건 반동으로 튕기지 말고 발목이 바깥쪽으로 꺾이지 않게 주의하세요."
  },
  {
    "id": "home_prone_ytw",
    "mode": "home",
    "category": "상체 당기기",
    "presets": [
      "all",
      "upper_core",
      "warmup",
      "riding_recovery"
    ],
    "name": "맨몸 프라운 Y-T-W (후면어깨·거북목 교정)",
    "equipment": "맨몸·매트",
    "targetMuscle": "후면 삼각근·하부 승모근·능형근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "10회",
    "restSec": 45,
    "pairName": "페이스풀 / 리어 델트 머신",
    "prep": "매트에 엎드려 이마를 바닥(또는 얇은 수건)에 가볍게 대고 목 긴장을 풉니다.",
    "steps": [
      "양팔을 앞으로 45도 대각선 Y자로 뻗어 엄지를 천장 방향으로 들며 등 상부를 조입니다.",
      "양팔을 옆으로 수평(T자)으로 벌려 날개뼈 사이를 부드럽게 모읍니다.",
      "팔꿈치를 굽혀 옆구리 쪽(W자)으로 당겨 하부 승모근을 1초 수축한 뒤 내립니다."
    ],
    "breathing": "팔을 들어 올리고 당길 때마다 숨을 길게 내쉽니다.",
    "tips": "허리를 젖히거나 어깨가 귀 쪽으로 솟지 않도록 날개뼈 하강에 집중하세요."
  },
  {
    "id": "home_negative_pullup",
    "mode": "home",
    "category": "상체 당기기",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "치닝디핑 네거티브 풀업 (4초 버티기)",
    "equipment": "치닝디핑",
    "targetMuscle": "광배근·대원근·이두근·전완악력",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "4회",
    "restSec": 90,
    "pairName": "하이풀리 천천히 풀기 (랫풀 네거티브)",
    "prep": "치닝디핑 발판이나 스텝을 밟고 올라가 오버그립으로 상단 바를 잡습니다.",
    "steps": [
      "가볍게 발로 차고 올라가 턱이 바 위쪽에 위치하도록 상단 수축 자세를 잡습니다.",
      "팔과 광배근 힘으로 체중을 버티며 4초를 세면서 아주 천천히 내려옵니다.",
      "팔이 거의 다 펴진 지점(95%)에서 잠깐 버틴 뒤 발판에 내려와 호흡을 고릅니다."
    ],
    "breathing": "내려오며 버티는 동안 숨을 참지 말고 4초에 걸쳐 천천히 내쉽니다.",
    "tips": "밴드 없이 풀업 횟수를 늘리는 가장 확실한 편심성(버티기) 훈련입니다."
  },
  {
    "id": "home_kb_pullover",
    "mode": "home",
    "category": "상체 당기기",
    "presets": [
      "all",
      "upper_core",
      "riding_recovery"
    ],
    "name": "14kg 케틀벨 풀오버 (광배·흉곽 확장)",
    "equipment": "14kg 케틀벨·매트",
    "targetMuscle": "광배근·전거근·대흉근 하부·코어",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 60,
    "pairName": "하이풀리 스트레이트 암 풀다운",
    "prep": "매트에 무릎을 세워 누워 허리를 바닥에 밀착하고 양손으로 14kg 케틀벨 뿔·몸통을 감싸 가슴 위로 세웁니다.",
    "steps": [
      "팔꿈치를 15도 살짝 굽힌 상태로 고정하고 복압을 단단히 잡습니다.",
      "허리가 뜨지 않는 범위까지 머리 뒤쪽으로 큰 호를 그리며 천천히 내립니다.",
      "광배근과 전거근 탄력을 느끼며 가슴 위 수직 위치로 당겨 올립니다."
    ],
    "breathing": "머리 뒤로 내리며 들이마시고, 가슴 위로 당겨 올리며 내쉽니다.",
    "tips": "케틀벨을 내릴 때 갈비뼈가 들리고 허리가 뜨면 범위를 조금 줄여 진행하세요."
  },
  {
    "id": "home_kb_skull_crusher",
    "mode": "home",
    "category": "상체 밀기",
    "presets": [
      "all",
      "upper_core"
    ],
    "name": "14kg 케틀벨 라잉 스컬크러셔",
    "equipment": "14kg 케틀벨·매트",
    "targetMuscle": "상완삼두근 (장두·외측두)",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 60,
    "pairName": "케이블 푸시다운 / 체스트프레스",
    "prep": "매트에 무릎을 세워 누워 양손으로 14kg 케틀벨 뿔 양옆을 잡고 어깨 위 수직으로 들어 올립니다.",
    "steps": [
      "위팔(상완)을 바닥과 수직으로 고정해 앞뒤로 흔들리지 않게 잠급니다.",
      "팔꿈치만 천천히 굽혀 케틀벨이 이마 뒤 머리맡 쪽으로 내려오게 합니다.",
      "삼두근 신장을 느낀 뒤 반동 없이 팔꿈치를 펴 시작 위치로 밀어 올립니다."
    ],
    "breathing": "내릴 때 들이마시고, 삼두 힘으로 밀어 올릴 때 내쉽니다.",
    "tips": "팔꿈치가 바깥으로 크게 벌어지지 않도록 어깨너비 안쪽 궤적을 유지하세요."
  },
  {
    "id": "home_hollow_hold",
    "mode": "home",
    "category": "코어·마무리",
    "presets": [
      "all",
      "upper_core",
      "lower_core"
    ],
    "name": "맨몸 할로우 바디 홀드 (척추 밀착 코어)",
    "equipment": "맨몸·매트",
    "targetMuscle": "복직근 하부·복횡근·코어 심부",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "30초",
    "restSec": 45,
    "pairName": "플랭크 60초 정적 홀드",
    "prep": "매트에 똑바로 누워 허리(요추) 아래 빈 틈이 전혀 없도록 배꼽을 척추 쪽으로 당겨 바닥을 누릅니다.",
    "steps": [
      "허리를 매트에 꾹 붙인 상태에서 날개뼈가 살짝 뜰 정도로 상체를 말고 두 팔을 귀 옆 뒤로 뻗습니다.",
      "두 다리를 모아 곧게 편 뒤 바닥에서 20~30도 높이로 띄워 바나나 모양 긴장을 유지합니다.",
      "허리가 뜨려는 순간이 오면 다리를 살짝 높이거나 무릎을 약간 굽혀 요추 밀착을 지킵니다."
    ],
    "breathing": "복압이 풀리지 않게 얕고 일정한 호흡을 30초 동안 이어갑니다.",
    "tips": "층간소음 0%, 데드버그 다음 단계의 최고 효율 전신 심부 코어 운동입니다."
  },
  {
    "id": "home_dip_l_sit",
    "mode": "home",
    "category": "코어·마무리",
    "presets": [
      "all",
      "upper_core",
      "lower_core"
    ],
    "name": "치닝디핑 캡틴스 체어 턱 L-싯 홀드",
    "equipment": "치닝디핑 (팔걸이·등받이)",
    "targetMuscle": "하복부·장요근·코어",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "20초",
    "restSec": 60,
    "pairName": "캡틴스 체어 니레이즈 / 플랭크 60초",
    "prep": "팔걸이 패드에 전완을 얹고 수직 손잡이를 쥔 채 등받이에 허리를 밀착합니다.",
    "steps": [
      "어깨가 귀 가까이 솟지 않게 팔꿈치로 패드를 아래로 지긋이 눌러 지지합니다.",
      "하복부 힘으로 무릎을 가슴 쪽으로 끌어당겨 정지(여유로우면 다리를 앞으로 펴 수평 L-싯)합니다.",
      "반동 없이 등받이 밀착을 유지하며 목표 시간 동안 버팁니다."
    ],
    "breathing": "복부를 단단히 조인 채 짧고 고르게 호흡합니다.",
    "tips": "손목·어깨 부담을 줄여 하복부 고립에 유리합니다. 상급자는 딥스 바 직립 지지로 수행해도 됩니다."
  },
  {
    "id": "home_hip_90_90",
    "mode": "home",
    "category": "웜업·이완",
    "presets": [
      "all",
      "warmup",
      "lower_core",
      "riding_recovery"
    ],
    "name": "맨몸 90/90 고관절 스위치 (가동성)",
    "equipment": "맨몸·매트",
    "targetMuscle": "고관절 내·외회전·중둔근·이상근",
    "defaultWeightKg": null,
    "defaultSets": 2,
    "defaultReps": "좌우 각 8회",
    "restSec": 20,
    "pairName": "스트레칭 존 고관절 회전 이완",
    "prep": "매트에 앉아 양 무릎을 어깨너비보다 넓게 세우고 발바닥을 바닥에 둡니다.",
    "steps": [
      "양 무릎을 오른쪽 바닥 방향으로 90/90 각도로 눕히고 척추를 세워 1초 지그시 눌러줍니다.",
      "발뒤꿈치를 바닥 축으로 고정한 채 양 무릎을 천천히 중앙으로 들어 올립니다.",
      "반대쪽 왼쪽 바닥 방향으로 눕혀 고관절 내·외회전을 번갈아 풀어줍니다."
    ],
    "breathing": "무릎을 반대편으로 눕혀 내려놓을 때마다 길게 내쉽니다.",
    "tips": "손으로 뒤 바닥을 살짝 짚어 허리를 곧게 세운 채 진행하면 골반이 훨씬 안전하게 열립니다."
  },
  {
    "id": "home_downdog_calf",
    "mode": "home",
    "category": "웜업·이완",
    "presets": [
      "all",
      "warmup",
      "riding_recovery"
    ],
    "name": "맨몸 다운독 카프·햄스트링 펌프",
    "equipment": "맨몸·매트",
    "targetMuscle": "비복근·가자미근·햄스트링·흉추",
    "defaultWeightKg": null,
    "defaultSets": 2,
    "defaultReps": "좌우 각 10회",
    "restSec": 20,
    "pairName": "스트레칭 존 하체 후면 이완",
    "prep": "매트에 푸시업 자세로 엎드렸다가 엉덩이를 천장 쪽으로 높게 밀어 올려 역 V자(다운독)를 만듭니다.",
    "steps": [
      "오른쪽 무릎을 가볍게 굽히며 왼쪽 발뒤꿈치를 바닥에 깊게 눌러 종아리와 햄스트링을 늘립니다.",
      "1초 지그시 누른 뒤 발을 교차해 왼쪽 무릎을 굽히고 오른쪽 발뒤꿈치를 바닥에 누릅니다.",
      "제자리 페달을 밟듯 좌우를 부드럽게 번갈아 펌핑하며 등(흉추)도 함께 폅니다."
    ],
    "breathing": "뒤꿈치를 바닥으로 누를 때마다 편하게 숨을 내쉽니다.",
    "tips": "벽 밀기 종아리 스트레칭이 불편할 때 흉추·햄스트링·종아리를 한 번에 부드럽게 풀어주는 대체 동작입니다."
  },
  {
    "id": "home_kb_front_rack_squat",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 편측 프론트 랙 스쿼트",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "대퇴사두근·대둔근·항회전 코어",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 8회",
    "restSec": 75,
    "pairName": "레그프레스 / 편측 코어 안정 스쿼트",
    "prep": "한쪽 팔을 굽혀 케틀벨을 쇄골·어깨 앞 랙 포지션에 밀착하고 반대팔은 옆으로 뻗어 균형을 잡습니다.",
    "steps": [
      "상체가 한쪽으로 기울지 않게 복압을 꽉 조이며 허벅지가 바닥과 평행 이하가 될 때까지 깊게 앉습니다.",
      "양발 뒤꿈치로 지면을 강하게 밀며 코어 항회전 긴장을 유지한 채 수직으로 기립합니다."
    ],
    "breathing": "하강 시 들이마시고, 뒤꿈치로 지면을 밀어 기립할 때 내쉽니다.",
    "tips": "무게가 한쪽에 실려도 척추와 골반이 좌우로 틀어지지 않도록 복근과 반대측 둔근을 단단히 고정하세요."
  },
  {
    "id": "home_kb_pause_goblet_squat",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 3초 정지 고블릿 스쿼트",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "대퇴사두근·대둔근·무반동 순수 근력",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "10회",
    "restSec": 75,
    "pairName": "레그프레스 / 무반동 업힐 토크",
    "prep": "발을 어깨보다 넓게 벌리고 케틀벨을 가슴 앞에 바짝 붙인 고블릿 자세로 섭니다.",
    "steps": [
      "허벅지가 바닥과 수평 아래로 내려간 최저점에서 탄성 반동 없이 3초간 완전히 정지해 긴장을 유지합니다.",
      "발바닥 전체로 지면을 폭발적으로 밀어 올리며 둔근을 조여 기립합니다."
    ],
    "breathing": "하강 시 들이마시고 3초 정지 동안 복압을 유지한 뒤 폭발적으로 일어날 때 내쉽니다.",
    "tips": "최하단 3초 정지 동안 근육 긴장을 풀고 주저앉지 않도록 엉덩이와 허벅지 텐션을 끝까지 유지하세요."
  },
  {
    "id": "home_kb_b_stance_squat",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 B-스탠스 스쿼트 (80:20)",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "앞다리 대퇴사두근·대둔근·편측 집중",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 10회",
    "restSec": 75,
    "pairName": "원레그 레그프레스 / 편측 페달 파워",
    "prep": "주동 다리를 앞에 두고 반대발은 반 발짝 뒤에서 발끝만 살짝 지면에 대 20% 이하만 지지합니다.",
    "steps": [
      "체중의 80% 이상을 앞다리에 실은 채 엉덩이를 뒤로 빼며 깊게 스쿼트합니다.",
      "뒷발로 밀지 않고 오직 앞다리 대퇴사두와 둔근 힘으로 앞발 뒤꿈치를 눌러 수직 기립합니다."
    ],
    "breathing": "내려갈 때 들이마시고, 앞다리 힘으로 수직 기립하며 내쉽니다.",
    "tips": "뒷발은 넘어지지 않을 정도의 균형 보조로만 사용하고 모든 부하를 앞다리에 집중시키세요."
  },
  {
    "id": "home_kb_split_squat",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 딥 스플릿 스쿼트",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "대퇴사두근·대둔근·고관절 가동성",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 10회",
    "restSec": 75,
    "pairName": "레그프레스 / 장거리 라이딩 근지구력",
    "prep": "한 다리를 앞으로, 반대 다리를 뒤로 넓게 벌려 고정하고 케틀벨을 가슴 앞에 단단히 잡습니다.",
    "steps": [
      "상체를 곧게 세운 채 뒷무릎이 바닥에 닿기 직전까지 수직으로 깊게 하강합니다.",
      "발 위치를 옮기지 않고 앞발 뒤꿈치로 지면을 강하게 눌러 앞다리 풀 익스텐션까지 일어납니다."
    ],
    "breathing": "깊게 내려갈 때 들이마시고, 앞다리를 펴며 일어설 때 내쉽니다.",
    "tips": "발을 고정해 흔들림을 줄인 만큼 앞무릎과 엉덩이를 최대로 깊게 굽혀 큰 가동범위를 확보하세요."
  },
  {
    "id": "home_kb_forward_lunge",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 포워드 런지",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "대퇴사두근·대둔근·전방 감속 근력",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 8회",
    "restSec": 75,
    "pairName": "레그프레스 / 대퇴사두 브레이킹",
    "prep": "케틀벨을 가슴 앞에 단단히 안고 발을 골반 너비로 벌려 바르게 섭니다.",
    "steps": [
      "한 다리를 앞으로 크게 내디디며 체중과 14kg 부하를 앞허벅지·둔근으로 강하게 받아내며 내려갑니다.",
      "앞발 전체로 바닥을 강하게 밀어내어 반동 없이 한 번에 원위치로 푸시백 복귀합니다."
    ],
    "breathing": "앞으로 디디며 내려갈 때 들이마시고, 앞발로 밀어 복귀할 때 내쉽니다.",
    "tips": "앞으로 디딜 때 무릎이 발끝과 같은 방향을 보도록 정렬하고 쿵 떨어지지 않게 감속 제어하세요."
  },
  {
    "id": "home_kb_rack_reverse_lunge",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 편측 랙 리버스 런지",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "대둔근·중둔근·대퇴사두근·항회전 코어",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 8회",
    "restSec": 75,
    "pairName": "원레그 레그프레스 / 이너타이",
    "prep": "한쪽 팔로 케틀벨을 어깨 앞 랙 자세에 고정하고 반대팔은 옆으로 뻗어 중심을 잡습니다.",
    "steps": [
      "다리를 뒤로 길게 빼며 상체가 기울지 않게 수직으로 깊게 내려갑니다.",
      "코어를 조여 골반 좌우 틀어짐을 막은 채 앞발 뒤꿈치로 힘차게 밀어 일어납니다."
    ],
    "breathing": "후방 하강 시 들이마시고, 앞발 뒤꿈치로 드라이브할 때 내쉽니다.",
    "tips": "고블릿 홀드보다 높아진 무게중심을 코어와 앞다리 둔근으로 버티며 좌우 균형을 유지하세요."
  },
  {
    "id": "home_kb_single_leg_box_squat",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 싱글레그 박스 스쿼트",
    "equipment": "의자·14kg 케틀벨",
    "targetMuscle": "편측 대퇴사두근·대둔근·중둔근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 6~8회",
    "restSec": 75,
    "pairName": "원레그 레그프레스 / 레그 익스텐션",
    "prep": "튼튼한 의자 앞에 서서 케틀벨을 가슴 앞에 안고 한쪽 다리를 앞으로 살짝 뻗어 띄웁니다.",
    "steps": [
      "엉덩이를 뒤로 빼며 지지하는 한 다리만으로 천천히 내려가 엉덩이가 의자에 가볍게 닿을 때까지 제어합니다.",
      "의자에 체중을 싣지 않고 스치듯 터치한 직후 반동 없이 외발로 지면을 밀어 일어납니다."
    ],
    "breathing": "천천히 제어하며 앉을 때 들이마시고, 한 발로 힘차게 일어날 때 내쉽니다.",
    "tips": "하강 마지막 구간에서 툭 주저앉지 않고 끝까지 허벅지·둔근 힘으로 버티며 착지하세요."
  },
  {
    "id": "home_shrimp_squat",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "맨몸 슈림프 스쿼트",
    "equipment": "맨몸",
    "targetMuscle": "편측 대퇴사두근·대둔근·밸런스",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "좌우 6회",
    "restSec": 75,
    "pairName": "원레그 레그프레스 / 맨몸 극한 하체",
    "prep": "한 다리로 서서 뒤로 굽힌 반대쪽 발등을 손으로 잡거나 허공에 띄워 상체를 살짝 숙입니다.",
    "steps": [
      "지지 다리의 무릎과 고관절을 깊게 굽혀 뒤쪽 정강이·무릎이 바닥에 가볍게 닿을 때까지 내려갑니다.",
      "뒷무릎 반동 없이 앞발 전체로 바닥을 강하게 밀며 한 다리 힘만으로 완전히 일어납니다."
    ],
    "breathing": "내려갈 때 깊게 들이마시고, 한 발로 지면을 밀어 올릴 때 내쉽니다.",
    "tips": "가슴을 너무 숙이지 말고 지지 다리 뒤꿈치가 바닥에 단단히 붙은 상태로 내려가세요."
  },
  {
    "id": "home_kb_15_sumo_deadlift",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 1.5 스모 데드리프트",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "대둔근·내전근·햄스트링·기립근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "10회",
    "restSec": 75,
    "pairName": "이너타이 / 레그프레스 와이드",
    "prep": "발을 넓게 벌리고 발끝을 45도 바깥으로 둔 뒤 척추를 곧게 펴고 다리 사이 케틀벨을 잡습니다.",
    "steps": [
      "지면에서 무릎 높이까지 절반(0.5회)만 먼저 들어 올립니다.",
      "다시 천천히 바닥 직전까지 내리며 최하단 고부하 구간 긴장을 유지합니다.",
      "둔근과 햄스트링을 강하게 수축하며 허리를 곧게 세워 완전히 락아웃 기립해 1회를 마칩니다."
    ],
    "breathing": "첫 반쪽 당김에서 호흡을 유지하고, 완전 기립 락아웃 시 내쉽니다.",
    "tips": "동작 내내 등이 둥글게 말리지 않게 가슴을 펴고 정강이를 수직에 가깝게 유지하세요."
  },
  {
    "id": "home_kb_tempo_kickstand_rdl",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 4초 네거티브 킥스탠드 RDL",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "햄스트링·대둔근·신장성 근비대",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "좌우 8회",
    "restSec": 75,
    "pairName": "시티드 레그컬 / 편측 후면 사슬",
    "prep": "주동 다리를 앞에 두고 반대발은 반 보 뒤에서 발끝만 살짝 대며 케틀벨을 양손에 잡습니다.",
    "steps": [
      "4초를 세며 엉덩이를 뒤로 길게 빼 앞다리 햄스트링과 둔근이 최대로 늘어나는 느낌으로 내려갑니다.",
      "최대 이완 지점에서 1초 멈춘 뒤 앞다리 햄스트링·둔근을 강하게 조여 일어납니다."
    ],
    "breathing": "4초 하강 동안 길게 들이마시고, 1초 정지 후 둔근으로 기립하며 내쉽니다.",
    "tips": "케틀벨이 앞다리 정강이를 스치듯 수직 이동하며 4초 하강 속도를 정확히 지키세요."
  },
  {
    "id": "home_kb_sumo_pulse_squat",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "14kg 케틀벨 딥 스모 스쿼트 (바텀 2펄스)",
    "equipment": "14kg 케틀벨",
    "targetMuscle": "내전근·대둔근·대퇴사두근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 60,
    "pairName": "이너타이 / 와이드 스모 스쿼트",
    "prep": "발을 어깨너비 1.5배로 벌리고 발끝을 45도 바깥으로 둔 채 케틀벨을 양손으로 다리 사이에 듭니다.",
    "steps": [
      "허벅지가 바닥과 평행 이하가 되도록 깊게 앉은 뒤, 하단에서 짧게 2회 바운스 펄스로 압력을 가합니다.",
      "발바닥 바깥쪽과 뒤꿈치로 지면을 강하게 밀며 수직으로 일어납니다."
    ],
    "breathing": "딥 하강 시 들이마시고 2펄스 동안 유지한 뒤 수직 드라이브 시 내쉽니다.",
    "tips": "무릎이 발끝 방향과 일치하게 벌린 상태를 유지하며 상체가 앞으로 꺾이지 않도록 허리를 곧게 세우세요."
  },
  {
    "id": "home_band_squat",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core",
      "riding_recovery"
    ],
    "name": "어시스트 밴드 스쿼트",
    "equipment": "어시스트 밴드",
    "targetMuscle": "대퇴사두근·대둔근·코어",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 60,
    "pairName": "레그프레스 (105kg)",
    "prep": "어깨너비로 밴드를 밟고 상단을 양 어깨 위에 안정적으로 겁니다.",
    "steps": [
      "가슴을 펴고 힙 힌지를 동반해 밴드 장력을 느끼며 통제 하강합니다.",
      "허벅지 수평 최저점에서 1초 정지한 뒤 발바닥 전체로 밀어 밴드 장력을 뚫고 수직 기립합니다."
    ],
    "breathing": "내려갈 때 들이마시고, 장력을 돌파해 일어날 때 내쉽니다.",
    "tips": "상체가 앞으로 꺾이거나 최저점에서 무릎이 안쪽으로 모이지 않도록 복압을 유지하세요."
  },
  {
    "id": "home_band_good_morning",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core",
      "riding_recovery"
    ],
    "name": "어시스트 밴드 굿모닝",
    "equipment": "어시스트 밴드",
    "targetMuscle": "햄스트링·대둔근·척추기립근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "15회",
    "restSec": 60,
    "pairName": "시티드 레그컬 / 후면 사슬",
    "prep": "양발로 밴드를 밟고 상단을 목 뒤 승모근 위에 올려 바르게 섭니다.",
    "steps": [
      "척추 중립을 유지한 채 힙 힌지로 엉덩이를 뒤로 빼며 상체를 숙입니다.",
      "햄스트링 최대 신전 지점에서 1초 정지 후 둔근 수축으로 수직 기립합니다."
    ],
    "breathing": "상체를 숙일 때 들이마시고, 둔근으로 세울 때 내쉽니다.",
    "tips": "목뼈를 밴드로 누르지 말고 승모근 위에 안정적으로 거치해 허리가 말리지 않게 통제하세요."
  },
  {
    "id": "home_kb_hip_thrust",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core",
      "riding_recovery"
    ],
    "name": "14kg 케틀벨 힙 쓰러스트",
    "equipment": "14kg 케틀벨·의자/소파",
    "targetMuscle": "대둔근·햄스트링·고관절 신전근",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "15회",
    "restSec": 60,
    "pairName": "레그컬 / 둔근 고립 파워",
    "prep": "등 상부(날개뼈 하단)를 의자나 소파에 기대고 골반 위 접히는 지점에 케틀벨을 고정합니다.",
    "steps": [
      "뒤꿈치로 바닥을 강하게 밀며 골반을 수평 일직선까지 들어 올립니다.",
      "정점에서 둔근을 2초간 강하게 조인 뒤 허리 중립을 지키며 천천히 하강합니다."
    ],
    "breathing": "골반을 들어 조일 때 내쉬고, 하강할 때 들이마십니다.",
    "tips": "정점에서 허리를 과하게 꺾지 말고 턱을 당긴 채 갈비뼈를 닫아 둔근만 수축하세요."
  },
  {
    "id": "home_side_lying_abduction",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core",
      "riding_recovery"
    ],
    "name": "사이드 라잉 힙 어브덕션",
    "equipment": "맨몸·매트",
    "targetMuscle": "중둔근·소둔근·고관절 외전근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "좌우 각 15회",
    "restSec": 45,
    "pairName": "이너타이 / 고관절 측방 안정화",
    "prep": "매트 위에 옆으로 누워 머리부터 몸통·골반·발목을 일직선으로 정렬합니다.",
    "steps": [
      "발끝을 정면으로 유지하며 윗다리를 약 45도 높이까지 수직으로 들어 올립니다.",
      "상단 정점에서 중둔근을 1초 수축한 뒤 긴장을 풀지 않고 천천히 내립니다."
    ],
    "breathing": "다리를 들어 올릴 때 내쉬고, 내릴 때 들이마십니다.",
    "tips": "다리를 높게 들려다 골반이 뒤로 기울지 않게 고정하고 옆엉덩이 자극에 집중하세요."
  },
  {
    "id": "home_band_rdl",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core",
      "riding_recovery"
    ],
    "name": "어시스트 밴드 루마니안 데드리프트",
    "equipment": "어시스트 밴드",
    "targetMuscle": "햄스트링·대둔근·척추기립근",
    "defaultWeightKg": null,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 60,
    "pairName": "시티드 레그컬 / 케틀벨 스티프 RDL",
    "prep": "양발로 밴드를 밟고 상단에서 충분한 장력이 걸리도록 밴드를 짧게 잡습니다.",
    "steps": [
      "손이 정강이를 스치듯 힙 힌지로 내려가 햄스트링 최대 신전에서 1초 정지합니다.",
      "둔근과 햄스트링을 강하게 조여 팽팽한 밴드 장력을 돌파하며 기립합니다."
    ],
    "breathing": "힙 힌지 하강 시 들이마시고, 장력을 당겨 기립할 때 내쉽니다.",
    "tips": "등이 둥글게 말리지 않게 가슴을 열고 완전 기립 지점까지 둔근을 끝까지 조이세요."
  },
  {
    "id": "home_kb_heel_elevated_squat",
    "mode": "home",
    "category": "하체·파워",
    "presets": [
      "all",
      "lower_core"
    ],
    "name": "뒤꿈치 높인 14kg 고블릿 스쿼트",
    "equipment": "14kg 케틀벨·원판/매트 거상",
    "targetMuscle": "대퇴사두근(앞허벅지)·대둔근·코어",
    "defaultWeightKg": 14,
    "defaultSets": 3,
    "defaultReps": "12회",
    "restSec": 75,
    "pairName": "레그 익스텐션 (40kg) / 레그프레스",
    "prep": "발뒤꿈치 아래 3~5cm 높이의 매트·원판을 대고 케틀벨을 가슴 앞에 밀착합니다.",
    "steps": [
      "상체를 최대한 수직으로 세운 채 무릎을 앞으로 내며 풀 스쿼트 최저점까지 깊게 내려갑니다.",
      "최저점에서 1초 정지한 뒤 대퇴사두근 수직 드라이브로 강하게 일어납니다."
    ],
    "breathing": "깊게 내려갈 때 들이마시고, 앞허벅지로 밀어 일어날 때 내쉽니다.",
    "tips": "뒤꿈치가 들리거나 무릎이 안쪽으로 모이지 않게 발바닥 전체 압력을 유지하세요."
  }
];
