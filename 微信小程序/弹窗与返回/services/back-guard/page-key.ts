import type { PageContextLike } from "./types";

let fallbackSeed = 0;
const objectKeyMap = new WeakMap<object, string>();

const getFallbackKey = (target: object): string => {
  let key = objectKeyMap.get(target);
  if (!key) {
    key = `page_ref_${++fallbackSeed}`;
    objectKeyMap.set(target, key);
  }
  return key;
};

/** 获取当前页面栈顶页面实例的唯一标识 */
export const getTopPageKey = (): string => {
  const pages = getCurrentPages();
  const top = pages[pages.length - 1];
  if (!top) return "";
  if (typeof top.getPageId === "function") {
    const pageId = top.getPageId();
    if (pageId) return pageId;
  }
  return getFallbackKey(top);
};

/** 从 Page 或 Component 实例（或显式字符串）解析所属页面的唯一标识 */
export const resolvePageKey = (
  target?: string | PageContextLike | null
): string => {
  if (typeof target === "string") return target;
  if (target && typeof target.getPageId === "function") {
    const pageId = target.getPageId();
    if (pageId) return pageId;
  }
  if (target && typeof target === "object") {
    const pages = getCurrentPages();
    const matched = pages.find((item) => item === target);
    if (matched) return getFallbackKey(matched);
  }
  return getTopPageKey();
};
