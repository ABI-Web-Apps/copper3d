/**
 * Moving a window slider pauses the copy of the mask layer onto the visible drawing canvas
 * until the window change finishes. `reset()` starts a fresh view and must lift that pause,
 * or a stroke paints into the mask (and the 3D model) while the 2D slice shows nothing.
 */
import { describe, expect, it, vi } from "vitest";
import { NrrdTools } from "../Utils/segmentation/NrrdTools";

function makeTools(readyToUpdate: boolean) {
  const canvas = () => ({ style: { left: "1px", top: "1px" }, width: 10 });
  const tools: any = Object.create(NrrdTools.prototype);
  Object.assign(tools, {
    drawCore: {
      undoManager: { clearAll: vi.fn() },
      renderer: { invalidateSliceBuffer: vi.fn() },
    },
    sliceRenderPipeline: { resetInitState: vi.fn() },
    resetLayerCanvas: vi.fn(),
    clearDictionary: vi.fn(),
  });
  tools.state = {
    baseCanvasesSize: 1,
    protectedData: {
      allSlicesArray: [],
      displaySlices: [],
      backUpDisplaySlices: [],
      skipSlicesDic: {},
      maskData: { volumes: {} },
      canvases: { displayCanvas: canvas(), drawingCanvas: canvas() },
    },
    nrrd_states: {
      image: { layers: ["layer1"] },
      sphere: {},
      view: { sizeFactor: 2 },
    },
    gui_states: { viewConfig: { readyToUpdate, mainAreaSize: 2 } },
  };
  return tools;
}

describe("NrrdTools.reset", () => {
  it("lifts a paused mask overlay", () => {
    const tools = makeTools(false);
    tools.reset();
    expect(tools.state.gui_states.viewConfig.readyToUpdate).toBe(true);
  });

  it("leaves a running overlay running", () => {
    const tools = makeTools(true);
    tools.reset();
    expect(tools.state.gui_states.viewConfig.readyToUpdate).toBe(true);
  });
});

describe("NrrdTools.isMaskOverlayPaused", () => {
  it("reports the pause a window change leaves", () => {
    expect(makeTools(false).isMaskOverlayPaused()).toBe(true);
    expect(makeTools(true).isMaskOverlayPaused()).toBe(false);
  });
});
