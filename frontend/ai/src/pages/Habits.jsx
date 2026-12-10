import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Archive,
  Pencil,
  Trash2,
  Flame,
  Trophy,
  ArchiveRestore,
  Sparkles,
} from "lucide-react";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getReminders } from "../api/reminderApi.js";
import ReminderModal from "../components/ReminderModal.jsx";
import ReminderBadge from "../components/ReminderBadge.jsx";
import Modal from "../components/Modal.jsx";
import HabitForm from "../components/HabitForm.jsx";
import HabitSuggestionModal from "../components/HabitSuggestionModal.jsx";
import LoadingSpinner from "../components/LoadingSpinner.jsx";
import { CATEGORIES } from "../utils/constants.js";
import { streakFromKeys } from "../utils/dateHelpers.js";
import HabitIcon from "../components/HabitIcon.jsx";
import { format, subDays } from "date-fns";

export default function Habits() {
  const { user } = useAuth();
  const [remindersByHabit, setRemindersByHabit] = useState({});
  const [remindersLoading, setRemindersLoading] = useState(true);
  const [reminderError, setReminderError] = useState("");
  const [selectedHabit, setSelectedHabit] = useState(null);

  const loadReminders = async () => {
    setRemindersLoading(true);
    setReminderError("");
    try {
      const data = await getReminders();
      const reminders = Array.isArray(data) ? data : data.reminders;
      if (!Array.isArray(reminders)) {
        throw new Error("Unexpected reminder response.");
      }
      const byHabit = {};
      for (const reminder of reminders) {
        const id = reminder.habit?._id || reminder.habit;
        if (id) byHabit[id] = reminder;
      }
      setRemindersByHabit(byHabit);
    } catch (error) {
      setReminderError(error.response?.data?.message || "Unable to load reminders.");
    } finally {
      setRemindersLoading(false);
    }
  };
  const [habits, setHabits] = useState([]);
  const [logsByHabit, setLogsByHabit] = useState({});
  const [loading, setLoading] = useState(true);

  const [showArchived, setShowArchived] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [habitsRes, rangeRes] = await Promise.all([
        api.get("/habits", { params: { includeArchived: "true" } }),
        api.get("/logs/range", {
          params: {
            start: format(subDays(new Date(), 89), "yyyy-MM-dd"),
            end: format(new Date(), "yyyy-MM-dd"),
          },
        }),
      ]);
      setHabits(habitsRes.data);
      const byId = {};
      for (const h of habitsRes.data) byId[h._id] = [];
      for (const l of rangeRes.data) {
        if (!byId[l.habitId]) byId[l.habitId] = [];
        byId[l.habitId].push(l.completedDate);
      }
      for (const k of Object.keys(byId)) byId[k] = byId[k].sort().reverse();
      setLogsByHabit(byId);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    loadReminders();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return habits.filter((h) => {
      if (!showArchived && h.isArchived) return false;
      if (showArchived && !h.isArchived) return false;
      if (category !== "All" && h.category !== category) return false;
      if (q && !h.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [habits, query, category, showArchived]);

  const activeCount = habits.filter((h) => !h.isArchived).length;
  const archivedCount = habits.filter((h) => h.isArchived).length;

  const save = async (data) => {
    setSubmitting(true);
    try {
      if (editing) {
        const res = await api.put(`/habits/${editing._id}`, data);
        setHabits((hs) => hs.map((h) => (h._id === res.data._id ? res.data : h)));
      } else {
        const res = await api.post("/habits", data);
        setHabits((hs) => [...hs, res.data]);
        setLogsByHabit((p) => ({ ...p, [res.data._id]: [] }));
      }
      setFormOpen(false);
      setEditing(null);
    } finally {
      setSubmitting(false);
    }
  };

  const archive = async (habit) => {
    const res = await api.put(`/habits/${habit._id}/archive`);
    setHabits((hs) => hs.map((h) => (h._id === res.data._id ? res.data : h)));
  };

  const remove = async (habit) => {
    await api.delete(`/habits/${habit._id}`);
    setHabits((hs) => hs.filter((h) => h._id !== habit._id));
    setDeleteTarget(null);
    setRemindersByHabit((previous) => {
      const next = { ...previous };
      delete next[habit._id];
      return next;
    });
  };

  const acceptSuggestion = async (s) => {
    const res = await api.post("/habits", {
      name: s.name,
      description: s.description,
      category: s.category,
      frequency: s.frequency,
      icon: s.icon,
      targetDays: s.frequency === "daily" ? 7 : 3,
    });
    setHabits((hs) => [...hs, res.data]);
    setLogsByHabit((p) => ({ ...p, [res.data._id]: [] }));
  };

  if (loading) return <LoadingSpinner full />;

  return (
    <div className="w-full min-w-0 space-y-4 md:space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            All habits
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Manage every habit you've ever created.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex items-center gap-2">
          <button
            className="btn-secondary"
            onClick={() => setSuggestOpen(true)}
          >
            <Sparkles size={14} />
            <span>AI Suggest</span>
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus size={14} />
            New habit
          </button>
        </div>
      </div>

      {reminderError && (
        <div role="alert" className="card p-3 flex items-center justify-between gap-3 text-sm">
          <span className="text-rose-500">{reminderError}</span>
          <button type="button" className="btn-secondary" onClick={loadReminders}>
            Retry
          </button>
        </div>
      )}

      <div className="card min-w-0 p-3 md:p-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-faint pointer-events-none"
            />
            <input
              className="input pl-9"
              placeholder="Search habits..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className="input md:w-52"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="All">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <div className="grid grid-cols-2 md:inline-flex rounded-xl glass overflow-hidden text-xs md:text-sm">
            <button
              onClick={() => setShowArchived(false)}
              className={`px-3.5 py-2.5 font-medium transition ${
                !showArchived
                  ? "bg-brand-500/15 text-brand-700 dark:text-brand-300"
                  : "text-soft hover:bg-[var(--surface-hover)]"
              }`}
            >
              Active · {activeCount}
            </button>
            <button
              onClick={() => setShowArchived(true)}
              className={`px-3.5 py-2.5 font-medium transition border-l divider ${
                showArchived
                  ? "bg-brand-500/15 text-brand-700 dark:text-brand-300"
                  : "text-soft hover:bg-[var(--surface-hover)]"
              }`}
            >
              Archived · {archivedCount}
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-10 text-center">
          <div className="text-5xl mb-3">{showArchived ? "🗂️" : "🎯"}</div>
          <div className="font-medium">
            {showArchived
              ? "Nothing archived"
              : habits.length === 0
              ? "No habits yet"
              : "No habits match your filter"}
          </div>
          <div className="text-sm text-muted mt-1">
            {showArchived
              ? "Archived habits keep their history but stay out of your daily list."
              : habits.length === 0
              ? "Start small — something you can do in under 5 minutes."
              : "Try clearing your search or category filter."}
          </div>
          {!showArchived && habits.length === 0 && (
            <button
              className="btn-primary mt-4"
              onClick={() => setFormOpen(true)}
            >
              <Plus size={14} />
              Create habit
            </button>
          )}
        </div>
      ) : (
       <div className="space-y-3">
  {filtered.map((h) => {
    const keys = logsByHabit[h._id] || [];
    const { current, longest } = streakFromKeys(keys);

    return (
      <div
        key={h._id}
        className={`card min-w-0 p-3 md:p-4 ${
          h.isArchived ? "opacity-70" : ""
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">

          {/* Habit information */}
          <div className="flex flex-1 min-w-0 items-start gap-3">

            <div
              className="w-10 h-10 md:w-11 md:h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: `${h.color}26`,
                color: h.color,
              }}
            >
              <HabitIcon icon={h.icon} size={20} />
            </div>

            <div className="flex-1 min-w-0">

              <div className="font-medium text-sm md:text-base break-words">
                {h.name}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">

                <span className="chip text-[10px] md:text-xs">
                  {h.category}
                </span>

                <span className="chip text-[10px] md:text-xs">
                  {h.frequency}
                </span>

                {h.isArchived && (
                  <span className="chip bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    Archived
                  </span>
                )}

              </div>

              {h.description && (
                <div className="text-xs md:text-sm text-muted mt-2 break-words">
                  {h.description}
                </div>
              )}

              {!h.isArchived && (
                <div className="mt-2 min-w-0">
                  <ReminderBadge
                    reminder={remindersByHabit[h._id] || null}
                    timezone={user?.timezone || "UTC"}
                    compact
                    loading={remindersLoading}
                    disabled={Boolean(reminderError)}
                    onClick={() => setSelectedHabit(h)}
                  />
                </div>
              )}

            </div>

          </div>

          {/* Streaks and actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t divider sm:border-0 sm:pt-0 sm:shrink-0">

            <div className="flex items-center gap-3 text-xs">

              <div
                className="flex items-center gap-1"
                title="Current streak"
              >
                <Flame
                  size={15}
                  className={
                    current > 0
                      ? "text-orange-500"
                      : "text-faint"
                  }
                />

                <span className="font-medium">
                  {current}
                </span>
              </div>

              <div
                className="flex items-center gap-1"
                title="Longest streak"
              >
                <Trophy
                  size={15}
                  className="text-amber-500"
                />

                <span className="font-medium">
                  {longest}
                </span>
              </div>

              <div className="text-muted hidden lg:block">
                {keys.length} total
              </div>

            </div>

            <div className="flex items-center gap-1">

              <button
                type="button"
                className="w-[44px] h-[44px] rounded-lg flex items-center justify-center text-soft hover:bg-[var(--surface-hover)]"
                onClick={() => {
                  setEditing(h);
                  setFormOpen(true);
                }}
                title="Edit"
                aria-label="Edit habit"
              >
                <Pencil size={16} />
              </button>

              <button
                type="button"
                className="w-[44px] h-[44px] rounded-lg flex items-center justify-center text-soft hover:bg-[var(--surface-hover)]"
                onClick={() => archive(h)}
                title={h.isArchived ? "Unarchive" : "Archive"}
                aria-label={h.isArchived ? "Unarchive habit" : "Archive habit"}
              >
                {h.isArchived ? (
                  <ArchiveRestore size={16} />
                ) : (
                  <Archive size={16} />
                )}
              </button>

              <button
                type="button"
                className="w-[44px] h-[44px] rounded-lg flex items-center justify-center text-rose-500 hover:bg-rose-500/10"
                onClick={() => setDeleteTarget(h)}
                title="Delete"
                aria-label="Delete habit"
              >
                <Trash2 size={16} />
              </button>

            </div>

          </div>

        </div>
      </div>
    );
  })}
</div>
      )}

      <Modal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        title={editing ? "Edit habit" : "New habit"}
      >
        <HabitForm
          initial={editing}
          submitting={submitting}
          onCancel={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          onSubmit={save}
        />
      </Modal>

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete habit?"
        maxWidth="max-w-sm"
      >
        <p className="text-sm text-soft">
          This will permanently delete <b>{deleteTarget?.name}</b> and all its
          history. This can't be undone.
        </p>
        <div className="flex justify-end gap-2 mt-5">
          <button
            className="btn-secondary"
            onClick={() => setDeleteTarget(null)}
          >
            Cancel
          </button>
          <button
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-rose-500 to-red-600 px-4 py-2.5 text-sm font-medium text-white hover:brightness-110 shadow-lg shadow-rose-500/30 transition"
            onClick={() => remove(deleteTarget)}
          >
            Delete
          </button>
        </div>
      </Modal>

      {selectedHabit && (
        <ReminderModal
          key={selectedHabit._id}
          habit={selectedHabit}
          onClose={() => setSelectedHabit(null)}
          onSaved={(reminder) => {
            const habitId = selectedHabit._id;
            setRemindersByHabit((previous) => {
              const next = { ...previous };
              if (reminder) next[habitId] = reminder;
              else delete next[habitId];
              return next;
            });
          }}
        />
      )}

      <HabitSuggestionModal
        open={suggestOpen}
        onClose={() => setSuggestOpen(false)}
        onAccept={acceptSuggestion}
      />
    </div>
  );
}
