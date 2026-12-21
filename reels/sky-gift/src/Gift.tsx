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
import { END, ITEMS, Item, PAUSE, SCENES, SOFT_CUTS, Scene } from "./data";

// Стиль «Слово за головой» (.claude/skills/depth-title-montage). На кадрах с девушкой — только титры,
// на закадровом голосе — полноэкранные перебивки. На «остановитесь» — наезд, пауза и звук интриги.

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const OUT = Easing.bezier(0.16, 1, 0.3, 1);
const WHITE = "#FFFFFF";
const SHADOW =
  "drop-shadow(0 2px 3px rgba(0,0,0,0.45)) drop-shadow(0 0 16px rgba(0,0,0,0.4))";

const fonts = Promise.all(
  (["400", "500", "900"] as const).flatMap((weight) => [
    loadFont({
      family: "MontCyr",
      url: staticFile(`fonts/montserrat-cyrillic-${weight}-normal.woff2`),
      weight,
    }),
    loadFont({
      family: "MontLat",
      url: staticFile(`fonts/montserrat-latin-${weight}-normal.woff2`),
      weight,
    }),
  ]),
);
const FONT = "MontLat, MontCyr, sans-serif";
const WEIGHT = {
  track: 900,
  stop: 900,
  big: 900,
  beam: 900,
  bold: 500,
  thin: 400,
} as const;

// Слово не выходит за безопасную зону (x 55–1025); с обводкой — уже, чтобы петля легла вокруг
const fitCache: Record<string, number> = {};
const fit = (it: Item): number => {
  if (it.kind === "thin" || it.kind === "bold") return it.size;
  const key = it.text + it.at;
  if (!fitCache[key]) {
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = `900 200px ${FONT}`;
    const n = it.text.length;
    const w =
      ([...it.text].reduce((a, c) => a + ctx.measureText(c).width, 0) / 200 -
        0.03 * n) *
      it.size;
    const max = it.align === "left" ? 1010 - it.x : it.oval ? 730 : 830;
    fitCache[key] = it.size * Math.min(1, max / w);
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
  fontFamily: FONT,
  fontWeight: WEIGHT[it.kind],
  fontSize: fit(it),
  lineHeight: 1,
  letterSpacing:
    it.kind !== "thin" && it.kind !== "bold" ? "-0.03em" : "-0.02em",
  color: WHITE,
});

// Обводка от руки: незамкнутая петля рисуется вокруг слова
const Oval: React.FC<{ it: Item; t: number }> = ({ it, t }) => {
  const p = interpolate(t, [0.3, 0.85], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const h = fit(it) * 1.75;
  return (
    <svg
      viewBox="0 0 1000 300"
      preserveAspectRatio="none"
      style={{
        position: "absolute",
        left: 115,
        width: 850,
        height: h,
        top: it.y - h / 2,
        overflow: "visible",
        filter: SHADOW,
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
        <div style={{ ...place(it), filter: SHADOW }}>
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

  if (it.kind === "stop") {
    // Слово влетает на скорости и резко замирает; за паузу буквы еле заметно расходятся
    const p = interpolate(t, [0, 0.3], [0, 1], {
      ...clamp,
      easing: Easing.out(Easing.quad),
    });
    const drift = interpolate(t, [0.3, life], [0, 1], clamp);
    return (
      <div style={wrap}>
        <div style={{ ...place(it), filter: SHADOW }}>
          <div
            style={{
              display: "flex",
              translate: `${(1 - p) * -900}px 0`,
              filter: p < 1 ? `blur(${(1 - p) * 26}px)` : undefined,
            }}
          >
            {chars.map((ch, i) => (
              <span
                key={i}
                style={{
                  translate: `${(i - (chars.length - 1) / 2) * drift * 5}px 0`,
                }}
              >
                {ch}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (it.kind === "beam") {
    // Полоса света проходит слева направо и оставляет за собой слово
    const p = interpolate(t, [0, 0.38], [0, 1], {
      ...clamp,
      easing: Easing.inOut(Easing.cubic),
    });
    const glow = interpolate(t, [0, 0.06, 0.3, 0.46], [0, 1, 1, 0], clamp);
    return (
      <div style={wrap}>
        <div style={{ ...place(it), filter: SHADOW }}>
          <span
            style={{
              clipPath: `inset(-20% ${(1 - p) * 100}% -20% -5%)`,
              display: "inline-block",
            }}
          >
            {it.text}
          </span>
          <div
            style={{
              position: "absolute",
              top: "6%",
              height: "88%",
              width: `${22 * (1 - Math.abs(p - 0.5))}%`,
              left: `${p * 88}%`,
              background: WHITE,
              opacity: glow,
              filter: "blur(7px)",
              boxShadow: "0 0 50px 12px rgba(255,255,255,0.65)",
            }}
          />
        </div>
      </div>
    );
  }

  const step = it.kind === "big" ? 0.028 : 0.014;
  const dur = it.kind === "big" ? 0.3 : 0.24;
  return (
    <div style={wrap}>
      <div style={{ ...place(it), filter: SHADOW }}>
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

// Наезд на «остановитесь»: плавно приближаемся, в паузе камера почти замирает, потом мягко отпускает
const stopZoom = (t: number) => {
  const inn = interpolate(t, [2.75, 3.75], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  const creep = interpolate(t, [3.4, PAUSE.to + 0.3], [0, 0.06], {
    ...clamp,
    easing: Easing.inOut(Easing.sin),
  });
  const back = interpolate(t, [PAUSE.to, PAUSE.to + 1], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  return (
    1 +
    (inn * 0.46 + creep) * (1 - back) +
    interpolate(t, [PAUSE.to + 1, 8.33], [0, 0.03], clamp)
  );
};
// Насколько «темно» в паузе
const hush = (t: number) =>
  interpolate(
    t,
    [3.0, 3.6, PAUSE.to - 0.05, PAUSE.to + 0.35],
    [0, 1, 1, 0],
    clamp,
  );

const Shot: React.FC<{ s: Scene }> = ({ s }) => {
  const local = useCurrentFrame();
  const len = s.to - s.f;
  const t = (s.f + local) / 30;
  const scale = s.zoom
    ? stopZoom(t)
    : interpolate(local, [0, len], s.push, {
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
  const dim = s.dim * interpolate(local, [0, 8], [0.5, 1], clamp);
  const move: React.CSSProperties = {
    width: 1080,
    height: 1920,
    position: "absolute",
    transformOrigin: `${s.ox ?? 540}px ${s.oy ?? 900}px`,
    scale: String(scale),
  };
  const here = ITEMS.filter(
    (i) => i.behind && i.at * 30 < s.to && i.to * 30 > s.f,
  );
  const shade = s.girl
    ? "linear-gradient(180deg, rgba(0,0,0,0.7) 0%, #000 14%, #000 25%, transparent 40%)"
    : s.side === "low"
      ? "linear-gradient(0deg, rgba(0,0,0,0.6) 0%, #000 22%, #000 32%, rgba(0,0,0,0.3) 46%, transparent 56%)"
      : "linear-gradient(180deg, rgba(0,0,0,0.75) 0%, #000 18%, #000 38%, rgba(0,0,0,0.3) 56%, transparent 70%)";
  return (
    <AbsoluteFill
      style={{
        filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
        scale: blur > 0.2 ? "1.04" : undefined,
      }}
    >
      <Video
        src={staticFile(s.src ? `br/${s.src}.mp4` : "source.mp4")}
        trimBefore={s.src ? (s.from ?? 0) : s.f}
        muted
        style={move}
      />
      {s.blurWall ? (
        <AbsoluteFill
          style={{
            overflow: "hidden",
            maskImage: `linear-gradient(180deg, #000 ${s.blurWall}px, transparent ${s.blurWall + 45}px), radial-gradient(ellipse 150px 125px at 525px ${s.blurWall + 110}px, transparent 80%, #000 100%)`,
            maskComposite: "intersect",
          }}
        >
          <Video
            src={staticFile("source.mp4")}
            trimBefore={s.f}
            muted
            style={{ ...move, filter: "blur(75px)" }}
          />
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill style={{ opacity: dim, background: shade }} />
      <Sequence from={-s.f} layout="none">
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
      {s.zoom ? (
        <AbsoluteFill
          style={{
            opacity: hush(t) * 0.8,
            background:
              "radial-gradient(ellipse 62% 46% at 50% 47%, transparent 35%, rgba(0,0,0,0.85) 100%)",
          }}
        />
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
  intrigue: { file: "intrigue", v: 0.3 },
};
const MUSIC = 0.14;
const MUSIC_FROM = 16; // кадры: пауза в начале трека
const Sound: React.FC = () => {
  const cut = (at: number) =>
    SOFT_CUTS.some((f) => Math.abs(f / 30 - at) < 0.5);
  const list: [keyof typeof SFX, number][] = [
    ["air", 0],
    ["hit", 0.3],
    ["air", 2.84],
    ["intrigue", PAUSE.from - 0.1],
    ...SOFT_CUTS.map((f): [keyof typeof SFX, number] => ["air", f / 30 - 0.2]),
    ...ITEMS.filter(
      (i) =>
        i.kind === "big" && !cut(i.at) && !/^(ХАЛАТ|ПОЛОТ|ТАПОЧ)/.test(i.text),
    ).map((i): [keyof typeof SFX, number] => ["air", i.at - 0.08]),
    ...ITEMS.filter((i) => /^(ХАЛАТ|ПОЛОТ|ТАПОЧ)/.test(i.text)).map(
      (i): [keyof typeof SFX, number] => ["key", i.at],
    ),
    ...ITEMS.filter((i) => i.kind === "beam").map(
      (i): [keyof typeof SFX, number] => ["click", i.at + 0.05],
    ),
    ...[36.6, 42.25].map((t): [keyof typeof SFX, number] => ["hit", t]),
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
export const Gift: React.FC = () => {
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
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {SCENES.map((s) => (
        <Sequence
          key={s.f}
          from={s.f}
          durationInFrames={s.to - s.f}
          layout="none"
        >
          <Shot s={s} />
        </Sequence>
      ))}
      {SOFT_CUTS.map((f) => (
        <Light key={f} f={f} power={0.5} />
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
          fontFamily: FONT,
          fontWeight: 500,
          fontSize: 24,
          letterSpacing: "0.04em",
          color: WHITE,
          filter: SHADOW,
          opacity: interpolate(frame, [10, 22], [0, 1], clamp),
        }}
      >
        <span>ЕКАТЕРИНБУРГ</span>
        <span>SKY INFINITY POOL</span>
      </div>
      <Audio src={staticFile("voice.m4a")} />
      <Sound />
      {/* Музыка: на «остановитесь» обрывается, после паузы возвращается */}
      <Audio
        src={staticFile("bg.m4a")}
        trimBefore={MUSIC_FROM}
        volume={(f) =>
          MUSIC *
          interpolate(f, [0, 8, END - 30, END - 1], [0, 1, 1, 0], clamp) *
          interpolate(
            f,
            [
              PAUSE.from * 30 - 6,
              PAUSE.from * 30,
              PAUSE.to * 30,
              PAUSE.to * 30 + 15,
            ],
            [1, 0, 0, 1],
            clamp,
          )
        }
      />
    </AbsoluteFill>
  );
};
