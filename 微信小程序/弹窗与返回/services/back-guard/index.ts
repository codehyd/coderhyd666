import type {
  BackGuardEntryInput,
  BackGuardHostDriver,
  BackGuardSnapshot,
  PageContextLike,
} from "./types";
import { getTopPageKey, resolvePageKey } from "./page-key";
import { getStackCount, pushStackEntry } from "./stack";
import {
  attachHostCandidate,
  getPageSnapshot,
  handleHostAfterLeave,
  handleHostBeforeLeave,
  handlePageShow,
  handlePageUnload,
  releaseTopHostForNavigateBack,
  subscribePageSnapshot,
  syncPageCoordinator,
} from "./host-coordinator";

export type {
  BackGuardEntryInput,
  BackGuardHostDriver,
  BackGuardSnapshot,
  PageContextLike,
};

/**
 * 全局返回拦截服务（业务页面与组件唯一依赖的门面对象）
 */
export const backGuard = {
  /** 向所属页面注册一层返回拦截，返回注销函数 */
  register(
    target: string | PageContextLike | null | undefined,
    entry: BackGuardEntryInput
  ): () => void {
    const pageKey = resolvePageKey(target);
    if (!pageKey) return () => {};

    const { remove } = pushStackEntry(pageKey, entry);
    syncPageCoordinator(pageKey, `入栈：「${entry.label || "未命名层"}」`);

    return () => {
      if (remove()) {
        syncPageCoordinator(pageKey, `出栈：「${entry.label || "未命名层"}」`);
      }
    };
  },

  /** 供弹窗组件注册成为当前页隐形 <page-container> 候选宿主 */
  attachHost(
    target: string | PageContextLike | null | undefined,
    driver: BackGuardHostDriver
  ): () => void {
    const pageKey = resolvePageKey(target);
    return attachHostCandidate(pageKey, driver);
  },

  notifyBeforeLeave(target?: string | PageContextLike | null): void {
    handleHostBeforeLeave(resolvePageKey(target));
  },

  notifyAfterLeave(target?: string | PageContextLike | null): void {
    handleHostAfterLeave(resolvePageKey(target));
  },

  onPageShow(target?: string | PageContextLike | null): void {
    handlePageShow(resolvePageKey(target));
  },

  onPageUnload(target?: string | PageContextLike | null): void {
    handlePageUnload(resolvePageKey(target));
  },

  hasActive(target?: string | PageContextLike | null): boolean {
    return getStackCount(resolvePageKey(target)) > 0;
  },

  getSnapshot(target?: string | PageContextLike | null): BackGuardSnapshot {
    return getPageSnapshot(resolvePageKey(target));
  },

  subscribe(
    target: string | PageContextLike | null | undefined,
    listener: (snapshot: BackGuardSnapshot) => void
  ): () => void {
    return subscribePageSnapshot(resolvePageKey(target), listener);
  },

  prepareNavigateBack: releaseTopHostForNavigateBack,
  getTopPageKey,
  resolvePageKey,
};
