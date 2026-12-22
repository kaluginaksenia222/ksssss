import React, { useEffect, useState } from "react";
import { Audio, Video } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  OffthreadVideo,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/fonts";
import { CARD_EDGE } from "./card-edge";
import {
  CARD_FROM,
  END,
  HOOK,
  ITEMS,
  Item,
  SCENES,
  SOFT_CUTS,
  Scene,
} from "./data";

// Стиль «Слово за головой» (.claude/skills/depth-title-montage). Хук — слово вытягивается из-за пригласительного.

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const WHITE = "#FFFFFF";
// Ни затемнения видео, ни тени у букв: читаемость — за счёт места в кадре

// Заголовки — узкий Sofia Sans, мелкий текст и подписи — Montserrat
const face = (family: string, file: string, weight: string) =>
  loadFont({
    family,
    url: staticFile(`fonts/${file}-${weight}-normal.woff2`),
    weight,
  });
const fonts = Promise.all([
  face("SofiaCyr", "sofia-sans-extra-condensed-cyrillic", "700"),
  face("SofiaLat", "sofia-sans-extra-condensed-latin", "700"),
  ...["500"].flatMap((w) => [
    face("MontCyr", "montserrat-cyrillic", w),
    face("MontLat", "montserrat-latin", w),
  ]),
]);
const FONT = "SofiaLat, SofiaCyr, sans-serif";
const SMALL = "MontLat, MontCyr, sans-serif";
const WEIGHT = {
  track: 700,
  big: 700,
  beam: 700,
  bold: 500,
  thin: 500,
} as const;
const isSmall = (it: Item) => it.kind === "thin" || it.kind === "bold";

// Слово не выходит за безопасную зону (x 55–1025); с обводкой — уже, чтобы петля легла вокруг
const fitCache: Record<string, number> = {};
const widthOf: Record<string, number> = {};
const fit = (it: Item): number => {
  if (it.kind === "thin" || it.kind === "bold") return it.size;
  const key = it.text + it.at;
  if (!fitCache[key]) {
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = `700 200px ${FONT}`;
    const n = it.text.length;
    const w =
      ([...it.text].reduce((a, c) => a + ctx.measureText(c).width, 0) / 200 +
        0.01 * n) *
      it.size;
    const max = it.align === "left" ? 1010 - it.x : it.oval ? 730 : 830;
    fitCache[key] = it.size * Math.min(1, max / w);
    widthOf[key] = Math.min(max, w);
  }
  return fitCache[key];
};

const place = (it: Item): React.CSSProperties => ({
  position: "absolute",
  top: it.y,
  left: it.align === "right" ? undefined : it.x,
  right: it.align === "right" ? 1080 - it.x : undefined,
  translate: it.align ? "0 -50%" : "-50% -50%",
  whiteSpace: "pre",
  fontFamily: isSmall(it) ? SMALL : FONT,
  fontWeight: WEIGHT[it.kind],
  fontSize: fit(it),
  lineHeight: 1,
  letterSpacing: isSmall(it) ? "-0.02em" : "0.01em",
  color: WHITE,
});

// Обводка от руки: незамкнутая петля рисуется вокруг слова
const Oval: React.FC<{ it: Item; t: number }> = ({ it, t }) => {
  const p = interpolate(t, [0.3, 0.85], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const h = fit(it) * 1.6;
  const w = widthOf[it.text + it.at] + 150;
  return (
    <svg
      viewBox="0 0 1000 300"
      preserveAspectRatio="none"
      style={{
        position: "absolute",
        left: it.x - w / 2,
        width: w,
        height: h,
        top: it.y - h / 2,
        overflow: "visible",
      }}
    >
      <path
        d="M 930 70 C 760 -5 300 -10 110 62 C -55 130 20 238 250 272 C 520 305 880 280 965 190 C 1020 120 900 40 690 22"
        fill="none"
        stroke={WHITE}
        strokeWidth={4}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        pathLength={1}
        strokeDasharray={`${p} 2`}
        opacity={p > 0 ? 1 : 0}
      />
    </svg>
  );
};

const Text: React.FC<{ it: Item }> = ({ it }) => {
  const { fps } = useVideoConfig();
  const t = useCurrentFrame() / fps - it.at;
  const life = it.to - it.at;
  if (t < 0 || t >= life) return null;
  const out = interpolate(t, [life - 0.12, life], [0, 1], clamp);
  const wrap: React.CSSProperties = {
    opacity: 1 - out,
    filter: out > 0 ? `blur(${out * 14}px)` : undefined,
  };
  const chars = [...it.text];

  if (it.kind === "track") {
    // Хук: буквы съезжаются от краёв к середине. В первом кадре слово уже читается.
    const p = interpolate(t, [0, 0.55], [0.35, 1], { ...clamp, easing: OUT });
    return (
      <div style={wrap}>
        <div style={{ ...place(it) }}>
          {chars.map((ch, i) => (
            <span
              key={i}
              style={{
                display: "inline-block",
                translate: `${(i - (chars.length - 1) / 2) * (1 - p) * 22}px 0`,
                filter: p < 1 ? `blur(${(1 - p) * 5}px)` : undefined,
              }}
            >
              {ch}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (it.kind === "beam") {
    // Слово мягко открывается слева направо, без световой плашки
    const p = interpolate(t, [0, 0.38], [0, 1], {
      ...clamp,
      easing: Easing.inOut(Easing.cubic),
    });
    const mask =
      p < 1
        ? `linear-gradient(90deg, #000 ${p * 125 - 25}%, transparent ${p * 125}%)`
        : undefined;
    return (
      <div style={wrap}>
        <div style={place(it)}>
          <span style={{ maskImage: mask, display: "inline-block" }}>
            {it.text}
          </span>
        </div>
      </div>
    );
  }

  const step = it.kind === "big" ? 0.028 : 0.014;
  const dur = it.kind === "big" ? 0.3 : 0.24;
  return (
    <div style={wrap}>
      <div style={{ ...place(it) }}>
        {chars.map((ch, i) => {
          const p = interpolate(t - i * step, [0, dur], [0, 1], {
            ...clamp,
            easing: OUT,
          });
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                opacity: p,
                translate:
                  it.kind === "big"
                    ? `${(1 - p) * 46}px 0`
                    : `0 ${(1 - p) * 14}px`,
                filter:
                  p < 1
                    ? `blur(${(1 - p) * (it.kind === "big" ? 18 : 7)}px)`
                    : undefined,
              }}
            >
              {ch === " " ? "\u00A0" : ch}
            </span>
          );
        })}
      </div>
      {it.oval ? <Oval it={it} t={t} /> : null}
    </div>
  );
};

// ─── Хук: слово вытягивается вверх из-за пригласительного, камера ныряет в карточку ───
const ORIGIN = 1050; // точка наезда по высоте — середина карточки
const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const dive = interpolate(t, [1.6, HOOK / 30], [0, 1], {
    ...clamp,
    easing: Easing.in(Easing.cubic),
  });
  const scale = interpolate(t, [0, 1.7], [1.1, 1.14], clamp) + dive * 3.2;
  const ox = interpolate(dive, [0, 1], [0, 430]);
  const [k, b] = CARD_EDGE[Math.min(frame, CARD_EDGE.length - 1)];
  const edge = (x: number) =>
    ORIGIN + (k * (ox + (x - ox) / scale) + b - ORIGIN) * scale;
  const tilt = (Math.atan(k) * 180) / Math.PI;
  const rise = (from: number) =>
    interpolate(t, [from, from + 0.5], [0, 1], { ...clamp, easing: OUT });
  const a = rise(-0.06);
  const c = rise(0.42);
  const gone = interpolate(t, [1.58, 1.72], [0, 1], clamp);
  const word: React.CSSProperties = {
    position: "absolute",
    left: 130,
    fontFamily: FONT,
    fontWeight: 700,
    fontSize: 205,
    lineHeight: 1,
    letterSpacing: "0.01em",
    color: WHITE,
    whiteSpace: "pre",
    transformOrigin: "0 50%",
  };
  return (
    <AbsoluteFill
      style={{ filter: dive > 0.05 ? `blur(${dive * 16}px)` : undefined }}
    >
      <Video
        src={staticFile("source.mp4")}
        trimBefore={CARD_FROM}
        muted
        style={{
          width: 1080,
          height: 1920,
          position: "absolute",
          transformOrigin: `${ox}px ${ORIGIN}px`,
          scale: String(scale),
        }}
      />
      <AbsoluteFill
        style={{
          clipPath: `polygon(0px 0px, 1080px 0px, 1080px ${edge(1080)}px, 0px ${edge(0)}px)`,
          opacity: 1 - gone,
          filter: gone > 0 ? `blur(${gone * 14}px)` : undefined,
        }}
      >
        <div
          style={{
            ...word,
            top: 505 + (1 - a) * 330 - c * 165,
            rotate: `${(1 - a) * tilt}deg`,
          }}
        >
          ЧТО
        </div>
        <div
          style={{
            ...word,
            top: 505 + (1 - c) * 400,
            rotate: `${(1 - c) * tilt}deg`,
          }}
        >
          ПОДАРИТЬ?
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Shot: React.FC<{ s: Scene }> = ({ s }) => {
  const local = useCurrentFrame();
  const len = s.to - s.f;
  const scale = interpolate(local, [0, len], s.push, {
    ...clamp,
    easing: Easing.inOut(Easing.sin),
  });
  const inBlur = SOFT_CUTS.includes(s.f)
    ? interpolate(local, [0, 9], [26, 0], { ...clamp, easing: OUT })
    : 0;
  const outBlur = SOFT_CUTS.includes(s.to)
    ? interpolate(local, [len - 5, len], [0, 22], clamp)
    : 0;
  const blur = inBlur + outBlur;
  const move: React.CSSProperties = {
    width: 1080,
    height: 1920,
    position: "absolute",
    transformOrigin: `${s.ox ?? 540}px ${s.oy ?? 900}px`,
    scale: String(scale),
  };
  const here = ITEMS.filter(
    (i) => i.behind && i.at * 30 < s.to + HOOK && i.to * 30 > s.f + HOOK,
  );
  return (
    <AbsoluteFill
      style={{
        filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
        scale: blur > 0.2 ? "1.04" : undefined,
      }}
    >
      <Video
        src={staticFile("source.mp4")}
        trimBefore={s.f}
        muted
        style={move}
      />
      <Sequence from={-s.f - HOOK} layout="none">
        {here.map((it) => (
          <Text key={it.text + it.at} it={it} />
        ))}
      </Sequence>
      {s.fg ? (
        <Sequence
          from={(s.fgFrom ?? s.f) - s.f}
          durationInFrames={(s.fgTo ?? s.to) - (s.fgFrom ?? s.f)}
          layout="none"
        >
          <OffthreadVideo
            transparent
            src={staticFile(`fg_${s.fg}.webm`)}
            muted
            style={move}
          />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};

const Light: React.FC<{ f: number; power: number }> = ({ f, power }) => {
  const k = useCurrentFrame() - f;
  if (k < -4 || k > 12) return null;
  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 50% 35%, #fff 0%, rgba(255,255,255,0.55) 75%)",
        opacity: interpolate(k, [-4, 0, 12], [0, power, 0], clamp),
      }}
    />
  );
};

// ─── Звук ───
const SFX = {
  air: { file: "whoosh-short", v: 0.1 },
  hit: { file: "impact-bass-1", v: 0.065 },
  click: { file: "click-soft", v: 0.13 },
  key: { file: "key-press", v: 0.16 },
};
const MUSIC = 0.14;
const MUSIC_FROM = 16; // кадры: пауза в начале трека
const Sound: React.FC = () => {
  const cut = (at: number) =>
    SOFT_CUTS.some((f) => Math.abs((f + HOOK) / 30 - at) < 0.5);
  const list: [keyof typeof SFX, number][] = [
    // Хук: слово выходит из карточки дважды, потом камера ныряет в карточку
    ["air", 0],
    ["click", 0.14],
    ["air", 0.4],
    ["click", 0.6],
    ["air", 1.58],
    ["hit", HOOK / 30],
    ...SOFT_CUTS.map((f): [keyof typeof SFX, number] => [
      "air",
      (f + HOOK) / 30 - 0.2,
    ]),
    ...ITEMS.filter((i) => i.kind === "big" && !cut(i.at)).map(
      (i): [keyof typeof SFX, number] => ["air", i.at - 0.08],
    ),
    ...ITEMS.filter((i) => i.kind === "beam").map(
      (i): [keyof typeof SFX, number] => ["click", i.at + 0.05],
    ),
  ];
  return (
    <>
      {list.map(([k, at], i) => (
        <Sequence
          key={i}
          name={`SFX ${k}`}
          from={Math.max(0, Math.round(at * 30))}
          durationInFrames={66}
          layout="none"
        >
          <Audio src={staticFile(`sfx/${SFX[k].file}.wav`)} volume={SFX[k].v} />
        </Sequence>
      ))}
    </>
  );
};

export const FRAMES = END;
export const Invite: React.FC = () => {
  const [handle] = useState(() => delayRender("fonts"));
  const [ready, setReady] = useState(false);
  const frame = useCurrentFrame();
  useEffect(() => {
    fonts.then(() => setReady(true));
  }, []);
  // Слова измеряем (fit) только когда шрифт уже загружен
  useEffect(() => {
    if (ready) continueRender(handle);
  }, [ready, handle]);
  if (!ready) return null;
  return (
    <AbsoluteFill lang="ru" style={{ backgroundColor: "#000" }}>
      <Sequence durationInFrames={HOOK} layout="none">
        <Hook />
      </Sequence>
      {SCENES.map((s) => (
        <Sequence
          key={s.f}
          from={s.f + HOOK}
          durationInFrames={s.to - s.f}
          layout="none"
        >
          <Shot s={s} />
        </Sequence>
      ))}
      {SOFT_CUTS.map((f) => (
        <Light key={f} f={f + HOOK} power={0.5} />
      ))}
      {ITEMS.filter((i) => !i.behind).map((it) => (
        <Text key={it.text + it.at} it={it} />
      ))}
      <div
        style={{
          position: "absolute",
          top: 240,
          left: 70,
          right: 70,
          display: "flex",
          justifyContent: "space-between",
          fontFamily: SMALL,
          fontWeight: 500,
          fontSize: 24,
          letterSpacing: "0.04em",
          color: WHITE,
          opacity: interpolate(frame, [10, 22], [0, 1], clamp),
        }}
      >
        <span>ЕКАТЕРИНБУРГ</span>
        <span>SKY INFINITY POOL</span>
      </div>
      <Sequence from={HOOK} layout="none">
        <Audio src={staticFile("voice.m4a")} />
      </Sequence>
      <Sound />
      {/* Музыка: в хуке без голоса чуть громче, под речью тише */}
      <Audio
        src={staticFile("bg.m4a")}
        trimBefore={MUSIC_FROM}
        volume={(f) =>
          MUSIC *
          interpolate(f, [0, 8, END - 30, END - 1], [0, 1, 1, 0], clamp) *
          interpolate(f, [HOOK - 8, HOOK + 4], [2, 1], clamp)
        }
      />
    </AbsoluteFill>
  );
};
