<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Info, KeyRound, Link2, ListTree, Loader2, ShieldCheck } from "@lucide/vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatMetadataColumnTypeLabel } from "@/lib/dataGrid/dataGridColumnType";
import { formatObjectBrowserBytes, formatObjectBrowserCount } from "@/lib/table/objectBrowserRows";
import { filterObjectBrowserTableColumns } from "@/lib/table/objectBrowserTableInfo";
import { tableColumnDefaultDisplayValue } from "@/lib/table/tableColumnDefaultPresentation";
import type { ColumnInfo, ConstraintInfo, ForeignKeyInfo, IndexInfo, ObjectStatistics } from "@/types/database";

type TablePropertiesTab = "overview" | "columns" | "indexes" | "foreignKeys" | "constraints";

const props = defineProps<{
  open: boolean;
  tableName: string;
  database: string;
  schema?: string;
  comment?: string | null;
  owner?: string | null;
  statistics?: ObjectStatistics | null;
  columns: ColumnInfo[];
  indexes: IndexInfo[];
  foreignKeys: ForeignKeyInfo[];
  constraints: ConstraintInfo[];
  loading: boolean;
  /** Indexes, foreign keys, constraints and statistics are still being fetched. */
  detailLoading?: boolean;
  error?: string;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
}>();

const { t } = useI18n();
const activeTab = ref<TablePropertiesTab>("overview");
const searchQuery = ref("");

const title = computed(() => [props.schema, props.tableName].filter(Boolean).join("."));
const filteredColumns = computed(() => filterObjectBrowserTableColumns(props.columns, searchQuery.value));
const normalizedSearch = computed(() => searchQuery.value.trim().toLocaleLowerCase());

const tabs = computed(() => [
  { id: "overview" as const, label: t("grid.tableInfoOverview"), icon: Info },
  { id: "columns" as const, label: t("grid.tableInfoColumns"), icon: ListTree, count: props.columns.length },
  // Counts stay blank until the secondary facets land, so a slow Oracle schema
  // never flashes "(0)" before the real numbers arrive.
  { id: "indexes" as const, label: t("grid.tableInfoIndexes"), icon: KeyRound, count: props.detailLoading ? undefined : props.indexes.length },
  { id: "foreignKeys" as const, label: t("grid.tableInfoForeignKeys"), icon: Link2, count: props.detailLoading ? undefined : props.foreignKeys.length },
  { id: "constraints" as const, label: t("grid.tableInfoConstraints"), icon: ShieldCheck, count: props.detailLoading ? undefined : props.constraints.length },
]);

const overviewRows = computed(() => {
  const stats = props.statistics;
  const rows = [
    { label: t("common.table"), value: props.tableName },
    { label: t("common.schema"), value: props.schema ?? "" },
    { label: t("common.database"), value: props.database },
    { label: t("grid.tableOwner"), value: props.owner ?? "", mono: true },
    { label: t("structureEditor.comment"), value: props.comment ?? "" },
    { label: t("grid.tableInfoEstimatedRows"), value: formatObjectBrowserCount(stats?.estimated_rows), mono: true },
    { label: t("grid.tableInfoTotalSize"), value: formatObjectBrowserBytes(stats?.total_bytes), mono: true },
    { label: t("grid.tableInfoDataLength"), value: formatObjectBrowserBytes(stats?.data_length), mono: true },
    { label: t("grid.tableInfoEngine"), value: stats?.engine ?? "", mono: true },
    { label: t("grid.tableInfoCreatedAt"), value: stats?.created_at ?? "", mono: true },
    { label: t("grid.tableInfoUpdatedAt"), value: stats?.updated_at ?? "", mono: true },
    { label: t("grid.tableInfoCollation"), value: stats?.collation ?? "", mono: true },
    { label: t("grid.tableInfoRowFormat"), value: stats?.row_format ?? "", mono: true },
    { label: t("grid.tableInfoAvgRowLength"), value: formatObjectBrowserBytes(stats?.avg_row_length), mono: true },
    { label: t("grid.tableInfoMaxDataLength"), value: formatObjectBrowserBytes(stats?.max_data_length), mono: true },
    { label: t("grid.tableInfoIndexLength"), value: formatObjectBrowserBytes(stats?.index_length), mono: true },
    { label: t("grid.tableInfoAutoIncrement"), value: stats?.auto_increment ?? "", mono: true },
    { label: t("grid.tableInfoDataFree"), value: formatObjectBrowserBytes(stats?.data_free), mono: true },
  ];
  if (!normalizedSearch.value) return rows.filter((row) => row.value);
  return rows.filter((row) => row.value && (row.label.toLocaleLowerCase().includes(normalizedSearch.value) || row.value.toLocaleLowerCase().includes(normalizedSearch.value)));
});

function formatColumnType(column: ColumnInfo): string {
  return formatMetadataColumnTypeLabel({
    dataType: column.data_type,
    characterMaximumLength: column.character_maximum_length,
    numericPrecision: column.numeric_precision,
    numericScale: column.numeric_scale,
  });
}

function close() {
  emit("update:open", false);
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      activeTab.value = "overview";
      searchQuery.value = "";
    }
  },
);
</script>

<template>
  <Dialog :open="props.open" @update:open="emit('update:open', $event)">
    <DialogContent class="flex h-[min(780px,calc(var(--dbx-viewport-height)-2rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
      <DialogHeader class="shrink-0 border-b px-5 py-4">
        <DialogTitle class="flex min-w-0 items-center gap-2 pr-8">
          <Info class="h-4 w-4 shrink-0 text-primary" />
          <span class="truncate">{{ t("grid.tableInfo") }}：{{ title }}</span>
        </DialogTitle>
      </DialogHeader>

      <div class="flex shrink-0 flex-wrap items-center gap-1 border-b px-4 py-2">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs transition-colors"
          :class="activeTab === tab.id ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'"
          :aria-selected="activeTab === tab.id"
          role="tab"
          @click="activeTab = tab.id"
        >
          <component :is="tab.icon" class="h-3.5 w-3.5" />
          <span>{{ tab.label }}</span>
          <span v-if="tab.count != null" class="text-[10px] text-muted-foreground">({{ tab.count }})</span>
        </button>
      </div>

      <div class="shrink-0 border-b px-4 py-2">
        <Input v-model="searchQuery" class="h-8 text-xs" :placeholder="t('common.search')" :disabled="props.loading" />
      </div>

      <div class="min-h-0 flex-1 overflow-auto">
        <div v-if="props.loading" class="flex h-full min-h-48 items-center justify-center">
          <Loader2 class="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
        <div v-else-if="props.error" class="m-4 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
          {{ props.error }}
        </div>

        <div v-if="!props.loading && activeTab === 'overview'" class="divide-y">
          <div v-for="row in overviewRows" :key="row.label" class="grid grid-cols-[9rem_minmax(0,1fr)] gap-3 px-4 py-2.5 text-xs">
            <span class="text-muted-foreground">{{ row.label }}</span>
            <span class="min-w-0 select-text break-words" :class="row.mono ? 'font-mono text-[11px]' : ''">{{ row.value }}</span>
          </div>
          <div v-if="overviewRows.length === 0" class="p-8 text-center text-xs text-muted-foreground">{{ t("grid.tableInfoNoResults") }}</div>
        </div>

        <div v-else-if="!props.loading && activeTab === 'columns'">
          <div v-if="filteredColumns.length === 0" class="p-8 text-center text-xs text-muted-foreground">{{ normalizedSearch ? t("grid.tableInfoNoResults") : t("grid.tableInfoEmpty") }}</div>
          <table v-else class="w-full text-xs">
            <thead class="sticky top-0 z-10 bg-muted text-muted-foreground">
              <tr class="border-b">
                <th class="w-8 px-3 py-2 text-left font-medium">#</th>
                <th class="px-3 py-2 text-left font-medium">{{ t("grid.columnName") }}</th>
                <th class="px-3 py-2 text-left font-medium">{{ t("grid.columnType") }}</th>
                <th class="px-3 py-2 text-left font-medium">{{ t("grid.tableInfoNullable") }}</th>
                <th class="px-3 py-2 text-left font-medium">{{ t("structureEditor.defaultValue") }}</th>
                <th class="px-3 py-2 text-left font-medium">{{ t("grid.columnComment") }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(column, index) in filteredColumns" :key="column.name" class="border-b hover:bg-muted/40">
                <td class="px-3 py-2 text-muted-foreground">{{ index + 1 }}</td>
                <td class="px-3 py-2 font-medium">
                  <span class="inline-flex items-center gap-1.5">
                    <KeyRound v-if="column.is_primary_key" class="h-3 w-3 text-amber-500" />
                    {{ column.name }}
                  </span>
                </td>
                <td class="px-3 py-2 font-mono text-[11px] text-muted-foreground">{{ formatColumnType(column) }}</td>
                <td class="px-3 py-2">{{ column.is_nullable ? "YES" : "NO" }}</td>
                <td class="max-w-56 px-3 py-2 font-mono text-[11px]" :title="column.column_default ?? undefined">
                  <span class="block truncate">{{ tableColumnDefaultDisplayValue(column.column_default) }}</span>
                </td>
                <td class="max-w-64 px-3 py-2 text-muted-foreground" :title="column.comment ?? undefined">
                  <span class="block truncate">{{ column.comment || "—" }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-else-if="!props.loading && activeTab === 'indexes'">
          <div v-if="props.detailLoading" class="flex h-full min-h-32 items-center justify-center text-xs text-muted-foreground">
            <Loader2 class="mr-2 h-4 w-4 animate-spin" />{{ t("grid.tableInfoLoadingDetails") }}
          </div>
          <div v-else-if="props.indexes.length === 0" class="p-8 text-center text-xs text-muted-foreground">{{ t("grid.tableInfoEmpty") }}</div>
          <div v-else class="divide-y">
            <div v-for="index in props.indexes" :key="index.name" class="p-4 text-xs">
              <div class="font-medium">{{ index.name }}</div>
              <div class="mt-1 flex flex-wrap gap-1">
                <span v-if="index.is_primary" class="rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-600">PK</span>
                <span v-if="index.is_unique" class="rounded bg-emerald-500/10 px-1.5 py-0.5 text-emerald-600">UNIQUE</span>
                <span v-if="index.index_type" class="rounded bg-muted px-1.5 py-0.5 text-muted-foreground">{{ index.index_type }}</span>
              </div>
              <div class="mt-2 font-mono text-[11px] text-muted-foreground">{{ index.columns.join(", ") }}</div>
            </div>
          </div>
        </div>

        <div v-else-if="!props.loading && activeTab === 'foreignKeys'">
          <div v-if="props.detailLoading" class="flex h-full min-h-32 items-center justify-center text-xs text-muted-foreground">
            <Loader2 class="mr-2 h-4 w-4 animate-spin" />{{ t("grid.tableInfoLoadingDetails") }}
          </div>
          <div v-else-if="props.foreignKeys.length === 0" class="p-8 text-center text-xs text-muted-foreground">{{ t("grid.tableInfoEmpty") }}</div>
          <div v-else class="divide-y">
            <div v-for="foreignKey in props.foreignKeys" :key="`${foreignKey.name}:${foreignKey.column}`" class="p-4 text-xs">
              <div class="font-medium">{{ foreignKey.name }}</div>
              <div class="mt-1 font-mono text-[11px] text-muted-foreground">{{ foreignKey.column }} → {{ foreignKey.ref_schema ? `${foreignKey.ref_schema}.` : "" }}{{ foreignKey.ref_table }}.{{ foreignKey.ref_column }}</div>
              <div v-if="foreignKey.on_delete || foreignKey.on_update" class="mt-1 text-[11px] text-muted-foreground">{{ foreignKey.on_delete ? `ON DELETE ${foreignKey.on_delete}` : "" }}{{ foreignKey.on_update ? ` · ON UPDATE ${foreignKey.on_update}` : "" }}</div>
            </div>
          </div>
        </div>

        <div v-else-if="!props.loading && activeTab === 'constraints'">
          <div v-if="props.detailLoading" class="flex h-full min-h-32 items-center justify-center text-xs text-muted-foreground">
            <Loader2 class="mr-2 h-4 w-4 animate-spin" />{{ t("grid.tableInfoLoadingDetails") }}
          </div>
          <div v-else-if="props.constraints.length === 0" class="p-8 text-center text-xs text-muted-foreground">{{ t("grid.tableInfoEmpty") }}</div>
          <div v-else class="divide-y">
            <div v-for="constraint in props.constraints" :key="constraint.name" class="p-4 text-xs">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="font-medium">{{ constraint.name }}</span>
                <span class="rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">{{ constraint.constraint_type }}</span>
              </div>
              <div v-if="constraint.columns.length" class="mt-1 font-mono text-[11px] text-muted-foreground">{{ constraint.columns.join(", ") }}</div>
              <div v-if="constraint.definition" class="mt-1 whitespace-pre-wrap break-words font-mono text-[11px] text-muted-foreground">{{ constraint.definition }}</div>
            </div>
          </div>
        </div>
      </div>

      <DialogFooter class="shrink-0 border-t px-4 py-3">
        <Button variant="outline" @click="close">{{ t("common.close") }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
