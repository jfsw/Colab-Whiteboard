import { renderHook, act } from "@testing-library/react";
import { useCommandHistory } from "./useCommandHistory";

// Unit tests for useCommandHistory hook to verify correct undo/redo behavior and edge cases.
describe("useCommandHistory", () => {
  it("supports undo/redo round trip", () => {
    const { result } = renderHook(() => useCommandHistory());

    const entry = { before: { n: 1 }, after: { n: 2 } };

    act(() => {
      result.current.push(entry);
    });

    expect(result.current.canUndo).toBe(true);
    expect(result.current.canRedo).toBe(false);

    let undone;
    act(() => {
      undone = result.current.popUndo();
    });

    expect(undone).toEqual(entry);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(true);

    let redone;
    act(() => {
      redone = result.current.popRedo();
    });

    expect(redone).toEqual(entry);
    expect(result.current.canUndo).toBe(true);
    expect(result.current.canRedo).toBe(false);
  });

  it("clears redo stack after new push", () => {
    const { result } = renderHook(() => useCommandHistory());

    act(() => {
      result.current.push({ before: { n: 0 }, after: { n: 1 } });
      result.current.push({ before: { n: 1 }, after: { n: 2 } });
    });

    act(() => {
      result.current.popUndo();
    });

    expect(result.current.canRedo).toBe(true);

    act(() => {
      result.current.push({ before: { n: 1 }, after: { n: 3 } });
    });

    expect(result.current.canRedo).toBe(false);
  });

  it("returns null when stacks are empty", () => {
    const { result } = renderHook(() => useCommandHistory());

    let undoResult;
    let redoResult;

    act(() => {
      undoResult = result.current.popUndo();
      redoResult = result.current.popRedo();
    });

    expect(undoResult).toBeNull();
    expect(redoResult).toBeNull();
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
  });
});
