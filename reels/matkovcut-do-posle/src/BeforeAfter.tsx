import { loadFont } from "@remotion/fonts";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  OffthreadVideo,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { Audio } from "@remotion/media";
import type { CSSProperties, ReactNode } from "react";

// Ролик «До / После» для @matkovcut: два видео идут одновременно.
const NICK = "matkovcut";
const INK = "#6e070c";
const PAPER = "#ffffff";

const CYR = "U+0400-04FF";
const LAT = "U+0000-02FF, U+2000-206F";
const RUB = "U+20BD";
const font = (family: string, file: string, unicodeRange: string) =>
  loadFont({
    family,
    url: staticFile(`fonts/${file}-400-normal.woff2`),
    unicodeRange,
  });
font("Great Vibes", "great-vibes-cyrillic", CYR);
font("Great Vibes", "great-vibes-latin", LAT);
font("Mulish", "mulish-cyrillic", CYR);
font("Mulish", "mulish-latin", LAT);
font("Mulish", "mulish-latin-ext", RUB);

const ease = Easing.bezier(0.16, 1, 0.3, 1);
const useIn = (from: number, len: number, easing = ease) =>
  interpolate(useCurrentFrame(), [from, from + len], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });

// Слово «пишется» слева направо
const Script = ({
  children,
  at,
  len,
  style,
}: {
  children: ReactNode;
  at: number;
  len: number;
  style: CSSProperties;
}) => {
  const p = useIn(at, len, Easing.inOut(Easing.quad));
  return (
    <div
      style={{
        position: "absolute",
        fontFamily: "Great Vibes",
        lineHeight: 1,
        whiteSpace: "nowrap",
        padding: 60,
        margin: -60,
        maskImage: `linear-gradient(100deg, #000 ${p * 120 - 20}%, transparent ${p * 120}%)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

const Card = ({
  src,
  box,
  angle,
  p,
  from,
}: {
  src: string;
  box: { left: number; top: number; width: number; height: number };
  angle: number;
  p: number;
  from: number;
}) => {
  const f = useCurrentFrame();
  const sway = Math.sin(f / 55) * 1.5;
  return (
    <div style={{ position: "absolute", ...box, perspective: 1500 }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 32,
          overflow: "hidden",
          opacity: Math.min(1, p * 2),
          transform: `translateX(${(1 - p) * from}px) rotateY(${angle * (1 + (1 - p) * 2) + sway}deg)`,
          boxShadow: "0 18px 44px rgba(110, 7, 12, 0.16)",
        }}
      >
        <OffthreadVideo
          muted
          src={staticFile(src)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </div>
    </div>
  );
};

const Line = ({
  top,
  at,
  children,
  style,
}: {
  top: number;
  at: number;
  children: ReactNode;
  style?: CSSProperties;
}) => {
  const p = useIn(at, 16);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top,
        textAlign: "center",
        opacity: p,
        transform: `translateY(${(1 - p) * 18}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export type BeforeAfterProps = {
  before: string;
  after: string;
  price: string;
};

export const BeforeAfter = ({
  before,
  after: afterSrc,
  price,
}: BeforeAfterProps) => {
  const after = useIn(14, 26);
  return (
    <AbsoluteFill
      style={{
        backgroundColor: PAPER,
        color: INK,
        fontFamily: "Mulish",
        fontSize: 26,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 90,
          right: 90,
          top: 232,
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <span>{NICK}</span>
        <span>монтаж рилс</span>
        <span>2026</span>
      </div>

      <Card
        src={before}
        box={{ left: 80, top: 690, width: 340, height: 604 }}
        angle={14}
        p={1}
        from={0}
      />
      <Card
        src={afterSrc}
        box={{ left: 450, top: 530, width: 530, height: 942 }}
        angle={-14}
        p={after}
        from={500}
      />

      <Script at={-6} len={18} style={{ left: 150, top: 530, fontSize: 130 }}>
        До
      </Script>
      <Script at={20} len={26} style={{ left: 520, top: 330, fontSize: 170 }}>
        После
      </Script>

      <Line top={1535} at={40} style={{ letterSpacing: "0.12em" }}>
        СТОИМОСТЬ МОНТАЖА
      </Line>
      <Line
        top={1580}
        at={45}
        style={{ fontFamily: "Great Vibes", fontSize: 110, lineHeight: 1 }}
      >
        {price}
        <span style={{ fontFamily: "Mulish", fontSize: 60, marginLeft: 18 }}>
          ₽
        </span>
      </Line>
      <Line top={1705} at={52}>
        Для заказа напишите РИЛС
      </Line>
      <Audio src={staticFile(afterSrc)} />
    </AbsoluteFill>
  );
};
