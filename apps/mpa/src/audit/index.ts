import $ from "jquery";
import { type AuditLog, api } from "../api";
import { cloneTemplate, formatDate } from "../lib/utils.ts";

let allLogs: AuditLog[] = [];

const ACTION_COLORS: Record<string, string> = {
  CREATE: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  UPDATE: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  DELETE: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

const ACTION_ICONS: Record<string, string> = {
  CREATE: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />',
  UPDATE:
    '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />',
  DELETE:
    '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />',
};

async function loadAuditLogs(): Promise<void> {
  try {
    const response = await api.getAuditLogs();
    allLogs = response.log;
    renderLogs(allLogs);
  } catch {
    $("#auditList").empty().append(cloneTemplate("tpl-empty-error"));
  }
}

function renderLogs(logs: AuditLog[]): void {
  const $container = $("#auditList");
  if (!$container.length) return;

  if (logs.length === 0) {
    $container.empty().append(cloneTemplate("tpl-empty-no-logs"));
    return;
  }

  $container.empty();
  for (const log of logs) {
    const $entry = cloneTemplate("tpl-audit-entry");
    const colorClass = ACTION_COLORS[log.action] || ACTION_COLORS.UPDATE;
    const iconPath = ACTION_ICONS[log.action] || ACTION_ICONS.UPDATE;

    $entry.find("[data-field='icon-bg']").addClass(colorClass);
    $entry.find("[data-field='icon']").html(iconPath);
    $entry.find("[data-field='action-badge']").addClass(colorClass).text(log.action);
    $entry.find("[data-field='table']").text(log.tableName);
    $entry.find("[data-field='record-id']").text(`#${log.recordId}`);
    $entry.find("[data-field='timestamp']").text(formatDate(log.timestamp));
    $entry.find("[data-field='user-id']").text(`User #${log.userId}`);

    if (log.newValue) {
      try {
        const parsedValue = JSON.parse(log.newValue) as Record<string, unknown>;
        const entries = typeof parsedValue !== "string" ? Object.entries(parsedValue).filter(([key]) => key !== "id") : [["reason", parsedValue]];

        for (const [key, value] of entries) {
          const $tmpl = cloneTemplate("tpl-entry-details");
          $tmpl.find("[data-field='key']").text(`${key}:`);
          $tmpl.find("[data-field='value']").text(String(value));
          $entry.find("[data-field='details']").append($tmpl);
        }
      } catch {
        $entry.find("[data-field='details']").remove();
      }
    } else {
      $entry.find("[data-field='details']").remove();
    }

    $container.append($entry);
  }
}

function filterLogs(): void {
  const actionFilter = $("#actionFilter").val() as string;
  const tableFilter = $("#tableFilter").val() as string;

  let filtered = allLogs;

  if (actionFilter) {
    filtered = filtered.filter((log) => log.action === actionFilter);
  }

  if (tableFilter) {
    filtered = filtered.filter((log) => log.tableName === tableFilter);
  }

  renderLogs(filtered);
}

$(() => {
  loadAuditLogs();

  $("#actionFilter").on("change", filterLogs);
  $("#tableFilter").on("change", filterLogs);
});
