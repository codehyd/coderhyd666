/**
 * 单页面返回拦截宿主状态机：
 * - idle:         无拦截项，隐形 page-container 处于 show=false（此时点返回正常离开页面）
 * - armed:        已有拦截项，隐形 page-container 处于 show=true（此时点返回将被拦截）
 * - user-leaving: 用户刚触发返回，先将 show 同步为 false 并处理顶层拦截项，准备重挂或归位
 * - code-closing: 代码正常关闭了最后一层弹窗，主动把 show 置为 false（不触发重复关闭）
 * - bypassing:    代码主动调用了 router.navigateBack()，临时收起容器后放行页面真实后退
 */
export type HostStatus =
  | "idle"
  | "armed"
  | "user-leaving"
  | "code-closing"
  | "bypassing";

export interface BackGuardEntryInput {
  /** 调试展示名（如「基础弹窗」「二层嵌套弹窗」「表单未保存保护」） */
  label?: string;
  /** 拦截优先级：数值越大越先响应返回（弹窗默认 1010+，页面级防误退建议 100） */
  priority?: number;
  /** 动态读取优先级的回调（可选，优先于 priority） */
  getPriority?: () => number;
  /**
   * 用户触发返回时的回调：
   * - 返回 true 或 void：表示已关闭/消费该层，自动从当前页拦截栈移除
   * - 返回 false：表示拒绝关闭（如 closeable=false 弹提示），保留在栈中并自动重挂拦截器
   */
  onBack: () => boolean | void;
}

export interface BackGuardHostViewPatch {
  isGuardHost: boolean;
  guardShow: boolean;
}

/**
 * 承载隐形 <page-container> 的组件实例驱动接口
 * 同一页面可能有多个 <app-popup>，由协调器自动选举唯一一个实例持有 isGuardHost=true
 */
export interface BackGuardHostDriver {
  driverId: string;
  applyHostPatch: (patch: BackGuardHostViewPatch) => void;
}

export interface BackGuardStackSummaryItem {
  id: number;
  label: string;
  priority: number;
}

export interface BackGuardSnapshot {
  pageKey: string;
  status: HostStatus;
  count: number;
  items: BackGuardStackSummaryItem[];
  lastLog: string;
}

export interface PageContextLike {
  getPageId?: () => string;
}
