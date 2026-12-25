import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { DesktopPreviewBridge } from "@t3tools/contracts/ipc";
import type { PreviewSessionSnapshot } from "@t3tools/contracts/preview";
import { DEFAULT_CLIENT_SETTINGS, type ClientSettings } from "@t3tools/contracts/settings";
import { describe, expect, it, vi } from "vite-plus/test";

import { act, fakeTimers, render } from "../../test/render";

const mocks = vi.hoisted(() => ({
  getClientSettings: vi.fn<() => Promise<ClientSettings | null>>(),
  setClientSettings: vi.fn<(settings: ClientSettings) => Promise<void>>(),
  createTab: vi.fn<DesktopPreviewBridge["createTab"]>(),
  closeTab: vi.fn<DesktopPreviewBridge["closeTab"]>(),
  registerWebview: vi.fn<DesktopPreviewBridge["registerWebview"]>(),
  getPreviewConfig: vi.fn<DesktopPreviewBridge["getPreviewConfig"]>(),
}));

vi.mock(import("~/env"), async (original) => ({ ...(await original()), isElectron: true }));

vi.mock(import("~/state/session"), async (original) => ({
  ...(await original()),
  useEnvironmentScope: () => true,
}));

vi.mock(import("~/localApi"), async (original) => {
  const actual = await original();
  return {
    ...actual,
    ensureLocalApi: () => ({ ...actual.ensureLocalApi(), persistence: mocks as never }),
  };
});

// The Electron desktop bridge; a browser has none.
vi.mock(import("~/components/preview/previewBridge"), async (original) => ({
  ...(await original()),
  previewBridge: {
    createTab: mocks.createTab,
    closeTab: mocks.closeTab,
    registerWebview: mocks.registerWebview,
    getPreviewConfig: mocks.getPreviewConfig,
    setShown: vi.fn(),
    setCaptureDrawn: vi.fn(),
    onStateChange: () => () => {},
  } as never,
}));

vi.mock(import("~/components/preview/usePreviewBridge"), async (original) => ({
  ...(await original()),
  usePreviewBridge: () => undefined,
}));

import {
  __resetClientSettingsPersistenceForTests,
  ensureClientSettingsHydrated,
} from "~/hooks/useSettings";
import { reconcilePreviewServerSessions, resetPreviewStateForTests } from "~/previewStateStore";
import { environmentCatalog } from "~/connection/catalog";
import {
  BearerConnectionTarget,
  BearerConnectionProfile,
} from "@t3tools/client-runtime/connection";
import * as Option from "effect/Option";
import { appAtomRegistry, AppAtomRegistryProvider } from "~/rpc/atomRegistry";
import { ElectronBrowserHost } from "./ElectronBrowserHost";

const threadRef = scopeThreadRef(
  EnvironmentId.make("host-webview-order"),
  ThreadId.make("thread-webview-order"),
);

const snapshot = (tabId: string, updatedAt: string): PreviewSessionSnapshot => ({
  threadId: threadRef.threadId,
  tabId,
  navStatus: { _tag: "Success", url: `https://example.com/${tabId}`, title: tabId },
  canGoBack: false,
  canGoForward: false,
  updatedAt,
});

function setup(): Disposable {
  __resetClientSettingsPersistenceForTests();
  mocks.getClientSettings.mockReset().mockResolvedValue(DEFAULT_CLIENT_SETTINGS);
  mocks.setClientSettings.mockReset().mockResolvedValue(undefined);
  mocks.createTab.mockReset().mockResolvedValue(undefined);
  mocks.closeTab.mockReset().mockResolvedValue(undefined);
  mocks.registerWebview.mockReset().mockResolvedValue(undefined);
  mocks.getPreviewConfig.mockReset().mockResolvedValue({
    partition: "persist:t3-preview-default",
    webPreferences: "contextIsolation=yes",
    preloadUrl: null,
  });
  return {
    [Symbol.dispose]() {
      resetPreviewStateForTests();
      __resetClientSettingsPersistenceForTests();
    },
  };
}

async function renderHost() {
  await using stack = new AsyncDisposableStack();
  const screen = stack.use(
    await render(
      <AppAtomRegistryProvider>
        <ElectronBrowserHost />
      </AppAtomRegistryProvider>,
    ),
  );
  // Unmounting releases each tab on a close timer; run it now so it never fires in a later test.
  stack.defer(async () => {
    using _timers = fakeTimers();
    await screen.unmount();
    await vi.advanceTimersByTimeAsync(0);
  });
  await act(() => ensureClientSettingsHydrated());
  const environment = stack.move();
  return { container: screen.container, [Symbol.asyncDispose]: () => environment.disposeAsync() };
}

describe("ElectronBrowserHost", () => {
  it("hosts only reachable WSL server tabs and binds automation to the running distro", async () => {
    using _state = setup();
    const { environmentId, threadId } = threadRef;
    const wsl = { backendId: "wsl:default", runningDistro: "Ubuntu" };
    const httpBaseUrl = "http://127.0.0.1:3774/";
    const wsBaseUrl = "ws://127.0.0.1:3774/";
    const target = { environmentId, connectionId: "local:wsl:default", label: "WSL" };
    const canHostWslTab = vi.fn<DesktopPreviewBridge["canHostWslTab"]>(
      async ({ port }) => port === 5173,
    );
    vi.stubGlobal("desktopBridge", {
      getClientPlatform: () => "win32",
      getWindowZoomFactor: () => 1,
      getLocalEnvironmentBootstraps: () => [
        {
          id: wsl.backendId,
          runningDistro: wsl.runningDistro,
          label: "WSL",
          httpBaseUrl,
          wsBaseUrl,
        },
      ],
      preview: {
        canHostWslTab,
        setShown: vi.fn(),
        setCaptureDrawn: vi.fn(),
        setColorScheme: vi.fn(),
        setZoomFactor: vi.fn(),
      },
    });
    try {
      appAtomRegistry.ensureNode(environmentCatalog.catalogValueAtom).setInitialValue({
        isReady: true,
        entries: new Map([
          [
            environmentId,
            {
              target: new BearerConnectionTarget(target),
              profile: Option.some(
                new BearerConnectionProfile({ ...target, httpBaseUrl, wsBaseUrl }),
              ),
              enabled: true,
            },
          ],
        ]),
      });
      reconcilePreviewServerSessions(threadRef, {
        sessions: [5173, 5174, 5175].map((port) => ({
          ...snapshot("tab_" + port, "2026-01-01T00:00:01.000Z"),
          runtime: "server",
          headless: port === 5175,
          navStatus: { _tag: "Loading", url: "http://localhost:" + port + "/", title: "" },
        })),
        serverEpoch: "wsl-a",
        revision: 1,
      });
      await using screen = await renderHost();
      expect(canHostWslTab.mock.calls.map(([input]) => input.port).toSorted()).toEqual([
        5173, 5174,
      ]);
      expect(mocks.createTab.mock.calls.map(([, defaults]) => defaults?.serverTab)).toEqual([
        { threadId, tabId: "tab_5173", wsl },
      ]);
      expect(screen.container.querySelector("webview")?.getAttribute("src")).toBe(
        "http://localhost:5173/",
      );
    } finally {
      vi.unstubAllGlobals();
      appAtomRegistry.reset();
    }
  });

  it("never moves a tab's webview when the server reorders tabs by last update", async () => {
    using _state = setup();
    reconcilePreviewServerSessions(threadRef, {
      sessions: [
        snapshot("tab_7", "2026-01-01T00:00:01.000Z"),
        snapshot("tab_8", "2026-01-01T00:00:02.000Z"),
      ],
      serverEpoch: "server-a",
      revision: 1,
    });
    await using screen = await renderHost();

    const host = screen.container.querySelector("[data-electron-browser-host]")!;
    const webviews = () => [...host.querySelectorAll("webview")];
    const before = webviews();
    expect(before.map((node) => node.getAttribute("data-preview-server-tab")).toSorted()).toEqual([
      "tab_7",
      "tab_8",
    ]);

    // Electron destroys a webview's guest when its element leaves the DOM, so a reorder that
    // detaches and re-inserts the element blanks the tab.
    const detached: Node[] = [];
    const observer = new MutationObserver((records) => {
      for (const record of records) detached.push(...record.removedNodes);
    });
    observer.observe(host, { childList: true, subtree: true });

    await act(async () => {
      reconcilePreviewServerSessions(threadRef, {
        sessions: [
          snapshot("tab_8", "2026-01-01T00:00:02.000Z"),
          snapshot("tab_7", "2026-01-01T00:00:03.000Z"),
        ],
        serverEpoch: "server-a",
        revision: 2,
      });
    });
    observer.takeRecords().forEach((record) => detached.push(...record.removedNodes));
    observer.disconnect();

    expect(detached).toEqual([]);
    const after = webviews();
    expect(after).toHaveLength(2);
    expect(after.every((node, index) => node.isSameNode(before[index]!))).toBe(true);
  });
});
