import { backGuard } from "../../services/back-guard/index";

let popupDriverSeed = 0;

/**
 * 通用业务弹窗组件 <app-popup>：
 * 1. 内部自动参与当前页面唯一隐形 <page-container> 宿主选举，业务页面无需手写 <page-container>
 * 2. 打开时自动入栈拦截返回：
 *    - closeable=true：点返回只触发 bind:close 关闭最顶层弹窗，不退出页面
 *    - closeable=false：点返回不关弹窗、不退出页面，自动弹 blockTip 提示并重挂拦截
 */
Component({
  properties: {
    show: {
      type: Boolean,
      value: false,
    },
    title: {
      type: String,
      value: "",
    },
    placement: {
      type: String,
      value: "bottom", // bottom | center
    },
    /** 是否允许点击空白遮罩关闭（同时决定按返回键时是否允许直接关闭） */
    closeable: {
      type: Boolean,
      value: true,
    },
    /** 是否接入页面返回拦截，默认开启 */
    closeOnBack: {
      type: Boolean,
      value: true,
    },
    /** closeable=false 时触发返回的提示语 */
    blockTip: {
      type: String,
      value: "请先手动关闭当前弹窗",
    },
    /** 弹窗层级与返回拦截优先级（数值越大越先响应返回） */
    zIndex: {
      type: Number,
      value: 1010,
    },
  },

  data: {
    rendered: false,
    visible: false,
    isGuardHost: false,
    guardShow: false,
  },

  observers: {
    show(nextShow: boolean) {
      if (nextShow) {
        this.openVisual();
        this.syncGuardRegistration(true);
      } else {
        this.syncGuardRegistration(false);
        this.closeVisual();
      }
    },
    closeOnBack(nextCloseOnBack: boolean) {
      this.syncGuardRegistration(Boolean(this.properties.show && nextCloseOnBack));
    },
  },

  lifetimes: {
    attached() {
      const driverId = `popup_driver_${++popupDriverSeed}`;
      this.__pageKey = backGuard.resolvePageKey(this);
      this.__detachHost = backGuard.attachHost(this.__pageKey, {
        driverId,
        applyHostPatch: (patch) => {
          const needUpdate =
            this.data.isGuardHost !== patch.isGuardHost ||
            this.data.guardShow !== patch.guardShow;
          if (needUpdate) {
            this.setData(patch);
          }
        },
      });

      if (this.properties.show) {
        this.openVisual();
        this.syncGuardRegistration(true);
      }
    },

    detached() {
      this.clearCloseTimer();
      this.syncGuardRegistration(false);
      if (typeof this.__detachHost === "function") {
        this.__detachHost();
        this.__detachHost = null;
      }
    },
  },

  methods: {
    noop() {},

    clearCloseTimer() {
      if (this.__closeTimer) {
        clearTimeout(this.__closeTimer);
        this.__closeTimer = null;
      }
    },

    openVisual() {
      this.clearCloseTimer();
      if (!this.data.rendered) {
        this.setData({ rendered: true, visible: false }, () => {
          setTimeout(() => {
            if (this.properties.show) {
              this.setData({ visible: true });
            }
          }, 20);
        });
      } else if (!this.data.visible) {
        this.setData({ visible: true });
      }
    },

    closeVisual() {
      this.clearCloseTimer();
      if (!this.data.rendered) return;
      this.setData({ visible: false });
      this.__closeTimer = setTimeout(() => {
        this.__closeTimer = null;
        if (!this.properties.show) {
          this.setData({ rendered: false });
        }
      }, 220);
    },

    syncGuardRegistration(shouldRegister: boolean) {
      if (!shouldRegister || !this.properties.closeOnBack) {
        if (typeof this.__unregisterGuard === "function") {
          this.__unregisterGuard();
          this.__unregisterGuard = null;
        }
        return;
      }

      if (typeof this.__unregisterGuard === "function") return;

      const pageKey = this.__pageKey || backGuard.resolvePageKey(this);
      this.__unregisterGuard = backGuard.register(pageKey, {
        label: this.properties.title || "弹窗",
        getPriority: () => Number(this.properties.zIndex) || 1010,
        onBack: () => {
          if (!this.properties.closeable) {
            this.triggerEvent("backblocked");
            const tip = this.properties.blockTip || "请先手动关闭当前弹窗";
            wx.showToast({ title: tip, icon: "none" });
            return false;
          }
          this.triggerEvent("close", { source: "back" });
          return true;
        },
      });
    },

    onMaskTap() {
      if (!this.properties.closeable) return;
      this.triggerEvent("close", { source: "mask" });
    },

    onCloseBtnTap() {
      this.triggerEvent("close", { source: "button" });
    },

    onGuardBeforeLeave() {
      backGuard.notifyBeforeLeave(this.__pageKey || this);
    },

    onGuardAfterLeave() {
      backGuard.notifyAfterLeave(this.__pageKey || this);
    },
  },
});
