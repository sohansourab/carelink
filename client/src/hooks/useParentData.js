import { useCallback, useEffect, useState } from "react";
import {
  completeTask as completeTaskRequest,
  createNote,
  getDashboard,
  listNotes,
} from "../api/client";

const EMPTY_STATE = {
  parentId: null,
  dashboard: null,
  notes: [],
  loading: false,
  error: "",
};

export function useParentData(parentId) {
  const [state, setState] = useState(EMPTY_STATE);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!parentId) {
      setState(EMPTY_STATE);
      return;
    }

    let active = true;
    setState({ ...EMPTY_STATE, parentId, loading: true });

    Promise.all([getDashboard(parentId), listNotes(parentId)])
      .then(([dashboard, notes]) => {
        if (!active) return;
        setState({
          parentId,
          dashboard,
          notes,
          loading: false,
          error: "",
        });
      })
      .catch((err) => {
        if (!active) return;
        setState({
          parentId,
          dashboard: null,
          notes: [],
          loading: false,
          error: err.message,
        });
      });

    return () => {
      active = false;
    };
  }, [parentId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const isCurrent = state.parentId === parentId;
  const dashboard = isCurrent ? state.dashboard : null;
  const notes = isCurrent ? state.notes : [];
  const loading = Boolean(parentId) && (!isCurrent || state.loading);
  const error = isCurrent ? state.error : "";

  async function refreshDashboard() {
    const data = await getDashboard(parentId);
    setState((prev) =>
      prev.parentId === parentId ? { ...prev, dashboard: data } : prev
    );
    return data;
  }

  async function completeTask(taskId, note) {
    await completeTaskRequest(parentId, taskId, note);
    await refreshDashboard();
  }

  async function addNote(body) {
    const note = await createNote(parentId, body);
    setState((prev) =>
      prev.parentId === parentId
        ? { ...prev, notes: [note, ...prev.notes] }
        : prev
    );
    return note;
  }

  return {
    dashboard,
    notes,
    loading,
    error,
    reload,
    refreshDashboard,
    completeTask,
    addNote,
  };
}
