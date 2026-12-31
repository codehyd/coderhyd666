import { backGuard } from "../services/back-guard/index";
import type { BackGuardEntryInput, BackGuardSnapshot } from "../services/back-guard/index";

export interface GuardedPageHelper {
  /** 在当前页面开启/关闭一层自定义返回拦截（如表单未保存退出确认） */
  setPageBackGuard: (key: string, entry: BackGuardEntryInput | null) => void;
  /** 订阅当前页面的拦截栈实时快照（可选，用于可视化调试或状态同步） */
  subscribeBackGuard: (listener: (snapshot: BackGuardSnapshot) => void) => void;
}

/**
 * 页面级高阶封装（相当于 Taro/React 里的页面级 Hook 注入）：
 * - 自动绑定页面 onShow 重挂恢复与 onUnload 彻底清理
 * - 为页面实例注入 this.setPageBackGuard / this.subscribeBackGuard 便捷方法
 */
export function defineGuardedPage<
  TData extends Record<string, any> = Record<string, any>
>(
  config: {
    data?: TData;
    onLoad?: (query: Record<string, string | undefined>) => void;
    onShow?: () => void;
    onUnload?: () => void;
    [key: string]: any;
  } & ThisType<
    WechatMiniprogram.PageInstance &
      GuardedPageHelper & { data: TData } & Record<string, any>
  >
): void {
  const { onShow: userOnShow, onUnload: userOnUnload, ...rest } = config;

  Page({
    ...rest,

    onShow(this: WechatMiniprogram.PageInstance) {
      backGuard.onPageShow(this);
      if (typeof userOnShow === "function") {
        userOnShow.call(this);
      }
    },

    onUnload(this: WechatMiniprogram.PageInstance) {
      const guards: Map<string, () => void> | undefined = this.__pageGuardMap;
      if (guards) {
        guards.forEach((off) => off());
        guards.clear();
      }
      if (typeof this.__unsubSnapshot === "function") {
        this.__unsubSnapshot();
        this.__unsubSnapshot = null;
      }
      if (typeof userOnUnload === "function") {
        userOnUnload.call(this);
      }
      backGuard.onPageUnload(this);
    },

    setPageBackGuard(
      this: WechatMiniprogram.PageInstance,
      key: string,
      entry: BackGuardEntryInput | null
    ) {
      if (!this.__pageGuardMap) {
        this.__pageGuardMap = new Map<string, () => void>();
      }
      const guards: Map<string, () => void> = this.__pageGuardMap;
      const prevOff = guards.get(key);
      if (prevOff) {
        prevOff();
        guards.delete(key);
      }
      if (entry) {
        const off = backGuard.register(this, entry);
        guards.set(key, off);
      }
    },

    subscribeBackGuard(
      this: WechatMiniprogram.PageInstance,
      listener: (snapshot: BackGuardSnapshot) => void
    ) {
      if (typeof this.__unsubSnapshot === "function") {
        this.__unsubSnapshot();
      }
      this.__unsubSnapshot = backGuard.subscribe(this, listener);
    },
  });
}
