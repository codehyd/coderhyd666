import { defineGuardedPage } from "../../behaviors/page-back-guard";
import type { BackGuardSnapshot } from "../../services/back-guard/index";
import { router } from "../../services/router";

/**
 * 二级非 TabBar 业务演示页：
 * 页面本身只维护业务开关状态并使用封装好的 <app-popup> 与 router，
 * 不掺杂任何 <page-container> 或返回重挂底层细节。
 */
defineGuardedPage({
  data: {
    pageDepth: 2,
    showBasic: false,
    showNested: false,
    showLocked: false,
    formDirty: false,
    stackText: "",
    snapshot: {
      pageKey: "",
      status: "idle",
      count: 0,
      items: [],
      lastLog: "尚未触发返回拦截",
    } as BackGuardSnapshot,
  },

  onLoad() {
    const depth = getCurrentPages().length;
    this.setData({ pageDepth: depth });

    // 订阅当前页拦截栈快照，仅用于页面顶部实时监控卡展示
    this.subscribeBackGuard((snapshot) => {
      const stackText = snapshot.items
        .map((item, idx) => `${idx === 0 ? "[顶层] " : ""}${item.label}(${item.priority})`)
        .join(" → ");
      this.setData({ snapshot, stackText });
    });
  },

  // ---- 场景 1 & 2：普通弹窗与嵌套弹窗 ----
  openBasicPopup() {
    this.setData({ showBasic: true });
  },

  closeBasicPopup() {
    this.setData({ showBasic: false });
  },

  openNestedPopup() {
    this.setData({ showNested: true });
  },

  closeNestedPopup() {
    this.setData({ showNested: false });
  },

  goSubLevelPage() {
    router.navigateTo("/pages/popup-demo/index");
  },

  // ---- 场景 3：锁定弹窗（closeable=false）与主动退页放行 ----
  openLockedPopup() {
    this.setData({ showLocked: true });
  },

  closeLockedPopup() {
    this.setData({ showLocked: false });
  },

  confirmAndNavigateBack() {
    this.setData({ showLocked: false });
    router.navigateBack(1);
  },

  // ---- 场景 4：页面级未保存防误退（低优先级 100，排在弹窗之后响应） ----
  onDirtySwitchChange(e: WechatMiniprogram.BaseEvent<{ value: boolean }>) {
    const dirty = Boolean(e.detail.value);
    this.setData({ formDirty: dirty });

    if (!dirty) {
      this.setPageBackGuard("dirty-form", null);
      return;
    }

    this.setPageBackGuard("dirty-form", {
      label: "表单未保存保护",
      priority: 100,
      onBack: () => {
        wx.showModal({
          title: "未保存提示",
          content: "当前页面有未保存的修改，确定要放弃并返回上一页吗？",
          confirmText: "放弃并返回",
          cancelText: "继续编辑",
          success: (res) => {
            if (res.confirm) {
              this.setData({ formDirty: false });
              this.setPageBackGuard("dirty-form", null);
              router.navigateBack(1);
            }
          },
        });
        // 返回 false 先留在本页等待用户确认
        return false;
      },
    });
  },
});
