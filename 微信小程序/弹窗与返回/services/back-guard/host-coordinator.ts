import type {
  BackGuardHostDriver,
  BackGuardSnapshot,
  HostStatus,
} from "./types";
import { getTopPageKey } from "./page-key";
import {
  clearPageStack,
  consumeTopStackEntry,
  getStackCount,
  getStackSummary,
} from "./stack";

type SnapshotListener = (snapshot: BackGuardSnapshot) => void;

interface PageCoordinator {
  pageKey: string;
  status: HostStatus;
  owner: BackGuardHostDriver | null;
  candidates: BackGuardHostDriver[];
  settleTimer: ReturnType<typeof setTimeout> | null;
  afterLeaveWaiters: Array<() => void>;
  listeners: Set<SnapshotListener>;
  lastLog: string;
}

const coordinatorMap = new Map<string, PageCoordinator>();

const formatTime = (): string => {
  const now = new Date();
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
};

const getOrCreateCoordinator = (pageKey: string): PageCoordinator => {
  let coord = coordinatorMap.get(pageKey);
  if (!coord) {
    coord = {
      pageKey,
      status: "idle",
      owner: null,
      candidates: [],
      settleTimer: null,
      afterLeaveWaiters: [],
      listeners: new Set(),
      lastLog: "尚未触发返回拦截",
    };
    coordinatorMap.set(pageKey, coord);
  }
  return coord;
};

const buildSnapshot = (pageKey: string): BackGuardSnapshot => {
  const coord = coordinatorMap.get(pageKey);
  const items = getStackSummary(pageKey);
  return {
    pageKey,
    status: coord?.status ?? "idle",
    count: items.length,
    items,
    lastLog: coord?.lastLog ?? "尚未触发返回拦截",
  };
};

const emitSnapshot = (pageKey: string): void => {
  const coord = coordinatorMap.get(pageKey);
  if (!coord || coord.listeners.size === 0) return;
  const snap = buildSnapshot(pageKey);
  coord.listeners.forEach((fn) => fn(snap));
};

const recordLog = (coord: PageCoordinator, message: string): void => {
  coord.lastLog = `${formatTime()} ${message}`;
};

const clearSettleTimer = (coord: PageCoordinator): void => {
  if (coord.settleTimer) {
    clearTimeout(coord.settleTimer);
    coord.settleTimer = null;
  }
};

const flushAfterLeaveWaiters = (coord: PageCoordinator): void => {
  if (coord.afterLeaveWaiters.length === 0) return;
  const list = coord.afterLeaveWaiters.splice(0, coord.afterLeaveWaiters.length);
  list.forEach((fn) => fn());
};

/** 把当前宿主状态同步给被选中的那唯一一个组件实例 */
const paintOwner = (coord: PageCoordinator): void => {
  if (!coord.owner) return;
  coord.owner.applyHostPatch({
    isGuardHost: true,
    guardShow: coord.status === "armed",
  });
};

const scheduleSettle = (coord: PageCoordinator, delay = 50): void => {
  clearSettleTimer(coord);
  coord.settleTimer = setTimeout(() => {
    coord.settleTimer = null;
    if (coord.status === "bypassing") return;

    const shouldArm =
      Boolean(coord.owner) &&
      getStackCount(coord.pageKey) > 0 &&
      getTopPageKey() === coord.pageKey;

    const nextStatus: HostStatus = shouldArm ? "armed" : "idle";
    if (coord.status !== nextStatus) {
      coord.status = nextStatus;
      paintOwner(coord);
    }
    emitSnapshot(coord.pageKey);
  }, delay);
};

/**
 * 组件挂载时参与当前页面唯一 <page-container> 宿主选举：
 * 保证同一页面无论放多少个 <app-popup>，WXML 里始终最多只有 1 个 <page-container>
 */
export const attachHostCandidate = (
  pageKey: string,
  driver: BackGuardHostDriver
): (() => void) => {
  if (!pageKey) return () => {};
  const coord = getOrCreateCoordinator(pageKey);
  const exists = coord.candidates.some((c) => c.driverId === driver.driverId);
  if (!exists) {
    coord.candidates.push(driver);
  }

  if (!coord.owner) {
    coord.owner = driver;
    // 先以 show=false 挂载节点，下一帧按实际栈深度决定是否切到 armed
    driver.applyHostPatch({ isGuardHost: true, guardShow: false });
    wx.nextTick(() => {
      if (!coordinatorMap.has(pageKey) || coord.owner?.driverId !== driver.driverId) {
        return;
      }
      syncPageCoordinator(pageKey);
    });
  } else if (coord.owner.driverId !== driver.driverId) {
    driver.applyHostPatch({ isGuardHost: false, guardShow: false });
  }

  return () => {
    const current = coordinatorMap.get(pageKey);
    if (!current) return;
    current.candidates = current.candidates.filter(
      (c) => c.driverId !== driver.driverId
    );
    if (current.owner?.driverId === driver.driverId) {
      driver.applyHostPatch({ isGuardHost: false, guardShow: false });
      current.owner = current.candidates[0] || null;
      if (current.owner) {
        current.status = "idle";
        current.owner.applyHostPatch({ isGuardHost: true, guardShow: false });
        scheduleSettle(current, 30);
      } else {
        current.status = "idle";
      }
      emitSnapshot(pageKey);
    }
  };
};

/** 拦截栈变化时同步当前页面的隐形容器开关 */
export const syncPageCoordinator = (pageKey: string, logMsg?: string): void => {
  if (!pageKey) return;
  const coord = getOrCreateCoordinator(pageKey);
  if (logMsg) recordLog(coord, logMsg);

  const count = getStackCount(pageKey);
  if (count === 0) {
    if (coord.owner && coord.status === "armed") {
      coord.status = "code-closing";
      paintOwner(coord);
      scheduleSettle(coord, 60);
    }
    emitSnapshot(pageKey);
    return;
  }

  if (!coord.owner) {
    emitSnapshot(pageKey);
    return;
  }

  if (coord.status === "user-leaving" || coord.status === "code-closing") {
    scheduleSettle(coord, 50);
    emitSnapshot(pageKey);
    return;
  }

  if (coord.status === "idle" && getTopPageKey() === pageKey) {
    coord.status = "armed";
    paintOwner(coord);
  }
  emitSnapshot(pageKey);
};

/** 响应微信 <page-container> 的 bind:beforeleave */
export const handleHostBeforeLeave = (pageKey: string): void => {
  const coord = coordinatorMap.get(pageKey);
  if (!coord) return;
  // 非 armed 状态（例如 code-closing 或 bypassing）属于代码主动收起，忽略
  if (coord.status !== "armed") return;
  if (getTopPageKey() !== pageKey) return;

  // 先同步为 false，确保后续若栈仍非空可以重新从 false -> true 拉起
  coord.status = "user-leaving";
  paintOwner(coord);

  const { consumed, removed, label } = consumeTopStackEntry(pageKey);
  const remain = getStackCount(pageKey);

  if (consumed) {
    if (removed) {
      recordLog(
        coord,
        remain > 0
          ? `拦截返回 -> 已关闭「${label}」，剩余 ${remain} 层自动重挂`
          : `拦截返回 -> 已关闭「${label}」，栈已清空，下次返回将退出页面`
      );
    } else {
      recordLog(coord, `拦截返回 ->「${label}」不可直接关闭，已提示并重挂拦截`);
    }
  }

  emitSnapshot(pageKey);
  scheduleSettle(coord, remain > 0 ? 60 : 40);
};

/** 响应微信 <page-container> 的 bind:afterleave */
export const handleHostAfterLeave = (pageKey: string): void => {
  const coord = coordinatorMap.get(pageKey);
  if (!coord) return;
  flushAfterLeaveWaiters(coord);
  if (coord.status === "bypassing") return;
  scheduleSettle(coord, 30);
};

/** 代码主动调用 router.navigateBack 前，先临时收起当前页拦截容器再放行 */
export const releaseTopHostForNavigateBack = (): Promise<void> => {
  const topKey = getTopPageKey();
  const coord = topKey ? coordinatorMap.get(topKey) : undefined;
  if (
    !coord ||
    !coord.owner ||
    (coord.status !== "armed" && coord.status !== "user-leaving")
  ) {
    return Promise.resolve();
  }

  clearSettleTimer(coord);
  coord.status = "bypassing";
  recordLog(coord, "代码主动调用 navigateBack -> 临时收起拦截器并放行退页");
  paintOwner(coord);
  emitSnapshot(topKey);

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      coord.status = "idle";
      resolve();
    };
    coord.afterLeaveWaiters.push(finish);
    setTimeout(finish, 45);
  });
};

/** 从三级子页返回当前页 onShow 时，若当前页仍有未关弹窗则恢复拦截 */
export const handlePageShow = (pageKey: string): void => {
  if (!pageKey) return;
  const coord = coordinatorMap.get(pageKey);
  if (!coord) return;
  if (getStackCount(pageKey) > 0) {
    if (coord.status === "bypassing") coord.status = "idle";
    scheduleSettle(coord, 30);
  } else {
    emitSnapshot(pageKey);
  }
};

/** 页面销毁 onUnload 时彻底回收栈与宿主引用，防止内存泄漏 */
export const handlePageUnload = (pageKey: string): void => {
  if (!pageKey) return;
  clearPageStack(pageKey);
  const coord = coordinatorMap.get(pageKey);
  if (!coord) return;
  clearSettleTimer(coord);
  flushAfterLeaveWaiters(coord);
  coord.listeners.clear();
  coordinatorMap.delete(pageKey);
};

export const getPageSnapshot = (pageKey: string): BackGuardSnapshot => {
  return buildSnapshot(pageKey);
};

export const subscribePageSnapshot = (
  pageKey: string,
  listener: SnapshotListener
): (() => void) => {
  if (!pageKey) return () => {};
  const coord = getOrCreateCoordinator(pageKey);
  coord.listeners.add(listener);
  listener(buildSnapshot(pageKey));
  return () => {
    coord.listeners.delete(listener);
  };
};
