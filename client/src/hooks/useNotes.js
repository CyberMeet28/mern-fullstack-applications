import { useState, useEffect, useCallback } from "react";
import api from "../api";

// Keep pinned notes at the top, ordered by most recently updated
function sortNotes(list) {
    return [...list].sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) {
            return a.pinned ? -1 : 1;
        }
        return new Date(b.updatedAt) - new Date(a.updatedAt);
    });
}

export function useNotes() {
    const [notes, setNotes] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const fetchNotes = useCallback(async (searchQuery, signal) => {
        setLoading(true);
        setError("");

        try {
            const params = {};
            if (searchQuery && searchQuery.trim()) {
                params.search = searchQuery.trim();
            }

            const res = await api.get("/notes", { params, signal });
            setNotes(sortNotes(res.data));
        } catch (err) {
            if (!signal?.aborted) {
                setError(err.response?.data?.message || "Failed to load notes");
            }
        } finally {
            if (!signal?.aborted) {
                setLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        const timer = setTimeout(() => {
            fetchNotes(search, controller.signal);
        }, 220);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [search, fetchNotes]);

    const addNote = async (data) => {
        setSaving(true);
        try {
            const res = await api.post("/notes", data);
            const created = res.data;
            const query = search.trim().toLowerCase();
            if (!query || created.title.toLowerCase().includes(query)) {
                setNotes(prev => sortNotes([created, ...prev]));
            }
            return created;
        } finally {
            setSaving(false);
        }
    };

    const updateNote = async (id, data) => {
        setSaving(true);
        try {
            const res = await api.put(`/notes/${id}`, data);
            const updated = res.data;
            const query = search.trim().toLowerCase();
            setNotes(prev => {
                const next = prev
                    .map(item => (item._id === id ? updated : item))
                    .filter(item => !query || item.title.toLowerCase().includes(query));
                return sortNotes(next);
            });
            return updated;
        } finally {
            setSaving(false);
        }
    };

    const togglePin = async (note) => {
        const res = await api.patch(`/notes/${note._id}/pin`, {
            pinned: !note.pinned
        });
        const updated = res.data;
        setNotes(prev => sortNotes(prev.map(item => (item._id === note._id ? updated : item))));
        return updated;
    };

    const deleteNote = async (id) => {
        await api.delete(`/notes/${id}`);
        setNotes(prev => prev.filter(item => item._id !== id));
    };

    return {
        notes,
        search,
        setSearch,
        loading,
        saving,
        error,
        addNote,
        updateNote,
        togglePin,
        deleteNote,
        reloadNotes: () => fetchNotes(search)
    };
}
