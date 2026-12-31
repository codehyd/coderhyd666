import { backGuard } from "./back-guard/index";

/**
 * 统一路由封装层：
 * 代码主动调用 router.navigateBack() 时自动通知 backGuard 先收起隐形容器再后退，
 * 避免“弹窗内点按钮保存并返回上一页”被 <page-container> 误拦截。
 */
export const router = {
  navigateTo(url: string): void {
    wx.navigateTo({ url });
  },

  async navigateBack(delta = 1): Promise<void> {
    await backGuard.prepareNavigateBack();
    const pages = getCurrentPages();
    if (pages.length <= 1) {
      wx.showToast({
        title: "当前已是页面栈首页，无法再后退",
        icon: "none",
      });
      return;
    }
    wx.navigateBack({ delta });
  },
};
