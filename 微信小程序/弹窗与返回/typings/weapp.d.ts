/**
 * 零依赖轻量微信小程序核心类型声明（供代码片段免 npm install 直接获得 TS 类型检查与提示）
 */
declare namespace WechatMiniprogram {
  interface PageInstance {
    route?: string;
    __route__?: string;
    data: Record<string, any>;
    setData: (data: Record<string, any>, callback?: () => void) => void;
    getPageId?: () => string;
    [key: string]: any;
  }

  interface BaseEvent<TDetail = Record<string, any>> {
    type: string;
    timeStamp: number;
    target: { id: string; dataset: Record<string, any> };
    currentTarget: { id: string; dataset: Record<string, any> };
    detail: TDetail;
  }

  interface NavigateToOption {
    url: string;
    success?: () => void;
    fail?: (err: any) => void;
    complete?: () => void;
  }

  interface NavigateBackOption {
    delta?: number;
    success?: () => void;
    fail?: (err: any) => void;
    complete?: () => void;
  }

  interface ShowToastOption {
    title: string;
    icon?: "success" | "error" | "loading" | "none";
    duration?: number;
    mask?: boolean;
  }

  interface ShowModalOption {
    title?: string;
    content: string;
    showCancel?: boolean;
    cancelText?: string;
    confirmText?: string;
    confirmColor?: string;
    success?: (res: { confirm: boolean; cancel: boolean }) => void;
  }

  interface Wx {
    navigateTo: (option: NavigateToOption) => void;
    navigateBack: (option?: NavigateBackOption) => void;
    showToast: (option: ShowToastOption) => void;
    showModal: (option: ShowModalOption) => void;
    nextTick: (callback: () => void) => void;
  }
}

declare const wx: WechatMiniprogram.Wx;

declare function App(options: Record<string, any>): void;
declare function Page<TData extends Record<string, any> = Record<string, any>>(
  options: {
    data?: TData;
    onLoad?: (query: Record<string, string | undefined>) => void;
    onShow?: () => void;
    onReady?: () => void;
    onHide?: () => void;
    onUnload?: () => void;
    [key: string]: any;
  } & ThisType<WechatMiniprogram.PageInstance & { data: TData } & Record<string, any>>
): void;

declare function Component<
  TData extends Record<string, any> = Record<string, any>,
  TProps extends Record<string, any> = Record<string, any>
>(
  options: {
    options?: Record<string, any>;
    properties?: TProps;
    data?: TData;
    observers?: Record<string, (...args: any[]) => void>;
    lifetimes?: {
      created?: () => void;
      attached?: () => void;
      ready?: () => void;
      detached?: () => void;
    };
    pageLifetimes?: {
      show?: () => void;
      hide?: () => void;
    };
    methods?: Record<string, (...args: any[]) => any>;
  } & ThisType<{
    data: TData & Record<string, any>;
    properties: Record<string, any>;
    setData: (data: Record<string, any>, callback?: () => void) => void;
    triggerEvent: (name: string, detail?: any, options?: Record<string, any>) => void;
    getPageId?: () => string;
    [key: string]: any;
  }>
): void;

declare function Behavior(options: Record<string, any>): string;
declare function getCurrentPages(): WechatMiniprogram.PageInstance[];
declare function getApp<T = Record<string, any>>(): T;

declare function setTimeout(handler: (...args: any[]) => void, timeout?: number): number;
declare function clearTimeout(handle?: number | null): void;
declare const console: {
  log: (...args: any[]) => void;
  warn: (...args: any[]) => void;
  error: (...args: any[]) => void;
};
