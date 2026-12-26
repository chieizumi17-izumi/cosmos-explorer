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
  CSSProperties,
  PointerEvent as ReactPointerEvent,
} from "react";

import type { Mesh, Group } from "three";

import { toPng } from "html-to-image";
import * as THREE from "three";

import "./App.css";

// ========================================
// Planet Data
// ========================================

type PlanetData = {
  name: string;
  englishName: string;
  color: string;
  size: number;
  distance: number;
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
    rotationSpeed: 0.3,
    orbitalPeriod: 88,
    description: "太陽に最も近い惑星。岩石質の小さな惑星です。",
  },
  {
    name: "金星",
    englishName: "Venus",
    color: "#e6c27a",
    size: 0.45,
    distance: 6,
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
    rotationSpeed: 1,
    orbitalPeriod: 687,
    description: "酸化鉄を含む地表が特徴的な赤い惑星です。",
  },
  {
    name: "木星",
    englishName: "Jupiter",
    color: "#d8a46f",
    size: 1.1,
    distance: 14,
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
    rotationSpeed: 1,
    orbitalPeriod: 59800,
    description: "太陽系で最も外側にある惑星。青い外観が特徴です。",
  },
];

// ========================================
// Constants
// ========================================

const BASE_DATE = Date.UTC(2025, 0, 1);

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const HOURS_PER_DAY = 24;
const DAYS_PER_SECOND = 10;

const QUICK_TIME_RANGE_DAYS = 365;
const QUICK_TIME_MAX_HOURS =
  QUICK_TIME_RANGE_DAYS * HOURS_PER_DAY;

const SYNODIC_MONTH = 29.530588;

const NEW_MOON_REFERENCE = Date.UTC(
  2000,
  0,
  6,
  18,
  14
);

// ========================================
// Date Utilities
// ========================================

const tokyoDateFormatter = new Intl.DateTimeFormat(
  "ja-JP",
  {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  }
);

const tokyoTimeFormatter = new Intl.DateTimeFormat(
  "ja-JP",
  {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }
);

function getCurrentSimulationTime(): number {
  return (Date.now() - BASE_DATE) / MS_PER_DAY;
}

function formatSimulationDateTime(days: number) {
  const date = new Date(
    BASE_DATE + days * MS_PER_DAY
  );

  return {
    dateText: tokyoDateFormatter.format(date),
    timeText: tokyoTimeFormatter.format(date),
  };
}

function getSimulationDate(days: number): string {
  return formatSimulationDateTime(days).dateText;
}

// ========================================
// Moon Phase
// ========================================

function getMoonData(date: Date) {
  const days =
    (date.getTime() - NEW_MOON_REFERENCE) /
    MS_PER_DAY;

  const age =
    ((days % SYNODIC_MONTH) + SYNODIC_MONTH) %
    SYNODIC_MONTH;

  const phase = age / SYNODIC_MONTH;

  const illumination =
    ((1 - Math.cos(phase * Math.PI * 2)) / 2) *
    100;

  let name = "";
  let icon = "";

  if (phase < 0.035 || phase >= 0.965) {
    name = "新月";
    icon = "🌑";
  } else if (phase < 0.215) {
    name = "満ちていく月";
    icon = "🌒";
  } else if (phase < 0.285) {
    name = "上弦の月";
    icon = "🌓";
  } else if (phase < 0.465) {
    name = "満ちていく月";
    icon = "🌔";
  } else if (phase < 0.535) {
    name = "満月";
    icon = "🌕";
  } else if (phase < 0.715) {
    name = "欠けていく月";
    icon = "🌖";
  } else if (phase < 0.785) {
    name = "下弦の月";
    icon = "🌗";
  } else {
    name = "欠けていく月";
    icon = "🌘";
  }

  return {
    age: age.toFixed(1),
    illumination: illumination.toFixed(0),
    name,
    icon,
  };
}

// ========================================
// Texture Paths
// ========================================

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

function usePlanetTexture(name: string) {
  const texture = useTexture(planetTexturePaths[name]);

  texture.colorSpace = THREE.SRGBColorSpace;

  return texture;
}

// ========================================
// Simulation Time
// ========================================

function TimeUpdater({
  timeRef,
  speed,
}: {
  timeRef: React.RefObject<number>;
  speed: number;
}) {
  useFrame((_, delta) => {
    timeRef.current +=
      delta * speed * DAYS_PER_SECOND;
  }, -1);

  return null;
}

// ========================================
// Sun
// ========================================

function Sun({
  simulationTimeRef,
}: {
  simulationTimeRef: React.RefObject<number>;
}) {
  const sunRef = useRef<Mesh>(null);

  useFrame(() => {
    if (sunRef.current) {
      sunRef.current.rotation.y =
        simulationTimeRef.current * 0.02;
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

// ========================================
// Orbit Path
// ========================================

function OrbitPath({ radius }: { radius: number }) {
  const geometry = useMemo(() => {
    const points: THREE.Vector3[] = [];

    for (let i = 0; i <= 128; i++) {
      const angle = (i / 128) * Math.PI * 2;

      points.push(
        new THREE.Vector3(
          Math.cos(angle) * radius,
          0,
          Math.sin(angle) * radius
        )
      );
    }

    return new THREE.BufferGeometry().setFromPoints(
      points
    );
  }, [radius]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  return (
    <lineLoop geometry={geometry}>
      <lineBasicMaterial
        color="#ffffff"
        transparent
        opacity={0.16}
      />
    </lineLoop>
  );
}

// ========================================
// Earth Clouds
// ========================================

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
      throw new Error(
        "Canvas 2D context is unavailable"
      );
    }

    ctx.clearRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    let seed = 54321;

    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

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
      cloudsRef.current.rotation.y =
        simulationTimeRef.current * 0.12;
    } else {
      cloudsRef.current.rotation.y +=
        delta * 0.03;
    }
  });

  return (
    <mesh ref={cloudsRef}>
      <sphereGeometry
        args={[size * 1.025, 64, 64]}
      />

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

// ========================================
// Saturn Rings
// ========================================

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

// ========================================
// Moon
// ========================================

function Moon({
  simulationTimeRef,
}: {
  simulationTimeRef: React.RefObject<number>;
}) {
  const orbitRef = useRef<Group>(null);
  const moonRef = useRef<Mesh>(null);

  const moonTexture = useTexture(
    "/textures/moon.jpg"
  );

  moonTexture.colorSpace = THREE.SRGBColorSpace;

  useFrame(() => {
    const days = simulationTimeRef.current;

    const moonAngle =
      (days / 27.3217) * Math.PI * 2;

    if (orbitRef.current) {
      orbitRef.current.rotation.y = moonAngle;
    }

    if (moonRef.current) {
      moonRef.current.rotation.y = moonAngle;
    }
  });

  return (
    <group>
      <OrbitPath radius={1.15} />

      <group ref={orbitRef}>
        <group position={[1.15, 0, 0]}>
          <mesh ref={moonRef}>
            <sphereGeometry
              args={[0.14, 48, 48]}
            />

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

// ========================================
// Planet Label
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

// ========================================
// Planet
// ========================================

type PlanetProps = {
  data: PlanetData;
  selected: boolean;
  onSelect: (planet: PlanetData) => void;
  registerPlanet: (
    name: string,
    group: Group | null
  ) => void;
  simulationTimeRef: React.RefObject<number>;
  isMobile: boolean;
  showPlanetLabels: boolean;
};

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

  const texture = usePlanetTexture(data.name);

  const displaySize = isMobile
    ? Math.max(data.size, 0.48)
    : data.size;

  const hitSize = isMobile
    ? Math.max(displaySize * 1.5, 0.75)
    : displaySize;

  useFrame(() => {
    const days = simulationTimeRef.current;

    const orbitAngle =
      (days / data.orbitalPeriod) *
      Math.PI *
      2;

    if (orbitRef.current) {
      orbitRef.current.rotation.y = orbitAngle;
    }

    if (planetRef.current) {
      planetRef.current.rotation.y =
        days * data.rotationSpeed * 0.1;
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
                selected
                  ? data.color
                  : "#000000"
              }
              emissiveIntensity={
                selected ? 0.15 : 0
              }
            />
          </mesh>

          {isMobile && (
            <mesh
              onClick={(e) => {
                e.stopPropagation();
                onSelect(data);
              }}
            >
              <sphereGeometry
                args={[hitSize, 24, 24]}
              />

              <meshBasicMaterial
                transparent
                opacity={0}
                depthWrite={false}
                colorWrite={false}
              />
            </mesh>
          )}

          {selected && (
            <mesh>
              <sphereGeometry
                args={[
                  displaySize * 1.12,
                  48,
                  48,
                ]}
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

          {showPlanetLabels && (
            <PlanetLabel
              planet={data}
              selected={selected}
              onSelect={onSelect}
              isMobile={isMobile}
            />
          )}

          {data.name === "地球" && (
            <>
              <EarthClouds
                size={data.size}
                simulationTimeRef={
                  simulationTimeRef
                }
              />

              <Moon
                simulationTimeRef={
                  simulationTimeRef
                }
              />
            </>
          )}

          {data.ring && (
            <SaturnRings size={data.size} />
          )}
        </group>
      </group>
    </>
  );
}

// ========================================
// Camera Controller
// ========================================

type CameraControllerProps = {
  selectedPlanet: PlanetData | null;
  planetRefs: React.RefObject<
    Map<string, Group>
  >;
};

function CameraController({
  selectedPlanet,
  planetRefs,
}: CameraControllerProps) {
  const { camera } = useThree();

  const controlsRef =
    useRef<
      ComponentRef<typeof OrbitControls>
    >(null);

  const previousTarget = useRef(
    new THREE.Vector3()
  );

  const desiredTarget = useRef(
    new THREE.Vector3()
  );

  const desiredPosition = useRef(
    new THREE.Vector3()
  );

  const movementRef = useRef(
    new THREE.Vector3()
  );

  const lastSelected = useRef<
    string | null
  >(null);

  const transitioning = useRef(true);

  useFrame((_, delta) => {
    const controls = controlsRef.current;

    if (!controls) return;

    const selectedName =
      selectedPlanet?.name ?? null;

    if (lastSelected.current !== selectedName) {
      lastSelected.current = selectedName;
      transitioning.current = true;

      previousTarget.current.copy(
        controls.target
      );
    }

    if (!selectedPlanet) {
      desiredTarget.current.set(0, 0, 0);

      desiredPosition.current.set(
        0,
        28,
        42
      );
    } else {
      const planet = planetRefs.current.get(
        selectedPlanet.name
      );

      if (!planet) return;

      planet.getWorldPosition(
        desiredTarget.current
      );

      if (transitioning.current) {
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
        movementRef.current
          .copy(desiredTarget.current)
          .sub(previousTarget.current);

        camera.position.add(
          movementRef.current
        );

        controls.target.add(
          movementRef.current
        );
      }
    }

    if (transitioning.current) {
      const smooth =
        1 - Math.exp(-delta * 2.5);

      camera.position.lerp(
        desiredPosition.current,
        smooth
      );

      controls.target.lerp(
        desiredTarget.current,
        smooth
      );

      if (
        camera.position.distanceTo(
          desiredPosition.current
        ) < 0.05 &&
        controls.target.distanceTo(
          desiredTarget.current
        ) < 0.05
      ) {
        transitioning.current = false;
      }
    }

    previousTarget.current.copy(
      desiredTarget.current
    );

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

// ========================================
// Space Scene
// ========================================

type SpaceSceneProps = {
  selectedPlanet: PlanetData | null;
  onSelectPlanet: (
    planet: PlanetData
  ) => void;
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
  const planetRefs = useRef(
    new Map<string, Group>()
  );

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

      <color
        attach="background"
        args={["#02030a"]}
      />

      <ambientLight
        intensity={isMobile ? 0.8 : 0.2}
      />

      <Stars
        radius={150}
        depth={80}
        count={isMobile ? 2500 : 6000}
        factor={4}
        saturation={0}
        fade
        speed={isMobile ? 0.1 : 0.3}
      />

      <Sun
        simulationTimeRef={simulationTimeRef}
      />

      {planets.map((planet) => (
        <Planet
          key={planet.name}
          data={planet}
          selected={
            selectedPlanet?.name === planet.name
          }
          onSelect={onSelectPlanet}
          registerPlanet={registerPlanet}
          simulationTimeRef={
            simulationTimeRef
          }
          isMobile={isMobile}
          showPlanetLabels={
            showPlanetLabels
          }
        />
      ))}

      <CameraController
        selectedPlanet={selectedPlanet}
        planetRefs={planetRefs}
      />
    </>
  );
}

// ========================================
// Planet Preview
// ========================================

function PlanetPreview({
  planet,
  autoRotate,
  isMobile,
}: {
  planet: PlanetData;
  autoRotate: boolean;
  isMobile: boolean;
}) {
  const texture = usePlanetTexture(
    planet.name
  );

  return (
    <>
      <ambientLight
        intensity={isMobile ? 1 : 0.8}
      />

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

        {planet.ring && (
          <SaturnRings size={1} />
        )}

        {planet.name === "地球" && (
          <EarthClouds size={1} />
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

// ========================================
// App
// ========================================

function App() {
  // ----------------------------------------
  // Initial Simulation Time
  // ----------------------------------------

  const initialSimulationTime = useMemo(
    () => getCurrentSimulationTime(),
    []
  );

  const simulationTimeRef = useRef(
    initialSimulationTime
  );

  const sliderCenterRef = useRef(
    initialSimulationTime
  );

  // ----------------------------------------
  // Planet State
  // ----------------------------------------

  const [
    selectedPlanet,
    setSelectedPlanet,
  ] = useState<PlanetData | null>(null);

  const [
    previewAutoRotate,
    setPreviewAutoRotate,
  ] = useState(true);

  const [
    showPlanetLabels,
    setShowPlanetLabels,
  ] = useState(true);

  // ----------------------------------------
  // Simulation State
  // ----------------------------------------

  const [timeScale, setTimeScale] =
    useState(1);

  const [isPlaying, setIsPlaying] =
    useState(true);

  const [
    simulationTime,
    setSimulationTime,
  ] = useState(initialSimulationTime);

  const [
    direction,
    setDirection,
  ] = useState<1 | -1>(1);

  const [
    showTimeControl,
    setShowTimeControl,
  ] = useState(false);

  const simulationSpeed = isPlaying
    ? timeScale * direction
    : 0;

  // ----------------------------------------
  // UI State
  // ----------------------------------------

  const appRef = useRef<HTMLDivElement>(null);

  const [
    isFullscreen,
    setIsFullscreen,
  ] = useState(false);

  const [
    captureMode,
    setCaptureMode,
  ] = useState<"space" | "ui">("space");

  const [
    isCapturing,
    setIsCapturing,
  ] = useState(false);

  const [showMenu, setShowMenu] =
    useState(false);
    const [showTokyoSky, setShowTokyoSky] = useState(false);
    const [showQuickTime, setShowQuickTime] = useState(true);
    const [showPlanetDock, setShowPlanetDock] = useState(true);

  const isMobile =
    window.innerWidth <= 700;

  // ----------------------------------------
  // Tokyo Clock
  // ----------------------------------------

  const [tokyoNow, setTokyoNow] =
    useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTokyoNow(new Date());
    }, 1000);

    return () =>
      window.clearInterval(timer);
  }, []);

  const tokyoDate =
    tokyoDateFormatter.format(tokyoNow);

  const tokyoTime =
    tokyoTimeFormatter.format(tokyoNow);

  const moonData = getMoonData(tokyoNow);

  // ----------------------------------------
  // Simulation Clock Update
  // ----------------------------------------

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSimulationTime(
        simulationTimeRef.current
      );
    }, 100);

    return () =>
      window.clearInterval(timer);
  }, []);

  const simulationDateTime =
    formatSimulationDateTime(
      simulationTime
    );

  // ========================================
  // Time Actions
  // ========================================

  const jumpToTime = (time: number) => {
    simulationTimeRef.current = time;
    setSimulationTime(time);
  };

  const moveSimulationHours = (
    hours: number
  ) => {
    setIsPlaying(false);

    const minTime =
      sliderCenterRef.current -
      QUICK_TIME_RANGE_DAYS;

    const maxTime =
      sliderCenterRef.current +
      QUICK_TIME_RANGE_DAYS;

    const nextTime =
      simulationTimeRef.current +
      hours / HOURS_PER_DAY;

    jumpToTime(
      Math.max(
        minTime,
        Math.min(maxTime, nextTime)
      )
    );
  };

  const jumpToDate = (
    dateString: string
  ) => {
    if (!dateString) return;

    const targetDate = new Date(
      `${dateString}T00:00:00Z`
    );

    const days =
      (targetDate.getTime() - BASE_DATE) /
      MS_PER_DAY;

    jumpToTime(days);
  };

  const resetSimulation = () => {
    setIsPlaying(false);

    const now = getCurrentSimulationTime();

    sliderCenterRef.current = now;

    jumpToTime(now);
  };

  // ========================================
  // Planet Selection
  // ========================================

  const sheetStartY =
    useRef<number | null>(null);

  const sheetPointerId =
    useRef<number | null>(null);

  const [
    sheetDragY,
    setSheetDragY,
  ] = useState(0);

  const closePlanetSheet = () => {
    setSelectedPlanet(null);
    setSheetDragY(0);

    sheetStartY.current = null;
    sheetPointerId.current = null;
  };

  const selectPlanet = (
    planet: PlanetData
  ) => {
    setSelectedPlanet(planet);
    setSheetDragY(0);

    if (window.innerWidth <= 700) {
      setShowTimeControl(false);
    }
  };

  // ========================================
  // Bottom Sheet Gestures
  // ========================================

  const handleSheetPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>
  ) => {
    sheetStartY.current = e.clientY;
    sheetPointerId.current = e.pointerId;

    setSheetDragY(0);

    e.currentTarget.setPointerCapture(
      e.pointerId
    );
  };

  const handleSheetPointerMove = (
    e: ReactPointerEvent<HTMLDivElement>
  ) => {
    if (
      sheetStartY.current === null ||
      sheetPointerId.current !== e.pointerId
    ) {
      return;
    }

    const distance =
      e.clientY - sheetStartY.current;

    setSheetDragY(
      Math.max(0, distance)
    );
  };

  const handleSheetPointerUp = (
    e: ReactPointerEvent<HTMLDivElement>
  ) => {
    if (
      sheetPointerId.current !== e.pointerId
    ) {
      return;
    }

    if (sheetDragY > 100) {
      closePlanetSheet();
    } else {
      setSheetDragY(0);
    }

    sheetStartY.current = null;
    sheetPointerId.current = null;
  };

  const handleSheetPointerCancel = () => {
    sheetStartY.current = null;
    sheetPointerId.current = null;
    setSheetDragY(0);
  };

  // ========================================
  // Fullscreen
  // ========================================

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(
        document.fullscreenElement ===
          appRef.current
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

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await appRef.current?.requestFullscreen();
      }
    } catch (error) {
      console.error(
        "フルスクリーン切り替え失敗:",
        error
      );

      alert(
        "フルスクリーン表示に切り替えられませんでした。"
      );
    }
  };

  // ========================================
  // Screenshot
  // ========================================

  const takeScreenshot = async () => {
    if (!appRef.current || isCapturing) {
      return;
    }

    setIsCapturing(true);

    try {
      const filename =
        `cosmos-explorer-${Date.now()}.png`;

      if (captureMode === "space") {
        const canvas =
          appRef.current.querySelector(
            "canvas"
          );

        if (!canvas) {
          throw new Error(
            "3D Canvasが見つかりません"
          );
        }

        const blob = await new Promise<Blob>(
          (resolve, reject) => {
            canvas.toBlob((result) => {
              if (result) {
                resolve(result);
              } else {
                reject(
                  new Error(
                    "画像の生成に失敗しました"
                  )
                );
              }
            }, "image/png");
          }
        );

        const url =
          URL.createObjectURL(blob);

        const link =
          document.createElement("a");

        link.href = url;
        link.download = filename;

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(
          () => URL.revokeObjectURL(url),
          1000
        );
      } else {
        const dataUrl = await toPng(
          appRef.current,
          {
            pixelRatio: 1,
            cacheBust: true,
            filter: (node) => {
              if (
                node instanceof HTMLElement
              ) {
                return !node.classList.contains(
                  "app-sidebar"
                );
              }

              return true;
            },
          }
        );

        const link =
          document.createElement("a");

        link.download = filename;
        link.href = dataUrl;

        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    } catch (error) {
      console.error(
        "スクリーンショット保存エラー:",
        error
      );

      alert(
        "スクリーンショットの保存に失敗しました。"
      );
    } finally {
      setIsCapturing(false);
    }
  };

  // ========================================
  // Render
  // ========================================

  return (
    <div className="app" ref={appRef}>
      {/* Main 3D Scene */}

      <Canvas
        dpr={
          isMobile
            ? [1, 1.5]
            : [1, 2]
        }
        camera={{
          position: [0, 28, 42],
          fov: 60,
          near: 0.1,
          far: 500,
        }}
        gl={{
          antialias: !isMobile,
          powerPreference:
            "high-performance",
          preserveDrawingBuffer: true,
        }}
      >
        <Suspense fallback={null}>
          <SpaceScene
            selectedPlanet={
              selectedPlanet
            }
            onSelectPlanet={
              selectPlanet
            }
            timeScale={
              simulationSpeed
            }
            simulationTimeRef={
              simulationTimeRef
            }
            isMobile={isMobile}
            showPlanetLabels={
              showPlanetLabels
            }
          />
        </Suspense>
      </Canvas>

        {/* Unified collapsible control dock */}
        <div className="mobile-control-dock">
          <section className="dock-section">
            <button type="button" className="dock-section-toggle" aria-expanded={showTokyoSky} aria-controls="tokyo-sky-content" onClick={() => setShowTokyoSky(v => !v)}>
              <span>🌙 TOKYO SKY <span className="tokyo-sky-live">LIVE</span></span><span aria-hidden="true">{showTokyoSky ? "▲" : "▼"}</span>
            </button>
            {showTokyoSky && <div id="tokyo-sky-content" className="tokyo-sky-inline">
              <span>{tokyoDate}</span><strong>{tokyoTime} JST</strong>
              <span>{moonData.icon} {moonData.name}</span>
              <span>月齢 {moonData.age} ・ 照明率 {moonData.illumination}%</span>
            </div>}
          </section>
          <section className="dock-section">
            <button type="button" className="dock-section-toggle" aria-expanded={showQuickTime} aria-controls="quick-time-content" onClick={() => setShowQuickTime(v => !v)}>
              <span>⏱️ TIME TRAVEL</span><span aria-hidden="true">{showQuickTime ? "▲" : "▼"}</span>
            </button>
            {showQuickTime && <div id="quick-time-content" className="dock-content">
        <div className="quick-time-control">
          <div className="quick-time-header">
            <span>
              ⏱️ TIME TRAVEL
            </span>

            <span>
              {getSimulationDate(
                simulationTime
              )}
            </span>
          </div>

          <div className="quick-time-actions">
            {/* Previous Hour */}

            <button
              type="button"
              onClick={() =>
                moveSimulationHours(-1)
              }
              aria-label="1時間戻す"
              title="1時間戻す"
            >
              −1h
            </button>

            {/* Play / Pause */}

            <button
              type="button"
              onClick={() =>
                setIsPlaying(
                  (prev) => !prev
                )
              }
              aria-label={
                isPlaying
                  ? "時間を停止"
                  : "時間を再生"
              }
              title={
                isPlaying
                  ? "停止"
                  : "再生"
              }
            >
              {isPlaying
                ? "⏸"
                : "▶"}
            </button>

            {/* Time Slider */}

            <input
              type="range"
              min={
                -QUICK_TIME_MAX_HOURS
              }
              max={
                QUICK_TIME_MAX_HOURS
              }
              step={1}
              value={Math.max(
                -QUICK_TIME_MAX_HOURS,
                Math.min(
                  QUICK_TIME_MAX_HOURS,
                  Math.round(
                    (simulationTime -
                      sliderCenterRef.current) *
                      HOURS_PER_DAY
                  )
                )
              )}
              aria-label="シミュレーション日時"
              onPointerDown={() =>
                setIsPlaying(false)
              }
              onChange={(e) => {
                setIsPlaying(false);

                const nextTime =
                  sliderCenterRef.current +
                  Number(
                    e.target.value
                  ) / HOURS_PER_DAY;

                jumpToTime(nextTime);
              }}
            />

            {/* Next Hour */}

            <button
              type="button"
              onClick={() =>
                moveSimulationHours(1)
              }
              aria-label="1時間進める"
              title="1時間進める"
            >
              +1h
            </button>

            {/* Reset */}

            <button
              type="button"
              className="quick-time-now"
              onClick={
                resetSimulation
              }
              aria-label="現在の日時に戻す"
              title="現在の日時に戻す"
            >
              現在
            </button>
          </div>

          {/* Current Simulation Time */}

          <div className="quick-time-labels">
            <span>1年前</span>

            <strong className="quick-time-current">
              {simulationDateTime.dateText}
              {" "}
              {simulationDateTime.timeText}
              {" JST"}
            </strong>

            <span>1年後</span>
          </div>
        </div>

            </div>}
          </section>
          <section className="dock-section">
            <button type="button" className="dock-section-toggle" aria-expanded={showPlanetDock} aria-controls="planet-dock-content" onClick={() => setShowPlanetDock(v => !v)}>
              <span>🪐 PLANET NAVIGATION</span><span aria-hidden="true">{showPlanetDock ? "▲" : "▼"}</span>
            </button>
            {showPlanetDock && <div id="planet-dock-content" className="dock-content">
        <nav
          className="mobile-planet-nav"
          aria-label="惑星ナビゲーション"
        >
          {planets.map((planet) => (
            <button
              key={planet.name}
              type="button"
              className={`mobile-planet-button ${
                selectedPlanet?.name ===
                planet.name
                  ? "active"
                  : ""
              }`}
              onClick={() =>
                selectPlanet(planet)
              }
              aria-pressed={
                selectedPlanet?.name ===
                planet.name
              }
            >
              <span
                className="mobile-planet-dot"
                style={{
                  backgroundColor:
                    planet.color,
                }}
              />

              <span>
                {planet.name}
              </span>
            </button>
          ))}
        </nav>
            </div>}
          </section>
        </div>
      {/* ========================================
          Sidebar
      ======================================== */}

      <div className="app-sidebar">
        <div className="sidebar-header">
          <div>
            <h1>
              🌌 Cosmos Explorer
            </h1>

            <p>
              太陽系3Dシミュレーター
            </p>
          </div>

          <button
            className="sidebar-toggle"
            onClick={() => {
              if (showMenu) {
                setShowTimeControl(false);
              }

              setShowMenu(
                (prev) => !prev
              );
            }}
            aria-label={
              showMenu
                ? "メニューを閉じる"
                : "メニューを開く"
            }
          >
            {showMenu
              ? "◀"
              : "▶"}
          </button>
        </div>

        {showMenu && (
          <div className="sidebar-content">
            <div className="sidebar-section">
              <h3>
                🧭 ナビゲーション
              </h3>

              <button
                type="button"
                className="label-toggle-button"
                onClick={() =>
                  setShowPlanetLabels(
                    (prev) => !prev
                  )
                }
                aria-pressed={
                  showPlanetLabels
                }
              >
                {showPlanetLabels
                  ? "👁️ 惑星ラベル：ON"
                  : "🙈 惑星ラベル：OFF"}
              </button>

              <div className="sidebar-section planet-navigation">
                <h3>
                  🪐 惑星ナビゲーション
                </h3>

                <div className="planet-navigation-list">
                  {planets.map(
                    (planet) => (
                      <button
                        key={planet.name}
                        type="button"
                        className={`planet-nav-button ${
                          selectedPlanet?.name ===
                          planet.name
                            ? "active"
                            : ""
                        }`}
                        onClick={() =>
                          selectPlanet(
                            planet
                          )
                        }
                        aria-pressed={
                          selectedPlanet?.name ===
                          planet.name
                        }
                      >
                        <span
                          className="planet-nav-dot"
                          style={{
                            backgroundColor:
                              planet.color,
                          }}
                        />

                        <span className="planet-nav-name">
                          <strong>
                            {planet.name}
                          </strong>

                          <small>
                            {planet.englishName}
                          </small>
                        </span>

                        <span className="planet-nav-arrow">
                          ›
                        </span>
                      </button>
                    )
                  )}
                </div>
              </div>

              <button
                onClick={() =>
                  setSelectedPlanet(null)
                }
              >
                ☀️ 太陽系全体に戻る
              </button>

              <button
                onClick={() =>
                  setShowTimeControl(
                    (prev) => !prev
                  )
                }
              >
                ⏱️ 時間操作
              </button>

              <button
                onClick={
                  toggleFullscreen
                }
              >
                {isFullscreen
                  ? "🗗 通常表示"
                  : "⛶ フルスクリーン"}
              </button>
            </div>

            <div className="sidebar-section">
              <h3>📸 撮影</h3>

              <select
                value={captureMode}
                onChange={(e) =>
                  setCaptureMode(
                    e.target.value as
                      | "space"
                      | "ui"
                  )
                }
              >
                <option value="space">
                  🌌 宇宙のみ
                </option>

                <option value="ui">
                  📋 UI付き
                </option>
              </select>

              <button
                onClick={
                  takeScreenshot
                }
                disabled={
                  isCapturing
                }
              >
                {isCapturing
                  ? "保存中..."
                  : "📸 スクリーンショット"}
              </button>
            </div>

            <div className="sidebar-section">
              <h3>
                🖱️ 操作方法
              </h3>

              <p>
                ドラッグ：視点回転
              </p>

              <p>
                スクロール：ズーム
              </p>

              <p>
                惑星クリック：詳細表示
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ========================================
          Planet Information
      ======================================== */}

      {selectedPlanet && (
        <div
          key={selectedPlanet.name}
          className="planet-info planet-bottom-sheet"
          style={
            {
              "--sheet-drag-y":
                `${sheetDragY}px`,
            } as CSSProperties
          }
        >
          <div
            className="sheet-drag-area"
            onPointerDown={
              handleSheetPointerDown
            }
            onPointerMove={
              handleSheetPointerMove
            }
            onPointerUp={
              handleSheetPointerUp
            }
            onPointerCancel={
              handleSheetPointerCancel
            }
            aria-label="下にスワイプして閉じる"
          >
            <div className="sheet-handle" />
          </div>

          <button
            className="planet-close"
            onClick={
              closePlanetSheet
            }
            aria-label="惑星情報を閉じる"
          >
            ✕
          </button>

          <div className="planet-preview-3d">
            <Canvas
              key={
                selectedPlanet.name
              }
              dpr={
                isMobile
                  ? [1, 1.25]
                  : [1, 2]
              }
              camera={{
                position: [
                  0,
                  0,
                  selectedPlanet.ring
                    ? 5
                    : 3.2,
                ],
                fov: 45,
              }}
              gl={{
                antialias:
                  !isMobile,
                alpha: true,
                powerPreference:
                  "high-performance",
              }}
            >
              <Suspense fallback={null}>
                <PlanetPreview
                  planet={
                    selectedPlanet
                  }
                  autoRotate={
                    previewAutoRotate
                  }
                  isMobile={
                    isMobile
                  }
                />
              </Suspense>
            </Canvas>
          </div>

          <div className="preview-controls">
            <button
              onClick={() =>
                setPreviewAutoRotate(
                  (prev) => !prev
                )
              }
            >
              {previewAutoRotate
                ? "⏸ 自動回転OFF"
                : "▶ 自動回転ON"}
            </button>

            <button
              onClick={() => {
                setSelectedPlanet(null);

                setTimeout(
                  () =>
                    setSelectedPlanet(
                      selectedPlanet
                    ),
                  0
                );
              }}
            >
              🎯 視点リセット
            </button>
          </div>

          <h2>
            {selectedPlanet.name}

            <small>
              {selectedPlanet.englishName}
            </small>
          </h2>

          <p className="planet-description">
            {selectedPlanet.description}
          </p>

          <div className="planet-stats">
            <div>
              <span>
                半径（モデル内）
              </span>

              <strong>
                {selectedPlanet.size}
              </strong>
            </div>

            <div>
              <span>
                太陽からの距離（モデル内）
              </span>

              <strong>
                {selectedPlanet.distance}
              </strong>
            </div>

            <div>
              <span>
                公転周期
              </span>

              <strong>
                {selectedPlanet.orbitalPeriod.toLocaleString(
                  "ja-JP"
                )}{" "}
                日
              </strong>
            </div>

            <div>
              <span>
                自転速度（モデル設定値）
              </span>

              <strong>
                {selectedPlanet.rotationSpeed}
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* ========================================
          Detailed Time Control
      ======================================== */}

      {showMenu && showTimeControl && (
        <div
          id="time-control-panel"
          className="time-control-panel"
        >
          <div className="time-control-header">
            <span>
              ⏱️ TIME CONTROL
            </span>

            <strong>
              {isPlaying
                ? "再生中"
                : "一時停止中"}
            </strong>
          </div>

          <div className="time-control-buttons">
            <button
              className="play-button"
              onClick={() =>
                setIsPlaying(
                  (prev) => !prev
                )
              }
            >
              {isPlaying
                ? "⏸ 停止"
                : "▶ 再生"}
            </button>

            <button
              onClick={() =>
                setDirection(
                  (prev) =>
                    prev === 1
                      ? -1
                      : 1
                )
              }
            >
              {direction === 1
                ? "⏪ 逆再生"
                : "⏩ 順再生"}
            </button>

            <select
              value={timeScale}
              onChange={(e) =>
                setTimeScale(
                  Number(
                    e.target.value
                  )
                )
              }
            >
              <option value={0.1}>
                1秒 = 1日
              </option>

              <option value={0.5}>
                1秒 = 5日
              </option>

              <option value={1}>
                1秒 = 10日
              </option>

              <option value={5}>
                1秒 = 50日
              </option>

              <option value={10}>
                1秒 = 100日
              </option>
            </select>

            <button
              onClick={() => {
                setTimeScale(1);
                setIsPlaying(true);
                setDirection(1);
                setSelectedPlanet(null);

                sliderCenterRef.current =
                  getCurrentSimulationTime();

                jumpToTime(
                  sliderCenterRef.current
                );
              }}
            >
              🔄 リセット
            </button>
          </div>

          <div className="time-speed-indicator">
            <span>
              シミュレーション速度
            </span>

            <strong>
              {isPlaying
                ? `${
                    direction === -1
                      ? "-"
                      : ""
                  }${
                    timeScale *
                    DAYS_PER_SECOND
                  } 日/秒`
                : "停止中"}
            </strong>
          </div>

          <div className="simulation-timeline">
            <div className="timeline-header">
              <span>
                シミュレーション時間
              </span>

              <strong>
                {getSimulationDate(
                  simulationTime
                )}
              </strong>
            </div>

            <div className="timeline-header">
              <span>
                経過日数
              </span>

              <strong>
                {simulationTime.toFixed(
                  1
                )}{" "}
                日
              </strong>
            </div>

            <input
              type="range"
              min="-3650"
              max="3650"
              step="1"
              value={Math.max(
                -3650,
                Math.min(
                  3650,
                  simulationTime
                )
              )}
              onChange={(e) => {
                setIsPlaying(false);

                jumpToTime(
                  Number(
                    e.target.value
                  )
                );
              }}
              aria-label="詳細シミュレーション時間"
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
                    Math.floor(
                      simulationTime
                    ) *
                      MS_PER_DAY
                )
                  .toISOString()
                  .slice(0, 10)}
                onChange={(e) => {
                  setIsPlaying(false);

                  jumpToDate(
                    e.target.value
                  );
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ========================================
          Cosmos Status
      ======================================== */}

      <div className="cosmos-status">
        <div className="cosmos-status-indicator">
          <span className="status-pulse" />
          <span>EXPLORING</span>
        </div>

        <div className="cosmos-status-title">
          <span className="status-sun">
            ☀
          </span>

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