import React, { useEffect, useState } from "react";
import { Audio, Video } from "@remotion/media";
import {
  AbsoluteFill,
  Img,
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
import { END, ITEMS, Item, MESSAGE, SCENES, SOFT_CUTS, Scene } from "./data";

// Стиль «Слово за головой» (.claude/skills/depth-title-montage).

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
  rise: 700,
  water: 700,
  steam: 700,
  park: 700,
  count: 700,
  flip: 700,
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

  if (it.kind === "rise") {
    // Слово поднимается из-за линии горизонта, как солнце
    const p = interpolate(t, [0, 0.7], [0, 1], { ...clamp, easing: OUT });
    const y = it.clip ?? 1920;
    return (
      <AbsoluteFill
        style={{
          ...wrap,
          maskImage: `linear-gradient(180deg, #000 ${y - 25}px, transparent ${y + 10}px)`,
        }}
      >
        <div style={{ ...place(it), top: it.y + (1 - p) * 330 }}>{it.text}</div>
      </AbsoluteFill>
    );
  }

  if (it.kind === "water" || it.kind === "steam") {
    return (
      <div style={wrap}>
        <div style={place(it)}>
          {chars.map((ch, i) => {
            const water = it.kind === "water";
            const lag = water ? i * 0.03 : ((i * 7) % 5) * 0.035;
            const p = interpolate(t - lag, [0, water ? 0.4 : 0.45], [0, 1], {
              ...clamp,
              easing: OUT,
            });
            const wave = water ? 5 + 16 * Math.exp(-t * 2.2) : 0;
            const ph = t * 5.5 - i * 0.75;
            return (
              <span
                key={i}
                style={{
                  display: "inline-block",
                  opacity: p,
                  translate: `0 ${(1 - p) * 60 + Math.sin(ph) * wave}px`,
                  rotate: `${Math.cos(ph) * wave * 0.22}deg`,
                  filter:
                    p < 1
                      ? `blur(${(1 - p) * (water ? 14 : 34)}px)`
                      : undefined,
                }}
              >
                {ch === " " ? "\u00A0" : ch}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  if (it.kind === "park") {
    // Слово заезжает справа, тормозит и чуть откатывается
    const p = interpolate(t, [0, 0.5], [0, 1], {
      ...clamp,
      easing: Easing.out(Easing.cubic),
    });
    const settle =
      t > 0.42 ? Math.sin((t - 0.42) * 13) * Math.exp(-(t - 0.42) * 9) : 0;
    return (
      <div style={wrap}>
        <div style={place(it)}>
          <span
            style={{
              display: "inline-block",
              transformOrigin: "50% 100%",
              transform: `translateX(${(1 - p) * 880}px) skewX(${(1 - p) * -16 + settle * 9}deg)`,
              filter: p < 0.98 ? `blur(${(1 - p) * 12}px)` : undefined,
            }}
          >
            {it.text}
          </span>
        </div>
      </div>
    );
  }

  if (it.kind === "count") {
    const [from, dur] = it.count ?? [0, 0.5];
    const [num, ...rest] = it.text.split(" ");
    const p = interpolate(t, [0, dur], [0, 1], {
      ...clamp,
      easing: Easing.out(Easing.quad),
    });
    const n = Math.round(from + (Number(num) - from) * p);
    const word = rest.join(" ");
    const w = interpolate(t, [dur + 0.05, dur + 0.35], [0, 1], {
      ...clamp,
      easing: OUT,
    });
    return (
      <div style={wrap}>
        <div style={place(it)}>
          {/* Место под число занято сразу, чтобы слово рядом не прыгало */}
          <span style={{ position: "relative", display: "inline-block" }}>
            <span style={{ visibility: "hidden" }}>{num}</span>
            <span
              style={{
                position: "absolute",
                right: 0,
                top: 0,
                opacity: interpolate(t, [0, 0.08], [0, 1], clamp),
              }}
            >
              {n}
            </span>
          </span>
          {word ? (
            <span
              style={{
                display: "inline-block",
                opacity: w,
                translate: `${(1 - w) * 46}px 0`,
                filter: w < 1 ? `blur(${(1 - w) * 16}px)` : undefined,
              }}
            >
              {"\u00A0" + word}
            </span>
          ) : null}
        </div>
      </div>
    );
  }

  if (it.kind === "flip") {
    // Дни недели перелистываются вверх и останавливаются на слове
    const list = [...(it.flip ?? []), it.text];
    const each = 0.1;
    const k = Math.min(list.length - 1, Math.floor(t / each));
    const last = k === list.length - 1;
    const p = interpolate(t - k * each, [0, last ? 0.25 : each * 0.7], [0, 1], {
      ...clamp,
      easing: OUT,
    });
    return (
      <div style={wrap}>
        <div style={place(it)}>
          <span
            style={{
              display: "inline-block",
              opacity: p,
              translate: `0 ${(1 - p) * 55}px`,
              filter: p < 1 ? `blur(${(1 - p) * 8}px)` : undefined,
            }}
          >
            {list[k]}
          </span>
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

// Наезд на героиню на первом слове, отъезд — когда заголовок уходит
const introZoom = (t: number) => {
  const ease = { ...clamp, easing: Easing.inOut(Easing.cubic) };
  const inn = interpolate(t, [0, 1.15], [0, 0.25], ease);
  const back = interpolate(t, [1.4, 2.25], [1, 0], ease);
  return 1 + inn * back + interpolate(t, [2.25, 5.27], [0, 0.04], clamp);
};

// Дождь из пригласительных за спиной героини: быстро влетают сверху, зависают
// в замедлении и на конце «ПОДАРКИ» падают вниз. Рисуются под маской героини.
// x, y — место посередине зависания; far — размытие дальних.
const RAIN = [
  {
    src: "front",
    x: 112,
    y: 405,
    w: 215,
    r: -25,
    rx: 35,
    ry: 0,
    far: 3,
    at: 0.22,
  },
  {
    src: "back",
    x: 968,
    y: 395,
    w: 225,
    r: 20,
    rx: 0,
    ry: 40,
    far: 3,
    at: 0.36,
  },
  {
    src: "back",
    x: 205,
    y: 800,
    w: 318,
    r: -14,
    rx: 0,
    ry: 28,
    far: 0,
    at: 0.3,
  },
  {
    src: "front",
    x: 876,
    y: 780,
    w: 330,
    r: 14,
    rx: -25,
    ry: 0,
    far: 0,
    at: 0.42,
  },
  {
    src: "front",
    x: 105,
    y: 1120,
    w: 265,
    r: 24,
    rx: 0,
    ry: -42,
    far: 1,
    at: 0.5,
  },
  {
    src: "back",
    x: 985,
    y: 1130,
    w: 275,
    r: -20,
    rx: 38,
    ry: 0,
    far: 1,
    at: 0.26,
  },
];
const Rain: React.FC = () => {
  const t = useCurrentFrame() / 30;
  return (
    <AbsoluteFill>
      {RAIN.map((c, i) => {
        if (t < c.at) return null;
        const dir = i % 2 ? 1 : -1;
        const inn = interpolate(t - c.at, [0, 0.5], [1, 0], {
          ...clamp,
          easing: Easing.out(Easing.cubic),
        });
        const drop = interpolate(
          t,
          [2.2 + i * 0.025, 2.52 + i * 0.02],
          [0, 1],
          {
            ...clamp,
            easing: Easing.in(Easing.quad),
          },
        );
        const speed = c.far ? 48 : 72; // дальние падают медленнее
        const y =
          c.y + (t - 1.4) * speed - inn * (c.y + 300) + drop * (2250 - c.y);
        // На «ПОДАРКИ» карточки качнуло
        const j = t - 1.78 - i * 0.03;
        const push = j > 0 ? Math.sin(j * 9) * Math.exp(-j * 3.5) : 0;
        const swing = Math.sin(t * 1.9 + i * 1.7);
        const move = Math.max(inn, drop);
        const blur = c.far + move * (1 - Math.abs(2 * move - 1)) * 6;
        const rz = c.r + swing * 4 + dir * (inn * 50 + drop * 60 + push * 9);
        const rx = c.rx + (c.rx ? swing * 9 : 0) + inn * 50 + push * 14;
        const ry = c.ry + (c.ry ? swing * 10 : 0) + dir * push * 14;
        return (
          <Img
            key={i}
            src={staticFile(`card-${c.src}.png`)}
            style={{
              position: "absolute",
              width: c.w,
              left: c.x - c.w / 2 + swing * 6,
              top: y - c.w / 3,
              filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
              transform: `perspective(1400px) rotateX(${rx}deg) rotateY(${ry}deg) rotate(${rz}deg)`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const LIFT = 8; // кадров на смену «этажа»
const Shot: React.FC<{ s: Scene }> = ({ s }) => {
  const local = useCurrentFrame();
  const len = s.to - s.f;
  const scale = s.zoom
    ? introZoom((s.f + local) / 30)
    : interpolate(local, [0, s.pushLen ?? len], s.push, {
        ...clamp,
        easing: Easing.inOut(Easing.sin),
      });
  // После короткого push камера ещё чуть-чуть плывёт, чтобы кадр не замирал
  const drift = s.pushLen
    ? interpolate(local, [s.pushLen, len], [0, 0.03], {
        ...clamp,
        easing: Easing.in(Easing.sin),
      })
    : 0;
  const oy0 = s.oy ?? 900;
  const oy = interpolate(local, [0, s.pushLen ?? len], [oy0, s.oyTo ?? oy0], {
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
    transformOrigin: `${s.ox ?? 540}px ${oy}px`,
    scale: String(scale + drift),
  };
  const here = ITEMS.filter(
    (i) => i.behind && i.at * 30 < s.to && i.to * 30 > s.f,
  );
  const lift = s.lift
    ? interpolate(local, [0, LIFT], [1, 0], {
        ...clamp,
        easing: Easing.inOut(Easing.cubic),
      })
    : 0;
  const prev = SCENES[SCENES.indexOf(s) - 1];
  const shot = (
    <AbsoluteFill
      style={{
        filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
        scale: blur > 0.2 ? "1.04" : undefined,
      }}
    >
      <Video
        src={staticFile(s.src ?? "source.mp4")}
        trimBefore={s.src ? 0 : s.f}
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
            style={{
              ...move,
              transformOrigin: "540px 260px",
              scale: `${scale} ${scale * 4.4}`,
              filter: "blur(10px)",
            }}
          />
        </AbsoluteFill>
      ) : null}
      <Sequence from={-s.f} layout="none">
        {here.map((it) => (
          <Text key={it.text + it.at} it={it} />
        ))}
      </Sequence>
      {s.f === 0 ? <Rain /> : null}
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
  if (!lift) return shot;
  // Уходящий кадр уезжает вверх, новый приезжает снизу
  const speed = 4 * lift * (1 - lift) * 7;
  return (
    <AbsoluteFill style={{ filter: `blur(${speed}px)` }}>
      <AbsoluteFill style={{ translate: `0 ${(lift - 1) * 1920}px` }}>
        <Img
          src={staticFile(`lift_${s.f}.jpg`)}
          style={{
            width: 1080,
            height: 1920,
            transformOrigin: `${prev.ox ?? 540}px ${prev.oy ?? 900}px`,
            scale: String(prev.push[1]),
          }}
        />
      </AbsoluteFill>
      <AbsoluteFill style={{ translate: `0 ${lift * 1920}px` }}>
        {shot}
      </AbsoluteFill>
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
// Время каждой буквы: чуть неровно, как печатает человек, с паузой после строки
const TYPED = (() => {
  let t = MESSAGE.at;
  return MESSAGE.lines.map((line, n) => {
    if (n) t += n === 1 ? 0.28 : 0.08;
    return [...line].map((ch, i) => {
      t +=
        0.036 + (((i * 7 + n * 3) % 5) / 5) * 0.022 + (ch === " " ? 0.02 : 0);
      return { ch, at: t };
    });
  });
})();
const Message: React.FC = () => {
  const t = useCurrentFrame() / 30;
  if (t < MESSAGE.at - 0.25) return null;
  const flat = TYPED.flat();
  const end = flat[flat.length - 1].at;
  // Строка, где стоит курсор: последняя начатая
  const row = TYPED.reduce((r, l, i) => (t >= l[0].at ? i : r), 0);
  const typing = t > MESSAGE.at && t < end;
  const on = typing || Math.floor((t - end) / 0.4) % 2 === 0;
  return (
    <div
      style={{
        position: "absolute",
        left: MESSAGE.x,
        top: MESSAGE.y - MESSAGE.size * 0.55,
        fontFamily: FONT,
        fontWeight: 700,
        fontSize: MESSAGE.size,
        lineHeight: 1.08,
        color: WHITE,
        whiteSpace: "pre",
      }}
    >
      {TYPED.map((line, i) => (
        <div key={i} style={{ height: MESSAGE.size * 1.08 }}>
          {line
            .filter((c) => t >= c.at)
            .map((c) => c.ch)
            .join("")}
          {i === row ? (
            <span
              style={{
                display: "inline-block",
                width: 5,
                height: MESSAGE.size * 0.82,
                marginLeft: 8,
                verticalAlign: "-0.1em",
                backgroundColor: WHITE,
                opacity: on ? 1 : 0,
              }}
            />
          ) : null}
        </div>
      ))}
    </div>
  );
};

const SFX = {
  air: { file: "whoosh-short", v: 0.1 },
  hit: { file: "impact-bass-1", v: 0.065 },
  click: { file: "click-soft", v: 0.13 },
  key: { file: "key-press", v: 0.16 },
  tap: { file: "key-press", v: 0.11 }, // печать сообщения
};
const MUSIC = 0.14;
const MUSIC_FROM = 16; // кадры: пауза в начале трека
const Sound: React.FC = () => {
  const cut = (at: number) =>
    SOFT_CUTS.some((f) => Math.abs(f / 30 - at) < 0.5);
  const list: [keyof typeof SFX, number][] = [
    ["air", 0],
    ["hit", 0.3],
    ["air", 1.45], // отъезд
    ["air", 0.3], // карточки влетели
    ["air", 2.24], // и упали
    ...SCENES.filter((i) => i.lift).map((i): [keyof typeof SFX, number] => [
      "air",
      i.f / 30 - 0.03,
    ]),
    ["air", 5.3], // слово из-за горизонта
    ["air", 14.2],
    ["air", 25.9], // парковка
    ["click", 26.38],
    // Счётчики и дни недели — тихие клавиши
    ...[28.5, 28.62, 28.74, 28.88, 33.6, 33.7, 33.8, 33.92].map(
      (t): [keyof typeof SFX, number] => ["key", t],
    ),
    ...[31.22, 31.32, 31.42, 31.52].map((t): [keyof typeof SFX, number] => [
      "key",
      t,
    ]),
    ["click", 31.62],
    ...TYPED.flat()
      .filter((c, i) => i % 2 === 0 && c.ch !== " ")
      .map((c): [keyof typeof SFX, number] => ["tap", c.at]),
    ...SOFT_CUTS.map((f): [keyof typeof SFX, number] => ["air", f / 30 - 0.2]),
    ...ITEMS.filter(
      (i) =>
        i.kind === "big" && !cut(i.at) && !/^(ХАЛАТ|ПОЛОТ|ТАПОЧ)/.test(i.text),
    ).map((i): [keyof typeof SFX, number] => ["air", i.at - 0.08]),
    ...ITEMS.filter((i) => /^(ХАЛАТ|ПОЛОТ|ТАПОЧ)/.test(i.text)).map(
      (i): [keyof typeof SFX, number] => ["key", i.at],
    ),
    ...[29.0, 34.1].map((t): [keyof typeof SFX, number] => ["hit", t]),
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
      <Message />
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
      <Audio src={staticFile("voice-clean.m4a")} />
      <Sound />
      <Audio
        src={staticFile("bg.m4a")}
        trimBefore={MUSIC_FROM}
        volume={(f) =>
          MUSIC * interpolate(f, [0, 8, END - 30, END - 1], [0, 1, 1, 0], clamp)
        }
      />
    </AbsoluteFill>
  );
};
