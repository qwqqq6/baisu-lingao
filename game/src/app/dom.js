/**
 * DOM 原语：元素构建器 h()、头像、调试开关的本地存储。
 * 原生 DOM 操作，不引入任何框架。
 *
 * @module app/dom
 */

// 兼容旧内容包、旧调试存档里的加减分口径。只处理可见文字。
/** @param {unknown} raw */
export function displayText(raw) {
  return String(raw)
    .replace(/（第\s*\d+\s*日）/gu, "")
    .replace(/[+＋]\s*\p{Nd}+(?:\.\p{Nd}+)?/gu, "↑")
    .replace(/[-−－]\s*\p{Nd}+(?:\.\p{Nd}+)?/gu, "↓")
    .replace(/\p{Nd}+(?:\.\p{Nd}+)?[%％]?/gu, "…");
}

// 调试视图也只报大概的高低。
/** @param {number} value */
export function reading(value) {
  return value <= 0 ? "已尽" : value <= 20 ? "低微" : value < 40 ? "偏低"
    : value <= 60 ? "适中" : value < 80 ? "偏高" : value < 100 ? "很高" : "已满";
}

/**
 * 声明式建元素。
 * attrs 约定：class / dataset / disabled / checked 走属性；
 * on* 事件函数挂监听；其余 setAttribute。子节点自动展平，
 * null/undefined/false 跳过，字符串转文本节点。
 *
 * @param {string} tag
 * @param {object} [attrs]
 * @param {...*} children
 * @returns {HTMLElement}
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "class") el.className = value;
    else if (key === "dataset") Object.assign(el.dataset, value);
    else if (key === "disabled" || key === "checked") el[key] = Boolean(value);
    else if (key.startsWith("on") && typeof value === "function") {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value !== undefined && value !== null) {
      el.setAttribute(key, ["title", "alt", "aria-label"].includes(key) ? displayText(value) : String(value));
    }
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child.nodeType ? child : document.createTextNode(displayText(child)));
  }
  return el;
}

/** 调试开关在 localStorage 的键。 */
const DEBUG_KEY = "lingqi-debug";

/** @returns {boolean} 调试模式是否开启 */
export function isDebugOn() {
  try { return localStorage.getItem(DEBUG_KEY) === "1"; } catch { return false; }
}

/** @param {boolean} on */
export function setDebugOn(on) {
  try { localStorage.setItem(DEBUG_KEY, on ? "1" : "0"); } catch { /* 忽略 */ }
}

// 只列对照表，经典版不用为一张小像加载新编的整卷剧本。
const faces = new Map([
  ["马千瞩", "face01"], ["席亚洲", "face02"], ["吴南海", "face03"], ["邬德", "face04"],
  ["北炜", "face05"], ["文德嗣", "face06"], ["郭逸", "face07"], ["蒙德", "face08"],
  ["符不二", "face09"], ["马蓬", "face10"], ["吴明晋", "face11"], ["初雨", "face12"],
  ["慕敏", "face13"], ["王洛宾", "face14"], ["时袅仁", "face15"], ["冉耀", "face16"],
  ["萧子山", "face17"], ["梅晚", "face18"], ["熊卜佑", "face19"], ["李梅", "face20"],
  ["程栋", "face21"], ["东门吹雨", "face22"], ["杜雯", "face23"], ["张兴教", "face24"],
  ["谭成晴", "face25"],
]);

/**
 * @param {string|null} id
 * @param {string} name
 * @returns {string|null}
 */
export function portraitSrc(id, name) {
  const face = faces.get(name);
  if (face) return `./sail/assets/prints/${face}.webp`;
  return id ? `./assets/portraits/${id}.png` : null;
}

/**
 * 两版同名人物共用小像。自定人物仍读原目录，无图的说话人用首字。
 * @param {string|null} id 人物 id
 * @param {string} name 显示名（剪影字与悬停提示）
 * @returns {HTMLElement}
 */
export function avatarEl(id, name) {
  const wrap = h("span", { class: "avatar", title: name },
    h("span", { class: "avatar-fallback" }, (name || "?").slice(0, 1)));
  const src = portraitSrc(id, name);
  if (!src) return wrap;
  const img = h("img", { src, alt: name || "" });
  img.addEventListener("error", () => img.remove());
  wrap.append(img);
  return wrap;
}

/**
 * 按说话人名取头像（对话气泡用）：先在人物表里查 id，查不到走剪影。
 * @param {*} game
 * @param {string} name
 */
export function avatarElForName(game, name) {
  const character = game.characterManager.characters.find((c) => c.name === name);
  return avatarEl(character ? character.id : null, name);
}
