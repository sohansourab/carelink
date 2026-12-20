import { useCallback, useEffect, useRef, useState } from "react";
import {
  completeTask as completeTaskRequest,
  createNote,
  deleteNote as deleteNoteRequest,
  deleteTask as deleteTaskRequest,
  getDashboard,
  listNotes,
  snoozeTask as snoozeTaskRequest,
  updateNote as updateNoteRequest,
  updateTask as updateTaskRequest,
} from "../api/client";

const NOTES_PAGE_SIZE = 10;

const EMPTY_STATE = {
  parentId: null,
  dashboard: null,
  notes: [],
  notesHasMore: false,
  notesPage: 1,
  loading: false,
  error: "",
};

function normalizeNotesResponse(response) {
  if (Array.isArray(response)) {
    return { notes: response, hasMore: false, page: 1 };
  }
  return {
    notes: response?.notes || [],
    hasMore: Boolean(response?.hasMore),
    page: response?.page || 1,
  };
}

export function useParentData(parentId) {
  const [state, setState] = useState(EMPTY_STATE);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadingMoreNotes, setLoadingMoreNotes] = useState(false);

  // Latest-issued dashboard request wins; stale responses are ignored.
  const dashboardRequestRef = useRef(0);
  // Guards against duplicate in-flight mutations (e.g. double-clicks).
  const completingTaskRef = useRef(false);
  const addingNoteRef = useRef(false);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    if (!parentId) {
      setState(EMPTY_STATE);
      return;
    }

    let active = true;
    const requestId = ++dashboardRequestRef.current;
    setState({ ...EMPTY_STATE, parentId, loading: true });

    Promise.all([
      getDashboard(parentId),
      listNotes(parentId, { limit: NOTES_PAGE_SIZE }),
    ])
      .then(([dashboard, notesResponse]) => {
        if (!active || dashboardRequestRef.current !== requestId) return;
        const { notes, hasMore, page } = normalizeNotesResponse(notesResponse);
        setState({
          parentId,
          dashboard,
          notes,
          notesHasMore: hasMore,
          notesPage: page,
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
          notesHasMore: false,
          notesPage: 1,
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
  const notesHasMore = isCurrent ? state.notesHasMore : false;
  const notesPage = isCurrent ? state.notesPage : 1;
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

  async function refreshNotes() {
    const response = await listNotes(parentId, { limit: NOTES_PAGE_SIZE });
    const {
      notes: freshNotes,
      hasMore,
      page,
    } = normalizeNotesResponse(response);
    setState((prev) =>
      prev.parentId === parentId
        ? {
            ...prev,
            notes: freshNotes,
            notesHasMore: hasMore,
            notesPage: page,
          }
        : prev
    );
    return freshNotes;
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

  async function editTask(taskId, data) {
    const updated = await updateTaskRequest(parentId, taskId, data);
    await refreshDashboard();
    return updated;
  }

  async function removeTask(taskId) {
    await deleteTaskRequest(parentId, taskId);
    await refreshDashboard();
  }

  async function snoozeTask(taskId, minutes = 30, reason) {
    const payload = { minutes };
    if (reason?.trim()) payload.reason = reason.trim();
    await snoozeTaskRequest(parentId, taskId, payload);
    await Promise.all([refreshDashboard(), refreshNotes()]);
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

  async function editNote(noteId, body) {
    const updated = await updateNoteRequest(parentId, noteId, body);
    setState((prev) =>
      prev.parentId === parentId
        ? {
            ...prev,
            notes: prev.notes.map((note) =>
              note._id === noteId ? updated : note
            ),
          }
        : prev
    );
    return updated;
  }

  async function removeNote(noteId) {
    await deleteNoteRequest(parentId, noteId);
    setState((prev) =>
      prev.parentId === parentId
        ? { ...prev, notes: prev.notes.filter((note) => note._id !== noteId) }
        : prev
    );
  }

  async function loadMoreNotes() {
    if (loadingMoreRef.current || !notesHasMore) return;
    loadingMoreRef.current = true;
    setLoadingMoreNotes(true);
    try {
      const response = await listNotes(parentId, {
        page: notesPage + 1,
        limit: NOTES_PAGE_SIZE,
      });
      const {
        notes: newNotes,
        hasMore,
        page,
      } = normalizeNotesResponse(response);
      setState((prev) => {
        if (prev.parentId !== parentId) return prev;
        const knownIds = new Set(prev.notes.map((note) => note._id));
        const merged = [
          ...prev.notes,
          ...newNotes.filter((note) => !knownIds.has(note._id)),
        ];
        return {
          ...prev,
          notes: merged,
          notesHasMore: hasMore,
          notesPage: page,
        };
      });
    } finally {
      loadingMoreRef.current = false;
      setLoadingMoreNotes(false);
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
    editTask,
    removeTask,
    snoozeTask,
    editNote,
    removeNote,
    hasMoreNotes: notesHasMore,
    loadMoreNotes,
    loadingMoreNotes,
  };
}
