/**
 * Personal build notes rendered in Settings → 关于我们.
 *
 * This branch is a long-lived custom build, so the version is the build date in
 * `YYYYMMDD` form rather than a semver bump. Add a new entry at the top for each
 * custom build; the portable build workflow names its ZIP after the first entry,
 * so the newest build always produces a dated artifact.
 *
 * Keep the newest entry first — nothing here sorts the list.
 */
export interface PersonalBuildEntry {
  version: string;
  notes: string[];
}

export const PERSONAL_BUILD_ENTRIES: PersonalBuildEntry[] = [
  {
    version: "20261217",
    notes: [
      "修复加载大量结果后固定、切换结果标签页会卡顿的问题：固定/取消固定只改标记，不再把整份结果重新写入本地缓存；固定结果保留在内存中，切走不再被回收，切回来无需从磁盘恢复。",
      "结果快照去掉重复的结果副本，内容未变化时不再重复写入本地缓存，减少含大字段结果保存时的卡顿。",
    ],
  },
  {
    version: "20261214",
    notes: [
      "修复 Oracle 查询字段信息很慢的问题：原来每取一个字段都要单独查一次数据字典，44 个字段就是 88 次查找；现在改为按表一次性关联查询。",
      "设置里的「清空日志」现在会提示「日志已清空」，按钮上还会显示当前日志条数，清完一看就知道生效了。",
    ],
  },
  {
    version: "20261211",
    notes: [
      "新增「查看表属性」：在 SQL 编辑器里右键表名即可打开，含表注释、字段注释、索引、外键、约束。",
      "修复查看表属性加载很慢的问题：统计信息改为按单表查询，不再为一张表扫描整个 schema 的段信息。",
      "排序修复：加载全部行后点击列排序，保持完整结果集，不再退回第一页。",
    ],
  },
];

/** Newest personal build version, used by the portable build artifact name. */
export const PERSONAL_BUILD_VERSION = PERSONAL_BUILD_ENTRIES[0]?.version ?? "";
