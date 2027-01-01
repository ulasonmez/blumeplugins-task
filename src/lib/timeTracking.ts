import { pluginRequest } from "@/lib/pluginRequest";

export const startTimer = (pluginId: string, todoId: string) => pluginRequest(pluginId, {
    action: "start", todoId, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
});
export const pauseTimer = (pluginId: string) => pluginRequest(pluginId, { action: "pause" });
export const stopAndAddManualTime = (pluginId: string, todoId: string, endMillis: number, discard = false) =>
    pluginRequest(pluginId, { action: "recover", todoId, endMillis, discard });
export const addManualTime = (pluginId: string, todoId: string, seconds: number, note?: string) =>
    pluginRequest(pluginId, { action: "manual", todoId, seconds, note });
export const completeTodoWithTimerCheck = (pluginId: string, todoId: string) =>
    pluginRequest(pluginId, { action: "complete", todoId });
export const deleteTimeEntry = (pluginId: string, todoId: string, entryId: string) =>
    pluginRequest(pluginId, { action: "deleteEntry", todoId, entryId });
export const deleteTodoSafely = (pluginId: string, todoId: string) =>
    pluginRequest(pluginId, { action: "deleteTodo", todoId });
