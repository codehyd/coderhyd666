import type { BackGuardEntryInput, BackGuardStackSummaryItem } from "./types";

interface StackEntry {
  id: number;
  seq: number;
  label: string;
  getPriority: () => number;
  onBack: () => boolean | void;
}

const DEFAULT_PRIORITY = 1000;

let entryIdSeed = 0;
let seqSeed = 0;
const pageStacks = new Map<string, StackEntry[]>();

const sortEntriesDesc = (list: StackEntry[]): StackEntry[] => {
  return [...list].sort((a, b) => {
    const diff = b.getPriority() - a.getPriority();
    if (diff !== 0) return diff;
    return b.seq - a.seq;
  });
};

export const pushStackEntry = (
  pageKey: string,
  input: BackGuardEntryInput
): { id: number; remove: () => boolean } => {
  const id = ++entryIdSeed;
  const entry: StackEntry = {
    id,
    seq: ++seqSeed,
    label: input.label || `拦截层#${id}`,
    getPriority:
      input.getPriority || (() => input.priority ?? DEFAULT_PRIORITY),
    onBack: input.onBack,
  };

  const stack = pageStacks.get(pageKey) || [];
  stack.push(entry);
  pageStacks.set(pageKey, stack);

  const remove = (): boolean => {
    const current = pageStacks.get(pageKey);
    if (!current) return false;
    const next = current.filter((item) => item.id !== id);
    if (next.length === current.length) return false;
    if (next.length === 0) {
      pageStacks.delete(pageKey);
    } else {
      pageStacks.set(pageKey, next);
    }
    return true;
  };

  return { id, remove };
};

export const getStackCount = (pageKey: string): number => {
  if (!pageKey) return 0;
  return pageStacks.get(pageKey)?.length ?? 0;
};

export const getStackSummary = (pageKey: string): BackGuardStackSummaryItem[] => {
  const stack = pageStacks.get(pageKey);
  if (!stack || stack.length === 0) return [];
  return sortEntriesDesc(stack).map((item) => ({
    id: item.id,
    label: item.label,
    priority: item.getPriority(),
  }));
};

export const consumeTopStackEntry = (
  pageKey: string
): { consumed: boolean; removed: boolean; label: string } => {
  const stack = pageStacks.get(pageKey);
  if (!stack || stack.length === 0) {
    return { consumed: false, removed: false, label: "" };
  }

  const top = sortEntriesDesc(stack)[0];
  const shouldRemove = top.onBack() !== false;

  if (shouldRemove) {
    const next = stack.filter((item) => item.id !== top.id);
    if (next.length === 0) {
      pageStacks.delete(pageKey);
    } else {
      pageStacks.set(pageKey, next);
    }
  }

  return { consumed: true, removed: shouldRemove, label: top.label };
};

export const clearPageStack = (pageKey: string): void => {
  if (!pageKey) return;
  pageStacks.delete(pageKey);
};
