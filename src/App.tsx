import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  OrbitControls,
  Stars,
  useTexture,
  Html,
} from "@react-three/drei";
import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ComponentRef,
  PointerEvent as ReactPointerEvent,
} from "react";
import type { Mesh, Group } from "three";
import { toPng } from "html-to-image";
import * as THREE from "three";
import "./App.css";

// 惑星データ
type PlanetData = {
  name: string;
  englishName: string;
  color: string;
  size: number;
  distance: number;
  speed: number;
  rotationSpeed: number;
  orbitalPeriod: number;
  description: string;
  ring?: boolean;
};

const planets: PlanetData[] = [
  {
    name: "水星",
    englishName: "Mercury",
    color: "#999999",
    size: 0.25,
    distance: 4,
    speed: 0.9,
    rotationSpeed: 0.3,
    orbitalPeriod: 88.0,
    description: "太陽に最も近い惑星。岩石質の小さな惑星です。",
  },
  {
    name: "金星",
    englishName: "Venus",
    color: "#e6c27a",
    size: 0.45,
    distance: 6,
    speed: 0.65,
    rotationSpeed: 0.15,
    orbitalPeriod: 224.7,
    description: "厚い大気に覆われた、非常に高温の惑星です。",
  },
  {
    name: "地球",
    englishName: "Earth",
    color: "#2878ff",
    size: 0.5,
    distance: 8,
    speed: 0.5,
    rotationSpeed: 1.2,
    orbitalPeriod: 365.2,
    description: "液体の水が豊富に存在し、生命が暮らす惑星です。",
  },
  {
    name: "火星",
    englishName: "Mars",
    color: "#c1440e",
    size: 0.35,
    distance: 10,
    speed: 0.4,
    rotationSpeed: 1,
    orbitalPeriod: 687.0,
    description: "酸化鉄を含む地表が特徴的な赤い惑星です。",
  },
  {
    name: "木星",
    englishName: "Jupiter",
    color: "#d8a46f",
    size: 1.1,
    distance: 14,
    speed: 0.22,
    rotationSpeed: 1.8,
    orbitalPeriod: 4331,
    description: "太陽系最大の惑星。巨大なガス惑星です。",
  },
  {
    name: "土星",
    englishName: "Saturn",
    color: "#d9c58b",
    size: 0.95,
    distance: 18,
    speed: 0.16,
    rotationSpeed: 1.5,
    orbitalPeriod: 10747,
    description: "氷や岩石などで構成された美しい環を持つ惑星です。",
    ring: true,
  },
  {
    name: "天王星",
    englishName: "Uranus",
    color: "#87d7e8",
    size: 0.7,
    distance: 22,
    speed: 0.11,
    rotationSpeed: 1.1,
    orbitalPeriod: 30589,
    description: "自転軸が大きく傾いている氷巨大惑星です。",
  },
  {
    name: "海王星",
    englishName: "Neptune",
    color: "#345bdb",
    size: 0.68,
    distance: 26,
    speed: 0.08,
    rotationSpeed: 1,
    orbitalPeriod: 59800,
    description: "太陽系で最も外側にある惑星。青い外観が特徴です。",
  },
];

// 惑星名と画像ファイルの対応
const planetTexturePaths: Record<string, string> = {
  水星: "/textures/mercury.jpg",
  金星: "/textures/venus.jpg",
  地球: "/textures/earth.jpg",
  火星: "/textures/mars.jpg",
  木星: "/textures/jupiter.jpg",
  土星: "/textures/saturn.jpg",
  天王星: "/textures/uranus.jpg",
  海王星: "/textures/neptune.jpg",
};

// 惑星画像を読み込む
function usePlanetTexture(name: string) {
  const texture = useTexture(planetTexturePaths[name]);

  texture.colorSpace = THREE.SRGBColorSpace;

  return texture;
}

// 太陽
function Sun({
  simulationTimeRef,
}: {
  simulationTimeRef: React.RefObject<number>;
}) {
  const sunRef = useRef<Mesh>(null);

  useFrame(() => {
    if (sunRef.current) {
      sunRef.current.rotation.y = simulationTimeRef.current * 0.02;
    }
  });

  return (
    <group>
      <mesh ref={sunRef}>
        <sphereGeometry args={[2, 64, 64]} />
        <meshStandardMaterial
          color="#ffcc66"
          emissive="#ff7700"
          emissiveIntensity={3}
          roughness={1}
        />
      </mesh>

      <pointLight
        color="#fff2cc"
        intensity={120}
        distance={100}
        decay={2}
      />

      <mesh>
        <sphereGeometry args={[2.15, 64, 64]} />
        <meshBasicMaterial
          color="#ff8c00"
          transparent
          opacity={0.18}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

// 公転軌道
function OrbitPath({ radius }: { radius: number }) {
  const points = useMemo(() => {
    const result: THREE.Vector3[] = [];

    for (let i = 0; i <= 128; i++) {
      const angle = (i / 128) * Math.PI * 2;
      result.push(
        new THREE.Vector3(
          Math.cos(angle) * radius,
          0,
          Math.sin(angle) * radius
        )
      );
    }

    return result;
  }, [radius]);

  const geometry = useMemo(
    () => new THREE.BufferGeometry().setFromPoints(points),
    [points]
  );

  return (
    <lineLoop geometry={geometry}>
      <lineBasicMaterial color="#ffffff" transparent opacity={0.16} />
    </lineLoop>
  );
}

// 地球の雲
function EarthClouds({
  size,
  simulationTimeRef,
}: {
  size: number;
  simulationTimeRef?: React.RefObject<number>;
}) {
  const cloudsRef = useRef<Mesh>(null);
  const cloudTexture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;

    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("Canvas 2D context is unavailable");
    }

    // 透明な背景
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let seed = 54321;

    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // 白い雲の模様
    for (let i = 0; i < 350; i++) {
      const x = random() * canvas.width;
      const y = random() * canvas.height;

      const radiusX = 5 + random() * 35;
      const radiusY = 2 + random() * 12;

      ctx.beginPath();

      ctx.ellipse(
        x,
        y,
        radiusX,
        radiusY,
        0,
        0,
        Math.PI * 2
      );

      ctx.fillStyle = `rgba(255,255,255,${
        0.1 + random() * 0.35
      })`;

      ctx.fill();
    }

    return new THREE.CanvasTexture(canvas);
  }, []);

  useEffect(() => {
    return () => cloudTexture.dispose();
  }, [cloudTexture]);

  useFrame((_, delta) => {
    if (!cloudsRef.current) return;
    
    if (simulationTimeRef) {
      cloudsRef.current.rotation.y = simulationTimeRef.current * 0.12;
    } else {
      cloudsRef.current.rotation.y += delta * 0.03;
    }
  });

  return (
    <mesh ref={cloudsRef}>
      <sphereGeometry args={[size * 1.025, 64, 64]} />

      <meshStandardMaterial
        map={cloudTexture}
        transparent
        opacity={0.7}
        depthWrite={false}
        roughness={1}
      />
    </mesh>
  );
}

// 土星のリング
function SaturnRings({ size }: { size: number }) {
  const rings = [
    {
      inner: 1.3,
      outer: 1.55,
      color: "#8d7b61",
      opacity: 0.55,
    },
    {
      inner: 1.6,
      outer: 1.9,
      color: "#d8c49a",
      opacity: 0.85,
    },
    {
      inner: 1.95,
      outer: 2.25,
      color: "#a99675",
      opacity: 0.65,
    },
  ];

  return (
    <group rotation={[-Math.PI / 2.5, 0, 0]}>
      {rings.map((ring, index) => (
        <mesh key={index}>
          <ringGeometry
            args={[
              size * ring.inner,
              size * ring.outer,
              128,
            ]}
          />

          <meshStandardMaterial
            color={ring.color}
            side={THREE.DoubleSide}
            transparent
            opacity={ring.opacity}
            roughness={1}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

// 地球の衛星：月
function Moon({ simulationTimeRef, }: { simulationTimeRef: React.RefObject<number>; }) {
  const orbitRef = useRef<Group>(null);
  const moonRef = useRef<Mesh>(null);

  // 月の表面テクスチャ
  const moonTexture = useTexture("/textures/moon.jpg");

  moonTexture.colorSpace = THREE.SRGBColorSpace;

  useFrame(() => {
    const days = simulationTimeRef.current;
    const moonAngle = (days / 27.3217) * Math.PI * 2;

    if (orbitRef.current) {
      orbitRef.current.rotation.y = moonAngle;
    }

    if (moonRef.current) {
      moonRef.current.rotation.y = moonAngle;
    }
  });

  return (
    <group>
      {/* 月の公転軌道 */}
      <OrbitPath radius={1.15} />

      {/* 月の公転 */}
      <group ref={orbitRef}>
        <group position={[1.15, 0, 0]}>
          <mesh ref={moonRef}>
            <sphereGeometry args={[0.14, 48, 48]} />

            <meshStandardMaterial
              map={moonTexture}
              roughness={1}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}

// 惑星
type PlanetProps = {
  data: PlanetData;
  selected: boolean;
  onSelect: (planet: PlanetData) => void;
  registerPlanet: (name: string, group: Group | null) => void;
  timeScale: number;
  simulationTimeRef: React.RefObject<number>;
  isMobile: boolean;
  showPlanetLabels: boolean;
};

// ========================================
// STEP 14-③ 惑星ラベル
// ========================================
type PlanetLabelProps = {
  planet: PlanetData;
  selected: boolean;
  onSelect: (planet: PlanetData) => void;
  isMobile: boolean;
};

function PlanetLabel({
  planet,
  selected,
  onSelect,
  isMobile,
}: PlanetLabelProps) {
  const labelHeight = isMobile
    ? Math.max(planet.size, 0.48) + 0.35
    : planet.size + 0.35;

  return (
    <Html
      position={[0, labelHeight, 0]}
      center
      distanceFactor={isMobile ? 8 : 10}
      zIndexRange={[10, 0]}
    >
      <button
        type="button"
        className={`planet-label ${
          selected ? "selected" : ""
        }`}
        onClick={(event) => {
          event.stopPropagation();
          onSelect(planet);
        }}
        aria-label={`${planet.name}を選択`}
      >
        <span className="planet-label-dot" />
        <span className="planet-label-name">
          {planet.name}
        </span>
      </button>
    </Html>
  );
}

function Planet({
  data,
  selected,
  onSelect,
  registerPlanet,
  simulationTimeRef,
  isMobile,
  showPlanetLabels,
}: PlanetProps) {
  const orbitRef = useRef<Group>(null);
  const planetRef = useRef<Mesh>(null);

  // 惑星のテクスチャを生成
  const texture = usePlanetTexture(data.name);

  // スマホでは小さな惑星を少し大きく表示
  const displaySize = isMobile
    ? Math.max(data.size, 0.48)
    : data.size;

  // タップしやすい当たり判定
  const hitSize = isMobile
    ? Math.max(displaySize * 1.5, 0.75)
    : displaySize;
  
  useFrame(() => {
    const days = simulationTimeRef.current;
    
    // 実際の公転周期に基づく角度
    const orbitAngle = (days / data.orbitalPeriod) * Math.PI * 2;
    
    // 公転
    if (orbitRef.current) {
      orbitRef.current.rotation.y = orbitAngle;
    }

    // 自転
    if (planetRef.current) {
      planetRef.current.rotation.y = days * data.rotationSpeed * 0.1;
    }
  });

  return (
    <>
      <OrbitPath radius={data.distance} />

      <group ref={orbitRef}>
        <group
          position={[data.distance, 0, 0]}
          ref={(group) =>
            registerPlanet(data.name, group)
          }
        >
          {/* 惑星本体 */}
          <mesh
            ref={planetRef}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(data);
            }}
            onPointerOver={() => {
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              document.body.style.cursor = "auto";
            }}
          >
            <sphereGeometry
              args={[
                displaySize,
                isMobile ? 32 : 64,
                isMobile ? 24 : 64,
              ]}
            />

            <meshStandardMaterial
              map={texture}
              roughness={0.9}
              metalness={0}
              emissive={
                selected ? data.color : "#000000"
              }
              emissiveIntensity={selected ? 0.15 : 0}
            />
          </mesh>
          
          {/* スマホ用のタップ判定 */}
          {isMobile && (
            <mesh
              onClick={(e) => {
                e.stopPropagation();
                onSelect(data);
              }}
            >
              <sphereGeometry args={[hitSize, 24, 24]} />

              <meshBasicMaterial
                transparent
                opacity={0}
                depthWrite={false}
                colorWrite={false}
              />
            </mesh>
          )}

          {/* 選択中の惑星をハイライト */}
          {selected && (
            <mesh>
              <sphereGeometry
                args={[displaySize * 1.12, 48, 48]}
              />

              <meshBasicMaterial
                color={data.color}
                transparent
                opacity={0.12}
                side={THREE.BackSide}
                depthWrite={false}
              />
            </mesh>
          )}

          {/* 惑星名ラベル */}
          {showPlanetLabels && (
            <PlanetLabel
              planet={data}
              selected={selected}
              onSelect={onSelect}
              isMobile={isMobile}
            />
          )}

          {/* 地球の雲と月 */}
          {data.name === "地球" && (
            <>
              <EarthClouds size={data.size} simulationTimeRef={simulationTimeRef} />
              <Moon simulationTimeRef={simulationTimeRef} />
            </>
          )}

          {/* 土星のリング */}
          {data.ring && (
            <SaturnRings size={data.size} />
          )}
        </group>
      </group>
    </>
  );
}

// 惑星を追尾するカメラ
type CameraControllerProps = {
  selectedPlanet: PlanetData | null;
  planetRefs: React.RefObject<Map<string, Group>>;
};

function CameraController({
  selectedPlanet,
  planetRefs,
}: CameraControllerProps) {
  const { camera } = useThree();

  const controlsRef =
    useRef<ComponentRef<typeof OrbitControls>>(null);

  const previousTarget = useRef(new THREE.Vector3());
  const desiredTarget = useRef(new THREE.Vector3());
  const desiredPosition = useRef(new THREE.Vector3());

  const lastSelected = useRef<string | null>(null);
  const transitioning = useRef(true);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const selectedName = selectedPlanet?.name ?? null;

    // 惑星が切り替わった場合
    if (lastSelected.current !== selectedName) {
      lastSelected.current = selectedName;
      transitioning.current = true;

      previousTarget.current.copy(controls.target);
    }

    // 太陽系全体表示
    if (!selectedPlanet) {
      desiredTarget.current.set(0, 0, 0);
      desiredPosition.current.set(0, 28, 42);
    } else {
      const planet = planetRefs.current.get(selectedPlanet.name);

      if (!planet) return;

      // 公転中の惑星の現在位置
      planet.getWorldPosition(desiredTarget.current);

      if (transitioning.current) {
        // 惑星を斜め上から観察
        const distance = Math.max(
          selectedPlanet.size * 5,
          2.5
        );

        desiredPosition.current
          .copy(desiredTarget.current)
          .add(
            new THREE.Vector3(
              distance * 0.6,
              distance * 0.4,
              distance
            )
          );
      } else {
        // 公転による移動量だけカメラも動かす
        const movement = desiredTarget.current
          .clone()
          .sub(previousTarget.current);

        camera.position.add(movement);
        controls.target.add(movement);
      }
    }

    if (transitioning.current) {
      const smooth = 1 - Math.exp(-delta * 2.5);

      camera.position.lerp(
        desiredPosition.current,
        smooth
      );

      controls.target.lerp(
        desiredTarget.current,
        smooth
      );

      // 目的地に近づいたら通常操作へ
      if (
        camera.position.distanceTo(desiredPosition.current) < 0.05 &&
        controls.target.distanceTo(desiredTarget.current) < 0.05
      ) {
        transitioning.current = false;
      }
    }

    previousTarget.current.copy(desiredTarget.current);

    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.05}
      minDistance={1}
      maxDistance={120}
      enablePan
    />
  );
}

// 宇宙シーン
type SpaceSceneProps = {
  selectedPlanet: PlanetData | null;
  onSelectPlanet: (planet: PlanetData) => void;
  timeScale: number;
  simulationTimeRef: React.RefObject<number>;
  isMobile: boolean;
  showPlanetLabels: boolean;
};

function SpaceScene({
  selectedPlanet,
  onSelectPlanet,
  timeScale,
  simulationTimeRef,
  isMobile,
  showPlanetLabels,
}: SpaceSceneProps) {
  const planetRefs = useRef(new Map<string, Group>());

  const registerPlanet = (
    name: string,
    group: Group | null
  ) => {
    if (group) {
      planetRefs.current.set(name, group);
    } else {
      planetRefs.current.delete(name);
    }
  };

  return (
    <>
      <TimeUpdater
        timeRef={simulationTimeRef}
        speed={timeScale}
      />

      <color attach="background" args={["#02030a"]} />

      {/* スマホでは惑星の暗い部分を少し明るくする */}
      <ambientLight intensity={isMobile ? 0.8 : 0.2} />

      <Stars
        radius={150}
        depth={80}
        count={isMobile ? 2500 : 6000}
        factor={4}
        saturation={0}
        fade
        speed={isMobile ? 0.1 : 0.3}
      />

      <Sun simulationTimeRef={simulationTimeRef} />

      {planets.map((planet) => (
        <Planet
          key={planet.name}
          data={planet}
          selected={selectedPlanet?.name === planet.name}
          onSelect={onSelectPlanet}
          registerPlanet={registerPlanet}
          timeScale={timeScale}
          simulationTimeRef={simulationTimeRef}
          isMobile={isMobile}
          showPlanetLabels={showPlanetLabels}
        />
      ))}

      <CameraController
        selectedPlanet={selectedPlanet}
        planetRefs={planetRefs}
      />
    </>
  );
}

// 情報パネル用の3D惑星プレビュー
function PlanetPreview({
  planet,
  autoRotate,
  isMobile,
}: {
  planet: PlanetData;
  autoRotate: boolean;
  isMobile: boolean;
}) {
  const texture = usePlanetTexture(planet.name);

  return (
    <>
      {/* プレビュー全体の明るさ */}
      <ambientLight intensity={isMobile ? 1.0 : 0.8} />

      {/* 惑星の正面から光を当てる */}
      <directionalLight
        position={[5, 3, 5]}
        intensity={isMobile ? 3 : 2}
        color="#fff5df"
      />

      <group rotation={[0.15, 0, 0]}>
        <mesh>
          <sphereGeometry args={[1, 64, 64]} />
          <meshStandardMaterial
            map={texture}
            roughness={0.9}
          />
        </mesh>

        {planet.ring && <SaturnRings size={1} />}

        {planet.name === "地球" && (
          <>
            <EarthClouds size={1} />
          </>
        )}
      </group>

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.05}
        enablePan={false}
        enableZoom
        minDistance={1.8}
        maxDistance={8}
        autoRotate={autoRotate}
        autoRotateSpeed={1}
      />
    </>
  );
}

const BASE_DATE = Date.UTC(2025, 0, 1);
const DAYS_PER_SECOND = 10;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// シミュレーション時間を進める
function TimeUpdater({
  timeRef,
  speed,
}: {
  timeRef: React.RefObject<number>;
  speed: number;
}) {
  useFrame((_, delta) => {
    timeRef.current += delta * speed * DAYS_PER_SECOND;
  }, -1);

  return null;
}

// 経過日数から日付を計算する
function getSimulationDate(days: number): string {
  const date = new Date(
    BASE_DATE + days * MS_PER_DAY
  );

  return date.toLocaleDateString("ja-JP", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function App() {
  const [selectedPlanet, setSelectedPlanet] =
    useState<PlanetData | null>(null);
  const [previewAutoRotate, setPreviewAutoRotate] = useState(true);
  const [timeScale, setTimeScale] = useState(1);
  const [isPlaying, setIsPlaying] = useState(true);
  const [simulationTime, setSimulationTime] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [showTimeControl, setShowTimeControl] = useState(false);
  // 惑星ラベルの表示・非表示
  const [showPlanetLabels, setShowPlanetLabels] = useState(true);

  const simulationSpeed = isPlaying ? timeScale * direction : 0;
  const simulationTimeRef = useRef(0);
  const appRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [captureMode, setCaptureMode] = useState<"space" | "ui">("space");
  const [isCapturing, setIsCapturing] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const isMobile = window.innerWidth <= 700;

  const jumpToTime = (time: number) => {
    simulationTimeRef.current = time;
    setSimulationTime(time);
  };

  const jumpToDate = (dateString: string) => {
  if (!dateString) return;

  const targetDate = new Date(
    `${dateString}T00:00:00Z`
  );

  const days =
    (targetDate.getTime() - BASE_DATE) / MS_PER_DAY;
    jumpToTime(days);
  };

  // ボトムシートのスワイプ管理
  const sheetStartY = useRef<number | null>(null);
  const sheetPointerId = useRef<number | null>(null);

  const [sheetDragY, setSheetDragY] = useState(0);

  // ボトムシートを閉じる
  const closePlanetSheet = () => {
    setSelectedPlanet(null);
    setSheetDragY(0);
    sheetStartY.current = null;
    sheetPointerId.current = null;
  };

  // スワイプ開始
  const handleSheetPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>
  ) => {
    sheetStartY.current = e.clientY;
    sheetPointerId.current = e.pointerId;
    setSheetDragY(0);

    e.currentTarget.setPointerCapture(e.pointerId);
  };

  // スワイプ中
  const handleSheetPointerMove = (
    e: ReactPointerEvent<HTMLDivElement>
  ) => {
    if (
      sheetStartY.current === null ||
      sheetPointerId.current !== e.pointerId
    ) {
      return;
    }

    const distance = e.clientY - sheetStartY.current;

    // 下方向だけ移動
    setSheetDragY(Math.max(0, distance));
  };

  // スワイプ終了
  const handleSheetPointerUp = (
    e: ReactPointerEvent<HTMLDivElement>
  ) => {
    if (sheetPointerId.current !== e.pointerId) return;

    if (sheetDragY > 100) {
      closePlanetSheet();
    } else {
      setSheetDragY(0);
    }

    sheetStartY.current = null;
    sheetPointerId.current = null;
  };

  // スワイプキャンセル
  const handleSheetPointerCancel = () => {
    sheetStartY.current = null;
    sheetPointerId.current = null;
    setSheetDragY(0);
  };

  // サイドバーから惑星を選択
  const selectPlanet = (planet: PlanetData) => {
    setSelectedPlanet(planet);
    setSheetDragY(0);

    if (window.innerWidth <= 700) {
      setShowTimeControl(false);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await appRef.current?.requestFullscreen();
      }
    } catch (error) {
      console.error("フルスクリーン切り替え失敗:", error);
      alert("フルスクリーン表示に切り替えられませんでした。");
    }
  };

  const takeScreenshot = async () => {
    if (!appRef.current || isCapturing) return;

    setIsCapturing(true);

    try {
      const filename = `cosmos-explorer-${Date.now()}.png`;

      if (captureMode === "space") {
        // メインの3D Canvasだけを取得
        const canvas = appRef.current.querySelector(
          "canvas"
        );

        if (!canvas) {
          throw new Error("3D Canvasが見つかりません");
        }

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((result) => {
            if (result) {
              resolve(result);
            } else {
              reject(new Error("画像の生成に失敗しました"));
            }
          }, "image/png");
        });

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = filename;

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        // アプリ全体を画像化
        const dataUrl = await toPng(appRef.current, {
          pixelRatio: 1,
          cacheBust: true,
          filter: (node) => {
            if (node instanceof HTMLElement) {
              return !node.classList.contains("app-sidebar");
            }

            return true;
          },
        });

        const link = document.createElement("a");
        link.download = filename;
        link.href = dataUrl;

        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    } catch (error) {
      console.error("スクリーンショット保存エラー:", error);
      alert("スクリーンショットの保存に失敗しました。");
    } finally {
      setIsCapturing(false);
    }
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSimulationTime(simulationTimeRef.current);
    }, 100);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(
        document.fullscreenElement === appRef.current
      );
    };

    document.addEventListener(
      "fullscreenchange",
      handleFullscreenChange
    );

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );
    };
  }, []);

  return (
    <div className="app" ref={appRef}>
      <Canvas
        dpr={isMobile ? [1, 1.5] : [1, 2]}
        camera={{
          position: [0, 28, 42],
          fov: 60,
          near: 0.1,
          far: 500,
        }}
        gl={{ 
          antialias: !isMobile,
          powerPreference: "high-performance",
          preserveDrawingBuffer: true,
        }}
      >
          <Suspense fallback={null}>
            <SpaceScene
              selectedPlanet={selectedPlanet}
              onSelectPlanet={setSelectedPlanet}
              timeScale={simulationSpeed}
              simulationTimeRef={simulationTimeRef}
              isMobile={isMobile}
              showPlanetLabels={showPlanetLabels}
            />
        </Suspense>
      </Canvas>

      <div className="app-sidebar">
        <div className="sidebar-header">
          <div>
            <h1>🌌 Cosmos Explorer</h1>
            <p>太陽系3Dシミュレーター</p>
          </div>

          <button
            className="sidebar-toggle"
            onClick={() => {
              if (showMenu) {
                // ナビゲーションを閉じるときは時間操作も閉じる
                setShowTimeControl(false);
              }

              setShowMenu((prev) => !prev);
            }}
            aria-label={showMenu ? "メニューを閉じる" : "メニューを開く"}
          >
            {showMenu ? "◀" : "▶"}
          </button>
        </div>

        {showMenu && (
          <div className="sidebar-content">
            <div className="sidebar-section">
              <h3>🧭 ナビゲーション</h3>

              <button
                type="button"
                onClick={() => setShowPlanetLabels((prev) => !prev)}
                aria-pressed={showPlanetLabels}
                className="label-toggle-button"
              >
                {showPlanetLabels
                  ? "👁️ 惑星ラベル：ON"
                  : "🙈 惑星ラベル：OFF"}
              </button>

              <div className="sidebar-section planet-navigation">
                <h3>🪐 惑星ナビゲーション</h3>

                <div className="planet-navigation-list">
                  {planets.map((planet) => (
                    <button
                      key={planet.name}
                      className={`planet-nav-button ${
                        selectedPlanet?.name === planet.name ? "active" : ""
                      }`}
                      onClick={() => selectPlanet(planet)}
                      aria-pressed={selectedPlanet?.name === planet.name}
                    >
                      <span
                        className="planet-nav-dot"
                        style={{ backgroundColor: planet.color }}
                      />

                      <span className="planet-nav-name">
                        <strong>{planet.name}</strong>
                        <small>{planet.englishName}</small>
                      </span>

                      <span className="planet-nav-arrow">›</span>
                    </button>
                  ))}
                </div>
              </div>

              <button onClick={() => setSelectedPlanet(null)}>
                ☀️ 太陽系全体に戻る
              </button>

              <button
                onClick={() => setShowTimeControl((prev) => !prev)}
              >
                ⏱️ 時間操作
              </button>

              <button onClick={toggleFullscreen}>
                {isFullscreen ? "🗗 通常表示" : "⛶ フルスクリーン"}
              </button>
            </div>

            <div className="sidebar-section">
              <h3>📸 撮影</h3>

              <select
                value={captureMode}
                onChange={(e) =>
                  setCaptureMode(e.target.value as "space" | "ui")
                }
              >
                <option value="space">🌌 宇宙のみ</option>
                <option value="ui">📋 UI付き</option>
              </select>

              <button onClick={takeScreenshot} disabled={isCapturing}>
                {isCapturing ? "保存中..." : "📸 スクリーンショット"}
              </button>
            </div>

            <div className="sidebar-section">
              <h3>🖱️ 操作方法</h3>

              <p>ドラッグ：視点回転</p>
              <p>スクロール：ズーム</p>
              <p>惑星クリック：詳細表示</p>
            </div>
          </div>
        )}
      </div>

      {selectedPlanet && (
        <div
          key={selectedPlanet.name}
          className="planet-info planet-bottom-sheet"
          style={{
            "--sheet-drag-y": `${sheetDragY}px`,
          } as React.CSSProperties}
        >
          {/* モバイル用スワイプハンドル */}
          <div
            className="sheet-drag-area"
            onPointerDown={handleSheetPointerDown}
            onPointerMove={handleSheetPointerMove}
            onPointerUp={handleSheetPointerUp}
            onPointerCancel={handleSheetPointerCancel}
            aria-label="下にスワイプして閉じる"
          >
            <div className="sheet-handle" />
          </div>

          <button
            className="planet-close"
            onClick={closePlanetSheet}
            aria-label="惑星情報を閉じる"
          >
            ✕
          </button>

          <div className="planet-preview-3d">
            <Canvas
              key={selectedPlanet.name}
              dpr={isMobile ? [1, 1.25] : [1, 2]}
              camera={{
                position: [0, 0, selectedPlanet.ring ? 5 : 3.2],
                fov: 45,
              }}
              gl={{ 
                antialias: !isMobile,
                alpha: true,
                powerPreference: "high-performance",
              }}
            >
              <Suspense fallback={null}>
                <PlanetPreview
                  planet={selectedPlanet}
                  autoRotate={previewAutoRotate}
                  isMobile={isMobile}
                />
              </Suspense>
            </Canvas>
          </div>

          <div className="preview-controls">
            <button
              onClick={() => setPreviewAutoRotate(!previewAutoRotate)}
            >
              {previewAutoRotate ? "⏸ 自動回転OFF" : "▶ 自動回転ON"}
            </button>

            <button
              onClick={() => {
                setSelectedPlanet(null);
                setTimeout(() => setSelectedPlanet(selectedPlanet), 0);
              }}
            >
              🎯 視点リセット
            </button>
          </div>

          <h2>
            {selectedPlanet.name}
            <small> {selectedPlanet.englishName}</small>
          </h2>

          <p className="planet-description">
            {selectedPlanet.description}
          </p>

          <div className="planet-stats">
            <div>
              <span>半径（モデル内）</span>
              <strong>{selectedPlanet.size}</strong>
            </div>

            <div>
              <span>太陽からの距離（モデル内）</span>
              <strong>{selectedPlanet.distance}</strong>
            </div>

            <div>
              <span>公転周期</span>
              <strong>
                {selectedPlanet.orbitalPeriod.toLocaleString("ja-JP")} 日
              </strong>
            </div>

            <div>
              <span>自転速度（モデル設定値）</span>
              <strong>{selectedPlanet.rotationSpeed}</strong>
            </div>
          </div>
        </div>
      )}

      {showMenu && showTimeControl && (
        <div id="time-control-panel" className="time-control-panel">
          <div className="time-control-header">
            <span>⏱️ TIME CONTROL</span>
            <strong>{isPlaying ? "再生中" : "一時停止中"}</strong>
          </div>

          <div className="time-control-buttons">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="play-button"
            >
              {isPlaying ? "⏸ 停止" : "▶ 再生"}
            </button>
            <button
              onClick={() => setDirection((prev) => prev === 1 ? -1 : 1)}
            >
              {direction === 1 ? "⏪ 逆再生" : "⏩ 順再生"}
            </button>

            <select
              value={timeScale}
              onChange={(e) => setTimeScale(Number(e.target.value))}
            >
              <option value={0.1}>1秒 = 1日</option>
              <option value={0.5}>1秒 = 5日</option>
              <option value={1}>1秒 = 10日</option>
              <option value={5}>1秒 = 50日</option>
              <option value={10}>1秒 = 100日</option>
            </select>

            <button
              onClick={() => {
                setTimeScale(1);
                setIsPlaying(true);
                setDirection(1);
                setSelectedPlanet(null);

                simulationTimeRef.current = 0;
                setSimulationTime(0);
              }}
            >
              🔄 リセット
            </button>
          </div>

          <div className="time-speed-indicator">
            <span>シミュレーション速度</span>
            <strong>
              {isPlaying
                ? `${direction === -1 ? "-" : ""}${timeScale * DAYS_PER_SECOND} 日/秒`
                : "停止中"}
            </strong>
          </div>
          
          <div className="simulation-timeline">
            <div className="timeline-header">
              <span>シミュレーション時間</span>
              <strong>{getSimulationDate(simulationTime)}</strong>
            </div>
            
            <div className="timeline-header">
              <span>経過日数</span>
              <strong>
                {simulationTime.toFixed(1)} 日
              </strong>
            </div>

            <input
              type="range"
              min="-3650"
              max="3650"
              step="1"
              value={Math.max(
                -3650,
                Math.min(3650, simulationTime)
              )}
              onChange={(e) =>
                jumpToTime(Number(e.target.value))
              }
            />

            <div className="timeline-labels">
              <span>-10年</span>
              <span>基準日</span>
              <span>+10年</span>
            </div>

            <div className="date-picker">
              <label htmlFor="simulation-date">
                日付を指定
              </label>

              <input
                id="simulation-date"
                type="date"
                value={new Date(
                  BASE_DATE +
                  Math.floor(simulationTime) * MS_PER_DAY
                ).toISOString().slice(0, 10)}
                onChange={(e) => {
                  setIsPlaying(false);
                  jumpToDate(e.target.value);
                }}
              />
            </div>            
          </div>
        </div>
      )}

      {/* モバイル用惑星ナビゲーション */}
      <nav
        className="mobile-planet-nav"
        aria-label="惑星ナビゲーション"
      >
        <button
          className={`mobile-planet-button ${
            selectedPlanet === null ? "active" : ""
          }`}
          onClick={() => setSelectedPlanet(null)}
          aria-pressed={selectedPlanet === null}
        >
          <span className="mobile-planet-icon">☀️</span>
          <span>全体</span>
        </button>

        {planets.map((planet) => (
          <button
            key={planet.name}
            className={`mobile-planet-button ${
              selectedPlanet?.name === planet.name ? "active" : ""
            }`}
            onClick={() => selectPlanet(planet)}
            aria-pressed={selectedPlanet?.name === planet.name}
          >
            <span
              className="mobile-planet-dot"
              style={{
                backgroundColor: planet.color,
              }}
            />
            <span>{planet.name}</span>
          </button>
        ))}
      </nav>

      {/* 宇宙ステータス表示 */}
      <div className="cosmos-status">
        <div className="cosmos-status-indicator">
          <span className="status-pulse" />
          <span>EXPLORING</span>
        </div>

        <div className="cosmos-status-title">
          <span className="status-sun">☀</span>
          <span>
            {selectedPlanet
              ? selectedPlanet.englishName.toUpperCase()
              : "SOLAR SYSTEM"}
          </span>
        </div>

        <div className="cosmos-status-subtitle">
          {selectedPlanet
            ? `${selectedPlanet.name}を観察中`
            : "THE COSMOS IS YOURS TO EXPLORE"}
        </div>
      </div>
    </div>
  );
}

export default App;