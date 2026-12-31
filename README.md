# The Red Horse
### "2026 붉은 말의 해, 30만 개의 불꽃이 당신의 새해를 달린다"

<img width="1460" height="910" alt="image" src="https://github.com/user-attachments/assets/ce6cfc28-7f40-4e35-965b-407ddab80469" />



2026년은 병오년(丙午年), 붉은 말의 해입니다. 말은 전진, 열정, 도약을 상징합니다. 30만 개의 붉은 파티클이 모여 말의 형상을 이루고, 흩어졌다 다시 모이며 끊임없이 앞으로 나아갑니다. 멈추지 않는 시간처럼, 멈추지 않는 의지처럼. 새해, 당신의 다짐을 이 말과 함께 시작하세요.

GPGPU 기반 파티클 시뮬레이션으로, Three.js의 GPU 컴퓨팅 패턴을 활용하여 30만 개(550×550)의 파티클이 말(Horse) 형상을 따라 움직이는 실시간 시각화 프로젝트입니다.

![Three.js](https://img.shields.io/badge/Three.js-r170-black?logo=three.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue?logo=typescript)
![Vite](https://img.shields.io/badge/Vite-6.4-646CFF?logo=vite)
![WebGL](https://img.shields.io/badge/WebGL-2.0-red)

## 2027 붉은 양의 해

2027년 1월 1일 0시(방문자의 현지 시각)가 되면 말의 점들이 솜먼지로 흩어졌다가 큰 양으로 뭉치고, 그 양이 첫 번째로 울타리를 넘으며 새해 시계가 시작됩니다. 그 전에는 **미리 2027 보기**를 누르면 같은 장면을 볼 수 있습니다.

- **초**: 양이 1초에 한 마리씩 울타리를 넘습니다. 누르면 폴짝 뜁니다
- **분**: 1분마다 솜뭉치 숫자가 흩어졌다가 다시 뭉칩니다
- **시간**: 해(6~18시)와 달(18~6시)이 움직이고, 양털의 빛도 그쪽에서 옵니다
- **줄자**: 언제나 지금 시각을 가리킵니다. 고른 날짜는 위쪽 라벨에 적힙니다
- **손길**: 화면을 쓸면 알갱이가 밀리고 빛이 번졌다가 식습니다

장면 전체를 셰이더 하나(`src/2027/grain.frag`)로 그리며, 양을 보는 동안에는 Three.js를 내려받지 않습니다.

### 그림을 정하는 네 가지

그림은 언제나 지금에서 나옵니다. 왼쪽 위 아이콘을 눌러 고른 것만 고정되고, 고정한 값은 주소에 남아 그대로 공유할 수 있습니다. 시계와 타임라인은 무엇을 골라도 항상 지금 시각을 가리킵니다. 오늘이 아닌 날을 보는 동안에는 위쪽 날짜가 흐려지고 아이콘 옆에 Today 버튼이 나타납니다.

| 고르는 것 | 주소 | 고르지 않으면 | 그림에서 맡는 것 |
| --- | --- | --- | --- |
| 날짜 | `date=2027-04-10` | 오늘 | 계절(봄 꽃, 여름 풀, 가을 낙엽, 겨울 눈) |
| 띠(12간지) | `animal=sheep` | 그 해의 띠 | 형태 |
| 색(오행) | `color=blue` | 그 해의 색 | 색조 |
| 밝기(음양) | `theme=dark` | 지금의 낮과 밤 | 밝기, 해와 달 |

동물도 계절과 시각을 몸으로 느낍니다. 겨울에는 목도리를 두르고 입김을 내며 떨고, 봄에는 꽃을 꽂고 더 높이 뜁니다. 여름 낮에는 땀을 흘리고, 가을에는 통통해집니다. 새벽에는 졸면서 달리거나 걷습니다. 가장 더운 때는 오후 2시, 가장 졸린 때는 새벽 2시입니다.

처음 열면 그림과 날짜, 시각, 공휴일 이름만 있는 포스터입니다. 끌고 누르고 쓰다듬는 것은 모두 그대로 됩니다. 손을 멈추면 아이콘과 커서도 사라지고, 다시 움직이면 나타납니다. 타임라인과 줄자, 밝기 버튼은 아이콘을 눌러 고르는 동안에만 보입니다.

### 목표 포스터

아이콘을 누르고 **목표 포스터 만들기**를 고르면 지금 보는 그림 한가운데에 올해, 이번 달, 하루의 목표를 세 개까지(하나에 20자) 적어 이미지로 저장하거나 공유할 수 있습니다. 크기는 세로(1080×1920), 피드(1080×1350), 가로(1920×1080)입니다. 적은 목표는 이 브라우저에만 남습니다.

### 공유 이미지

`/api/og`는 한국의 오늘에 맞는 그림을 돌려줍니다. 공휴일에는 그날의 그림을, 다른 날에는 계절 그림에 날짜를 얹습니다. 밑그림은 `pnpm dev`를 켜 두고 `node scripts/og.mjs 2027`로 찍습니다. 해가 바뀌면 새해의 그림을 찍고 `api/og.ts`의 `YEAR`를 고칩니다.

한국 공휴일에는 물건을 달지 않고 몸의 색과 빛, 자세만으로 그날을 나타냅니다. 설날에는 엎드려 세배하고, 삼일절과 광복절에는 붉고 푸르게 물들고, 현충일에는 색이 빠진 채 고개를 숙입니다. 공휴일 이름은 날짜 옆에 적힙니다. 날짜와 대체공휴일 규칙은 `src/feasts.ts`에 있으며, 선거일과 임시공휴일은 들어 있지 않습니다.

날짜는 띠와 색의 기본값을 정하지만, 띠나 색을 바꿔도 날짜는 바뀌지 않습니다. 규칙은 모두 `src/look.ts`에 있습니다. 지금은 말과 양만 준비되어 있어 캘린더도 두 띠의 해만 열립니다. 새 띠를 추가하려면 `src/zodiac.ts`에서 `ready`를 켜고 `src/main.ts`의 `open`에 장면을 연결합니다.

패널의 시계판은 열두 띠와 다섯 색의 뜻을 한 그림으로 보여 줍니다. 위가 자정이자 북쪽이고, 바깥의 띠는 맡은 두 시간 자리에, 안쪽의 색은 맡은 방향에 놓입니다. 고리 위의 점은 지금 시각입니다. 그림이 없는 띠도 눌러서 해설을 읽을 수 있습니다. 해설은 `src/zodiac.ts`의 `story`에, 띠와 색이 만난 예순 가지 해설은 `src/blends.ts`에, 얼굴 그림은 `src/ui/faces.ts`에 있습니다.

휴대폰에서는 창이 화면 아래에 놓이고, 탭으로 날짜, 띠, 색과 밝기를 하나씩만 보여 줍니다.

주소에 `?at=`을 붙이면 원하는 시각부터 볼 수 있습니다. 예: `/?at=2026-12-31T23:59:50`

## 아키텍처

```
┌─────────────────────────────────────────────────────────────┐
│                         Spirit.ts                           │
│              (Main Controller / Orchestrator)               │
├─────────────────────────────────────────────────────────────┤
│                              │                              │
│  ┌───────────────────────────▼───────────────────────────┐  │
│  │                    Simulator.ts                       │  │
│  │            (GPU Position Computation)                 │  │
│  │  ┌─────────────────┐  ┌────────────────────────────┐  │  │
│  │  │   FBOHelper.ts  │  │          Horse.ts          │  │  │
│  │  │ (Ping-Pong FBO) │  │    (Target Shape Source)   │  │  │
│  │  └─────────────────┘  └────────────────────────────┘  │  │
│  └───────────────────────────────────────────────────────┘  │
│                              │                              │
│  ┌───────────────────────────▼───────────────────────────┐  │
│  │                    Particles.ts                       │  │
│  │              (GPU Rendering Pipeline)                 │  │
│  └───────────────────────────────────────────────────────┘  │
│                              │                              │
│  ┌───────────────────────────▼───────────────────────────┐  │
│  │              Post-Processing (Bloom)                  │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## 핵심 기술

### 1. GPGPU Ping-Pong 패턴

두 개의 RenderTarget을 번갈아 사용하여 GPU에서 30만 개 파티클 위치를 병렬 계산합니다.

- 매 프레임마다 이전 위치 텍스처를 읽고 → 새 위치를 계산 → 다른 텍스처에 저장
- 텍스처 포맷: `RGBA Float32` (xyz = 위치, w = 생명주기)

### 2. Curl Noise 시뮬레이션

발산이 없는(divergence-free) 벡터 필드를 생성하여 유체/연기처럼 자연스러운 흐름을 표현합니다.

**파티클 행동 분리:**
- **Core Particles (80%)**: 말 형상에 밀착, 강한 attraction (0.4), 느린 움직임 (0.02x curl)
- **Scatter Particles (20%)**: 불꽃처럼 흩어지며 떠다님, 약한 attraction (0.08), 빠른 움직임 (0.15x curl)

### 3. Morph Target Mesh Sampling

GLTF 애니메이션의 Morph Target을 실시간으로 샘플링하여 파티클 목표 위치를 업데이트합니다.

- 삼각형 면적 기반 가중치 랜덤 샘플링 (균일 분포)
- Barycentric 좌표로 삼각형 내부 랜덤 포인트 생성

### 4. 파티클 렌더링

**Vertex Shader (`particles.vert`):**
- 텍스처에서 3D 위치 읽기 (UV → Position)
- 거리 기반 포인트 크기: `gl_PointSize = size * (300.0 / length(mvPosition.xyz))`
- 해시 함수로 크기 변화 → 유기적인 외관
- 수명 기반 페이드: `smoothstep(0.0, 0.1, vLife)`

**Fragment Shader (`particles.frag`):**
- 원형 파티클 렌더링 (반경 외부 픽셀 discard)
- 3색 그라디언트 시스템: 빨강 → 주황 → 밝은 분홍
- 마우스 호버 시 황금색 블렌딩 + 밝기 증가
- 코어/엣지 알파 블렌딩으로 부드러운 가장자리

### 5. 포스트 프로세싱

**UnrealBloomPass 설정:**
| 파라미터 | 값 | 설명 |
|----------|-----|------|
| Strength | 0.6 | 글로우 강도 |
| Radius | 0.3 | 블러 반경 |
| Threshold | 0.85 | 밝은 파티클만 블룸 적용 |

### 6. UI/UX 기능

**다크/라이트 모드:**
- 우측 상단 토글 버튼
- CSS transition으로 부드러운 테마 전환 (0.3s ease)
- 배경색, 텍스트, UI 요소 동시 변경

**시계 디스플레이:**
- 실시간 날짜/시간 표시
- 성능 최적화: 초/날짜 변경 시에만 DOM 업데이트
- 폰트: Cormorant Garamond (우아한 세리프)

**마우스 인터랙션:**
- Raycaster로 2D→3D 좌표 변환
- 호버 반경 40 단위 내 파티클 색상 변화
- 터치 디바이스 지원

**카메라 컨트롤:**
- OrbitControls with damping (0.05)
- 수평 회전만 허용 (60°~120° 방위각)
- 거리 제한: 100~200 단위

## 렌더링 파이프라인

```
매 프레임:
1. Horse.move()                     → 단면의 궤적(물결의 합)에서 지금 걸음의 겉면 계산
2. position.frag의 onHorse()        → 겉면에서 점마다 자리 뽑기
3. Simulator.update()               → GPU에서 파티클 물리 계산 (FBO)
4. Particles.update()               → 위치 텍스처 → Points 렌더링
5. UnrealBloomPass.render()         → 번짐을 더해 화면에 그리기
```

## 성능 최적화

| 기법 | 위치 | 효과 |
|------|------|------|
| GPGPU 병렬 처리 | Simulator.ts | CPU→GPU 병렬화 (25만 연산 동시 처리) |
| Ping-Pong FBO | FBOHelper.ts | GPU 메모리 재활용, 읽기/쓰기 분리 |
| Float32 Texture | RenderTarget | 정밀한 위치 저장 (양자화 오류 방지) |
| NearestFilter | FBOHelper.ts | 텍스처 보간 오버헤드 제거 |
| frustumCulled: false | Particles.ts | 불필요한 프러스텀 컬링 계산 제거 |
| depthWrite: false | Particles.ts | 반투명 렌더링 z-buffer 쓰기 생략 |
| 초마다 한 번 | main.ts | 초가 바뀌거나 무언가를 고를 때만 모습과 DOM을 다시 계산 |
| 정점 버퍼 없는 점 | particles.vert | 점의 번호로 자리를 읽어 버퍼를 두지 않음 |
| 미리 준비 | main.ts, HillScene.ts | 패널을 열면 다음 띠의 코드와 셰이더를 준비 |
| 스스로 낮추는 해상도 | strain.ts | 계속 느린 기기에서만 단계별로 낮추고, 효과가 없으면 멈춤 |
| dt 클램핑 | Spirit.ts | `Math.min(dt, 0.1)`로 프레임 점프 방지 |
| 텍스처 메모리 재사용 | Simulator.ts | 매 프레임 새 텍스처 생성 대신 데이터만 교체 |

**메모리 사용량:**
- 위치 텍스처: 550×550 × RGBA Float32 = ~4.8MB × 2 (Ping-Pong)
- GPU 텍스처와 버퍼: 말은 1440×900 2배 화면에서 ~70MB, 휴대폰에서 ~26MB, 양은 5MB 이하

**띠가 바뀔 때** ([src/change.ts](src/change.ts)): 앞 동물이 움직이던 채로 먼지로 흩어지고, 두 화면이 같은 하늘빛일 때 겹쳐 넘긴 뒤, 다음 동물이 먼지에서 뭉칩니다. 다음 띠가 준비될 때까지 앞 동물은 계속 움직입니다.

## 기술 스택

| 분류 | 기술 | 버전 | 용도 |
|------|------|------|------|
| 그래픽스 | Three.js | r170 | WebGL 2.0 추상화 |
| GPU 컴퓨트 | GLSL ES | 3.0 | 셰이더 프로그래밍 |
| 빌드 도구 | Vite | 6.4.1 | 빠른 개발 서버 & 번들링 |
| 셰이더 번들링 | vite-plugin-glsl | 1.3.0 | .glsl/.vert/.frag 파일 임포트 |
| 언어 | TypeScript | 5.7.2 | 타입 안전성 |
| 린팅 | Biome | 2.3.10 | 코드 포맷팅/품질 관리 |

## 설치 및 실행

```bash
# 의존성 설치
pnpm install

# 개발 서버 실행
pnpm dev

# 빌드
pnpm build

# 코드 포맷팅
pnpm format
```

## 프로젝트 구조

```
src/
├── main.ts                 # 엔트리 포인트
├── 3d/
│   ├── Spirit.ts           # 메인 컨트롤러
│   ├── Simulator.ts        # GPGPU 파티클 시뮬레이션
│   ├── Particles.ts        # 파티클 렌더링
│   ├── FBOHelper.ts        # FBO 유틸리티
│   ├── Horse.ts            # 말의 겉면
│   └── gallop.ts           # 몸의 단면마다 달리는 궤적
└── shaders/
    ├── position.frag       # GPGPU 파티클 위치 계산 (핵심 물리 로직)
    ├── particles.vert      # 파티클 버텍스 셰이더 (텍스처→3D 위치)
    ├── particles.frag      # 파티클 프래그먼트 셰이더 (색상/알파)
    ├── curl.glsl           # Curl Noise 함수 (발산 없는 벡터장)
    ├── noise.glsl          # 4D Simplex Noise (Stefan Gustavson 구현)
    ├── through.vert        # FBO 렌더링용 풀스크린 쿼드
    └── through.frag        # 패스스루 프래그먼트
```

## 셰이더 상세

### position.frag (GPGPU 핵심)

```glsl
// 파티클 타입 분리
float isScatter = step(0.80, seed);  // 20%는 흩어지는 파티클

// Curl Noise로 자연스러운 움직임
vec3 noise = curl(targetPos * curlSize, time * 0.01, 0.1);

// 목표 위치로의 attraction
vec3 direction = targetPos - currentPos;
currentPos += direction * attraction;
```

### curl.glsl (물리 시뮬레이션)

```glsl
// 3옥타브 fBm으로 복잡한 노이즈 생성
// Curl 연산: ∇ × F (발산 없는 벡터장)
curl(P) = (∂Z/∂y - ∂Y/∂z, ∂X/∂z - ∂Z/∂x, ∂Y/∂x - ∂X/∂y)
```

## 라이선스

MIT License

## 크레딧

- **말의 비율과 걸음**: [Three.js 예제의 Horse.glb](https://threejs.org/examples/models/gltf/Horse.glb)를 재서 맞췄습니다. 모델 파일은 쓰지 않습니다
- **Simplex Noise**: Stefan Gustavson (Linköping University)
- **Curl Noise**: Robert Bridson et al.
