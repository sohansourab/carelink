import { useCallback, useEffect, useRef, useState } from "react";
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

  // Latest-issued dashboard request wins; stale responses are ignored.
  const dashboardRequestRef = useRef(0);
  // Guards against duplicate in-flight mutations (e.g. double-clicks).
  const completingTaskRef = useRef(false);
  const addingNoteRef = useRef(false);

  useEffect(() => {
    if (!parentId) {
      setState(EMPTY_STATE);
      return;
    }

    let active = true;
    const requestId = ++dashboardRequestRef.current;
    setState({ ...EMPTY_STATE, parentId, loading: true });

    Promise.all([getDashboard(parentId), listNotes(parentId)])
      .then(([dashboard, notes]) => {
        if (!active || dashboardRequestRef.current !== requestId) return;
        setState({
          parentId,
          dashboard,
          notes,
          loading: false,
          error: "",
        });
      })
      .catch((err) => {
        if (!active || dashboardRequestRef.current !== requestId) return;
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
    const requestId = ++dashboardRequestRef.current;
    const data = await getDashboard(parentId);
    // Ignore this response if a newer dashboard request has been issued.
    if (dashboardRequestRef.current === requestId) {
      setState((prev) =>
        prev.parentId === parentId ? { ...prev, dashboard: data } : prev
      );
    }
    return data;
  }

  async function completeTask(taskId, note) {
    // Ignore while another completion is still in flight.
    if (completingTaskRef.current) return;
    completingTaskRef.current = true;
    try {
      await completeTaskRequest(parentId, taskId, note);
      await refreshDashboard();
    } finally {
      completingTaskRef.current = false;
    }
  }

  async function addNote(body) {
    // Ignore while another note submission is still in flight.
    if (addingNoteRef.current) return;
    addingNoteRef.current = true;
    try {
      const note = await createNote(parentId, body);
      setState((prev) =>
        prev.parentId === parentId &&
        !prev.notes.some((existing) => existing._id === note._id)
          ? { ...prev, notes: [note, ...prev.notes] }
          : prev
      );
      return note;
    } finally {
      addingNoteRef.current = false;
    }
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
