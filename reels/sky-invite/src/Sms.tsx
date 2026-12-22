import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { MESSAGE } from "./data";

// Финал: телефон с перепиской. Текст набирается на клавиатуре, отправляется
// пузырём, «Доставлено», и собеседник начинает печатать ответ.
const clamp = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;
const OUT = Easing.out(Easing.cubic);
const BLUE = "#0A84FF";
const GREY = "#262629";
const KEY = "#6B6B70";
const KEY_DARK = "#47474B";
const FONT = "MontLat, MontCyr, sans-serif";

// Время каждой буквы: чуть неровно, как печатает человек
export const TYPED = (() => {
  let t = MESSAGE.at;
  return [...MESSAGE.text].map((ch, i, all) => {
    if (i) t += 0.034 + ((i * 7) % 5) * 0.004;
    if (all[i - 1] === " " && all[i - 2] === "!") t += 0.2;
    return { ch, at: t };
  });
})();
const TYPED_END = TYPED[TYPED.length - 1].at;
export const SEND = TYPED_END + 0.35;
export const DELIVERED = SEND + 0.5;
export const REPLY = SEND + 0.85;

const RU = ["йцукенгшщзх", "фывапролджэ", "ячсмитьбю"];
const EN = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const W = 772; // ширина экрана
const GAP = 9;
const ROW = 108;
const KB = 830; // верх клавиатуры
const H = 1392; // высота экрана

const Key: React.FC<{
  w: number;
  hot?: boolean;
  dark?: boolean;
  children: React.ReactNode;
}> = ({ w, hot, dark, children }) => (
  <div
    style={{
      width: w,
      height: ROW - 16,
      borderRadius: 11,
      backgroundColor: hot ? "#C9C9CF" : dark ? KEY_DARK : KEY,
      color: hot ? "#111" : "#fff",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: 38,
      flexShrink: 0,
      scale: hot && w < 120 ? "1.16" : undefined,
      position: "relative",
      zIndex: hot ? 2 : 1,
    }}
  >
    {children}
  </div>
);

const Keyboard: React.FC<{ t: number }> = ({ t }) => {
  // Клавиша светится, пока не нажата следующая
  const n = TYPED.filter((c) => t >= c.at).length;
  const cur = n && t - TYPED[n - 1].at < 0.085 ? TYPED[n - 1].ch : "";
  const next = (TYPED[n] ?? { ch: "" }).ch;
  const latin = /[A-Z]/i.test(cur || next);
  const upper = n === 0 || /[A-ZА-Я]/.test(cur || next);
  const rows = latin ? EN : RU;
  const w = (W - 16 - GAP * 10) / 11;
  const letter = (c: string) => (
    <Key key={c} w={latin ? w * 1.09 : w} hot={cur.toLowerCase() === c}>
      {upper ? c.toUpperCase() : c}
    </Key>
  );
  const row: React.CSSProperties = {
    display: "flex",
    justifyContent: "center",
    gap: GAP,
    height: ROW,
  };
  const side = latin ? w * 1.5 : w * 0.98;
  return (
    <div style={{ padding: "14px 8px 0", fontFamily: FONT, fontWeight: 500 }}>
      <div style={row}>{[...rows[0]].map(letter)}</div>
      <div style={row}>{[...rows[1]].map(letter)}</div>
      <div style={row}>
        <Key w={side} dark hot={false}>
          <svg width="34" height="34" viewBox="0 0 24 24">
            <path
              d="M12 3 3 13h5v7h8v-7h5z"
              fill={upper ? "#fff" : "none"}
              stroke="#fff"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </svg>
        </Key>
        {[...rows[2]].map(letter)}
        <Key w={side} dark>
          <svg width="38" height="34" viewBox="0 0 26 24">
            <path
              d="M9 4h14v16H9L2 12zM13 9l6 6M19 9l-6 6"
              fill="none"
              stroke="#fff"
              strokeWidth="1.8"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </svg>
        </Key>
      </div>
      <div style={row}>
        <Key w={w * 2.3} dark hot={cur === "!"}>
          <span style={{ fontSize: 30 }}>123</span>
        </Key>
        <Key w={W - 16 - GAP * 2 - w * 4.6} hot={cur === " "}>
          <span style={{ fontSize: 30 }}>{latin ? "space" : "пробел"}</span>
        </Key>
        <Key w={w * 2.3} dark>
          <span style={{ fontSize: 30 }}>{latin ? "return" : "ввод"}</span>
        </Key>
      </div>
    </div>
  );
};

export const Sms: React.FC = () => {
  const t = useCurrentFrame() / 30;
  const k = t - MESSAGE.phone;
  if (k < 0) return null;
  const up = interpolate(k, [0, 0.6], [1, 0], {
    ...clamp,
    easing: Easing.out(Easing.back(1.1)),
  });
  const sent = t >= SEND;
  const typed = TYPED.filter((c) => t >= c.at)
    .map((c) => c.ch)
    .join("");
  const caret = t < TYPED_END + 0.1 || Math.floor(t / 0.4) % 2 === 0;
  // Пузырь вылетает из поля ввода
  const fly = interpolate(t - SEND, [0, 0.38], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.back(0.6)),
  });
  const press =
    t > SEND - 0.12 && t < SEND + 0.08
      ? 0.8
      : interpolate(t, [MESSAGE.at, MESSAGE.at + 0.15], [0, 1], clamp);
  const ok = interpolate(t - DELIVERED, [0, 0.2], [0, 1], clamp);
  const dots = interpolate(t - REPLY, [0, 0.28], [0, 1], {
    ...clamp,
    easing: OUT,
  });
  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: 140,
          top: 300,
          width: W,
          height: H,
          boxSizing: "content-box",
          border: "14px solid #0c0c0e",
          outline: "3px solid #55555b",
          borderRadius: 104,
          overflow: "hidden",
          backgroundColor: "#000",
          color: "#fff",
          fontFamily: FONT,
          fontWeight: 500,
          translate: `0 ${up * 1700}px`,
        }}
      >
        {/* Строка состояния */}
        <div
          style={{
            height: 78,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "8px 62px 0",
            fontSize: 28,
          }}
        >
          <span>9:41</span>
          <div
            style={{
              width: 190,
              height: 46,
              borderRadius: 30,
              backgroundColor: "#141416",
            }}
          />
          <svg width="54" height="26" viewBox="0 0 54 26">
            <rect
              x="1.5"
              y="1.5"
              width="45"
              height="23"
              rx="7"
              fill="none"
              stroke="#8e8e93"
              strokeWidth="2.5"
            />
            <rect x="5" y="5" width="34" height="16" rx="4" fill="#fff" />
            <rect x="49" y="9" width="4" height="9" rx="2" fill="#8e8e93" />
          </svg>
        </div>
        {/* Собеседник */}
        <div
          style={{
            height: 168,
            position: "relative",
            textAlign: "center",
            borderBottom: "2px solid #232326",
          }}
        >
          <svg
            width="30"
            height="50"
            viewBox="0 0 15 25"
            style={{ position: "absolute", left: 34, top: 38 }}
          >
            <path
              d="M12 3 3 12.5 12 22"
              fill="none"
              stroke={BLUE}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div
            style={{
              width: 104,
              height: 104,
              borderRadius: 52,
              margin: "4px auto 8px",
              overflow: "hidden",
              backgroundColor: "#000",
              border: "2px solid #55555b",
              position: "relative",
              boxSizing: "border-box",
            }}
          >
            {/* Логотип SKY с лицевой стороны карточки */}
            <Img
              src={staticFile("card-front.png")}
              style={{ position: "absolute", width: 156, left: -17, top: -5 }}
            />
          </div>
          <div style={{ fontSize: 28 }}>SKY INFINITY POOL</div>
        </div>
        {/* Переписка */}
        <div style={{ position: "absolute", left: 0, right: 0, top: 250 }}>
          <div
            style={{
              textAlign: "center",
              color: "#8e8e93",
              fontSize: 24,
              padding: "22px 0 18px",
            }}
          >
            Сегодня
          </div>
          {sent ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                paddingRight: 28,
              }}
            >
              <div
                style={{
                  position: "relative",
                  transformOrigin: "100% 100%",
                  translate: `${(1 - fly) * -40}px ${(1 - fly) * 225}px`,
                  scale: String(0.92 + 0.08 * fly),
                }}
              >
                <svg
                  width="40"
                  height="40"
                  viewBox="0 0 40 40"
                  style={{ position: "absolute", right: -13, bottom: 0 }}
                >
                  <path
                    d="M8 0h19c0 18 2 31 13 39C24 41 10 36 4 28z"
                    fill={BLUE}
                  />
                </svg>
                <div
                  style={{
                    position: "relative",
                    width: 640,
                    boxSizing: "border-box",
                    backgroundColor: BLUE,
                    borderRadius: 42,
                    padding: "22px 30px 24px",
                    fontSize: 38,
                    lineHeight: 1.26,
                  }}
                >
                  {MESSAGE.text.replace("на двоих", "на\u00A0двоих")}
                </div>
              </div>
              <div
                style={{
                  color: "#8e8e93",
                  fontSize: 24,
                  marginTop: 10,
                  opacity: ok,
                }}
              >
                Доставлено
              </div>
            </div>
          ) : null}
          {t > REPLY ? (
            <div
              style={{
                marginLeft: 28,
                marginTop: 6,
                width: 132,
                height: 76,
                borderRadius: 38,
                backgroundColor: GREY,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 12,
                opacity: dots,
                scale: String(0.6 + 0.4 * dots),
                transformOrigin: "0 100%",
              }}
            >
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  style={{
                    width: 17,
                    height: 17,
                    borderRadius: 9,
                    backgroundColor: "#fff",
                    opacity:
                      0.35 +
                      0.6 *
                        Math.max(0, Math.sin((t - REPLY) * 7 - i * 0.9)) ** 2,
                  }}
                />
              ))}
            </div>
          ) : null}
        </div>
        {/* Поле ввода растёт вверх вместе с текстом */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: H - KB,
            display: "flex",
            alignItems: "flex-end",
            padding: "14px 22px",
            backgroundColor: "#000",
          }}
        >
          <div
            style={{
              width: 62,
              height: 62,
              borderRadius: 31,
              backgroundColor: GREY,
              fontSize: 44,
              lineHeight: "58px",
              textAlign: "center",
              marginRight: 16,
              marginBottom: 4,
              flexShrink: 0,
              color: "#b5b5ba",
            }}
          >
            +
          </div>
          <div
            style={{
              flex: 1,
              minHeight: 70,
              boxSizing: "border-box",
              border: "2px solid #3a3a3e",
              borderRadius: 36,
              padding: "9px 78px 9px 26px",
              fontSize: 38,
              lineHeight: "48px",
              position: "relative",
              overflowWrap: "break-word",
            }}
          >
            {sent || !typed ? (
              <span style={{ color: "#77777c" }}>Сообщение</span>
            ) : (
              typed
            )}
            {!sent && typed ? (
              <span
                style={{
                  display: "inline-block",
                  width: 4,
                  height: 42,
                  marginLeft: 3,
                  marginRight: -7,
                  verticalAlign: "-8px",
                  backgroundColor: BLUE,
                  opacity: caret ? 1 : 0,
                }}
              />
            ) : null}
            {!sent || t < SEND + 0.08 ? (
              <div
                style={{
                  position: "absolute",
                  right: 7,
                  bottom: 7,
                  width: 52,
                  height: 52,
                  borderRadius: 26,
                  backgroundColor: BLUE,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  scale: String(press),
                }}
              >
                <svg width="30" height="30" viewBox="0 0 24 24">
                  <path
                    d="M12 20V4M5 11l7-7 7 7"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            ) : null}
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: KB,
            bottom: 0,
            backgroundColor: "#1c1c1e",
          }}
        >
          <Keyboard t={t} />
          {/* Глобус, микрофон и полоска «домой» */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "2px 48px",
            }}
          >
            <svg width="50" height="50" viewBox="0 0 24 24">
              <path
                d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM2.5 12h19M12 2.5c-6 5.5-6 13.500 0 19M12 2.500c6 5.500 6 13.500 0 19"
                fill="none"
                stroke="#b5b5ba"
                strokeWidth="1.5"
              />
            </svg>
            <svg width="50" height="50" viewBox="0 0 24 24">
              <path
                d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"
                fill="none"
                stroke="#b5b5ba"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div
            style={{
              position: "absolute",
              left: W / 2 - 130,
              bottom: 14,
              width: 260,
              height: 9,
              borderRadius: 5,
              backgroundColor: "#fff",
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};
