import { create } from "zustand";
import type { SessionKind, Task, TaskInput } from "@/types";
import { DEFAULT_FILTERS, type TaskFilters } from "@/lib/tasks/selectors";

/** Which task the editor is open for: an existing one, or defaults for a new one. */
type EditorTarget = { task: Task } | { defaults: Partial<TaskInput> };

interface UiState {
  editor: EditorTarget | null;
  /** Changes on every open, so the form starts fresh. */
  editorKey: number;
  openNewTask: (defaults?: Partial<TaskInput>) => void;
  openTask: (task: Task) => void;
  closeEditor: () => void;

  taskToDelete: Task | null;
  askToDelete: (task: Task | null) => void;

  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;

  filters: TaskFilters;
  setFilters: (change: Partial<TaskFilters>) => void;

  /** Choices for the next session. A null kind follows the suggested cycle. */
  nextKind: SessionKind | null;
  nextTaskId: string | null;
  setNext: (change: { nextKind?: SessionKind | null; nextTaskId?: string | null }) => void;
}

/** Only state that should not outlive the visit. Everything else is in Dexie. */
export const useUiStore = create<UiState>()((set) => ({
  editor: null,
  editorKey: 0,
  openNewTask: (defaults = {}) =>
    set((state) => ({ editor: { defaults }, editorKey: state.editorKey + 1 })),
  openTask: (task) => set((state) => ({ editor: { task }, editorKey: state.editorKey + 1 })),
  closeEditor: () => set({ editor: null }),

  taskToDelete: null,
  askToDelete: (taskToDelete) => set({ taskToDelete }),

  shortcutsOpen: false,
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),

  filters: DEFAULT_FILTERS,
  setFilters: (change) => set((state) => ({ filters: { ...state.filters, ...change } })),

  nextKind: null,
  nextTaskId: null,
  setNext: (change) => set(change),
}));
