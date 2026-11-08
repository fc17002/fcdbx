// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { createI18n } from "vue-i18n";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { QueryResult, QueryTab } from "@/types/database";

vi.mock("@/components/editor/QueryEditor.vue", () => ({ __esModule: true, default: { render: () => null } }));
vi.mock("@/composables/useToolbarOverflow", async () => {
  const { ref } = await import("vue");
  return { useToolbarOverflow: () => ({ tier: ref(0) }) };
});
vi.mock("@/lib/tabs/tabResultCache", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/tabs/tabResultCache")>()),
  writeTabResultSnapshot: vi.fn().mockResolvedValue(false),
}));
vi.mock("@/components/grid/DataGrid.vue", async () => {
  const { h } = await import("vue");
  return {
    __esModule: true,
    default: {
      setup(_props: unknown, { slots }: { slots: Record<string, ((props: { compact: boolean }) => unknown) | undefined> }) {
        return () => h("div", slots["result-toolbar-leading"]?.({ compact: false }));
      },
    },
  };
});
import ContentArea from "../ContentArea.vue";
import { useQueryStore } from "@/stores/queryStore";

const cleanups: Array<() => void> = [];
afterEach(async () => {
  await vi.dynamicImportSettled();
  cleanups.splice(0).forEach((cleanup) => cleanup());
  document.body.replaceChildren();
  window.localStorage?.clear();
});

async function mountResults(pinned = false) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const result: QueryResult = { columns: ["id"], rows: [[1]], affected_rows: 0, execution_time_ms: 1 };
  const tab = reactive<QueryTab>({
    id: "query",
    title: "Query",
    connectionId: "sqlite",
    database: "app",
    mode: "query",
    sql: "SELECT 1",
    isExecuting: false,
    result,
    results: [result],
    activeResultRunId: "first",
    resultRuns: [
      { id: "first", title: "First", sequence: 1, sql: "SELECT 1", createdAt: 1, result, results: [result] },
      { id: "second", title: "Second", sequence: 2, sql: "SELECT 1", createdAt: 2, result, results: [result], pinned },
    ],
  });
  const queries = useQueryStore();
  queries.tabs.push(tab);
  const host = document.createElement("div");
  document.body.append(host);
  const app = createApp({
    render: () =>
      h(ContentArea, {
        activeTab: tab,
        activeOutputView: "result",
        executableSql: "",
        formatSqlRequest: null,
        compressSqlRequest: null,
        selectedSql: "",
        cursorPos: 0,
        resultOnly: true,
        blockDangerousRedisCommands: false,
      }),
  });
  app.use(pinia);
  app.use(createI18n({ legacy: false, locale: "en", messages: { en: {} }, missingWarn: false, fallbackWarn: false }));
  app.mount(host);
  cleanups.push(() => app.unmount());
  await vi.dynamicImportSettled();
  await nextTick();
  await nextTick();
  return { host, tab, queries };
}

describe("manual result-tab pinning", () => {
  it("selects on single click without changing the pin", async () => {
    const { host, tab } = await mountResults();
    host.querySelectorAll<HTMLButtonElement>("[data-result-run-tab]")[1]!.click();
    await vi.waitFor(() => expect(tab.activeResultRunId).toBe("second"));
    expect(tab.resultRuns![1]!.pinned).toBe(false);
  });

  it("pins and unpins only on double click", async () => {
    const { host, tab } = await mountResults();
    const second = host.querySelectorAll<HTMLButtonElement>("[data-result-run-tab]")[1]!;
    second.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    await vi.waitFor(() => {
      expect(tab.activeResultRunId).toBe("second");
      expect(tab.resultRuns![1]!.pinned).toBe(true);
    });
    second.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    await vi.waitFor(() => expect(tab.resultRuns![1]!.pinned).toBeUndefined());
  });

  it("keeps an existing pin when the tab is only selected", async () => {
    const { host, tab } = await mountResults(true);
    expect(tab.resultRuns![1]!.pinned).toBe(true);
    host.querySelectorAll<HTMLButtonElement>("[data-result-run-tab]")[1]!.click();
    await vi.waitFor(() => expect(tab.activeResultRunId).toBe("second"));
    expect(tab.resultRuns![1]!.pinned).toBe(true);
  });

  it("pins the current result from the toolbar and creates its result tab when needed", async () => {
    const { host, tab } = await mountResults();
    tab.resultRuns = undefined;
    tab.activeResultRunId = undefined;
    await nextTick();
    host.querySelector<HTMLButtonElement>("[data-active-result-pin]")!.click();
    await vi.waitFor(() => expect(tab.resultRuns).toHaveLength(1));
    expect(tab.resultRuns?.[0]?.pinned).toBe(true);
    expect(tab.activeResultRunId).toBe(tab.resultRuns?.[0]?.id);
  });
});
