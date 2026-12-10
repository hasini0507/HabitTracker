import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { format } from "date-fns";
import { useLocation } from "react-router-dom";

import {
  Check,
  MessageCircle,
  Search,
  Send,
  UserPlus,
  Users,
  X,
  RefreshCw,
  Loader2,
} from "lucide-react";

import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";
import Challenges from "../components/Challenges.jsx";

// ==========================================
// HELPERS
// ==========================================

const id = (value) =>
  String(value?._id ?? value ?? "");

const initials = (person) =>
  person.avatar ||
  person.name?.charAt(0)?.toUpperCase() ||
  "?";

const errorMessage = (error, fallback) =>
  error.response?.data?.message || fallback;

const Avatar = ({ person }) => (
  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white font-semibold flex items-center justify-center shrink-0">
    {initials(person)}
  </div>
);

function mergeMessages(old, incoming) {
  const map = new Map();

  [...old, ...incoming].forEach((message) => {
    map.set(id(message._id), message);
  });

  return [...map.values()].sort(
    (a, b) =>
      new Date(a.createdAt) -
      new Date(b.createdAt)
  );
}

// ==========================================
// FRIENDS PAGE
// ==========================================

export default function Friends() {
  const { user, updateUser } = useAuth();
  const { hash } = useLocation();

  const userId = user?._id;

  const [data, setData] = useState({
    friends: [],
    incoming: [],
    outgoing: [],
    unread: 0,
  });

  const [leaderboard, setLeaderboard] =
    useState(null);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);

  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [connected, setConnected] = useState(false);

  const activeRef = useRef(null);
  const queryRef = useRef("");
  const busyRef = useRef(false);
  const sendingRef = useRef(false);
  const loadingRef = useRef(false);
  const searchVersion = useRef(0);
  const chatVersion = useRef(0);
  const messagesEndRef = useRef(null);

  // ==========================================
  // LOAD FRIENDS AND LEADERBOARD
  // ==========================================

  const load = useCallback(async () => {
    if (!userId || loadingRef.current) return;

    loadingRef.current = true;

    try {
      const [overview, board] =
        await Promise.allSettled([
          api.get("/friends/overview"),
          api.get("/friends/leaderboard"),
        ]);

      if (overview.status === "fulfilled") {
        const result = overview.value.data;

        setData({
          friends: result.friends || [],
          incoming: result.incoming || [],
          outgoing: result.outgoing || [],
          unread: result.unread || 0,
        });
      } else {
        setError(
          errorMessage(
            overview.reason,
            "Couldn't load friends and requests."
          )
        );
      }

      if (board.status === "fulfilled") {
        setLeaderboard(board.value.data);
      } else {
        console.error(
          "Leaderboard loading failed:",
          board.reason
        );
      }
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [userId]);

  // ==========================================
  // SEARCH FRIENDS
  // ==========================================

  const searchPeople = useCallback(async (value) => {
    const version = ++searchVersion.current;
    const text = value.trim();

    if (!text) {
      setResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);

    try {
      const response = await api.get(
        "/friends/search",
        {
          params: { q: text },
        }
      );

      if (
        version === searchVersion.current &&
        queryRef.current.trim() === text
      ) {
        setResults(
          Array.isArray(response.data)
            ? response.data
            : []
        );
      }
    } catch (err) {
      if (version === searchVersion.current) {
        setError(
          errorMessage(err, "Unable to search users.")
        );
      }
    } finally {
      if (version === searchVersion.current) {
        setSearching(false);
      }
    }
  }, []);

  useEffect(() => {
    queryRef.current = query;

    if (!query.trim()) {
      searchVersion.current += 1;
      setResults([]);
      setSearching(false);
      return;
    }

    const timeout = setTimeout(() => {
      searchPeople(query);
    }, 250);

    return () => {
      clearTimeout(timeout);
      searchVersion.current += 1;
    };
  }, [query, searchPeople]);

  // ==========================================
  // INITIAL LOAD AND POLLING FALLBACK
  // ==========================================

  useEffect(() => {
    if (!userId) return;

    load();

    const interval = setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        navigator.onLine
      ) {
        load();
      }
    }, 15000);

    const handleFocus = () => {
      load();

      if (queryRef.current.trim()) {
        searchPeople(queryRef.current);
      }
    };

    window.addEventListener("focus", handleFocus);
    window.addEventListener("online", handleFocus);

    return () => {
      clearInterval(interval);

      window.removeEventListener(
        "focus",
        handleFocus
      );

      window.removeEventListener(
        "online",
        handleFocus
      );
    };
  }, [userId, load, searchPeople]);

  // ==========================================
  // CLOSE CHAT
  // ==========================================

  const closeChat = useCallback(() => {
    chatVersion.current += 1;

    activeRef.current = null;

    setActive(null);
    setMessages([]);
    setDraft("");
    setChatLoading(false);
  }, []);

  // ==========================================
  // REAL-TIME FRIEND EVENTS
  // ==========================================

useEffect(() => {
  if (import.meta.env.PROD) {
    setConnected(false);
    return;
  }

  const token = localStorage.getItem("token");

    if (!token || !userId) return;

    const base = (
import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD
    ? "https://habit-tracker-backend-blond.vercel.app/api"
    : "http://localhost:8000/api")
    ).replace(/\/$/, "");

    const source = new EventSource(
      `${base}/friends/stream?token=${encodeURIComponent(
        token
      )}`
    );

    source.onopen = () => {
      setConnected(true);
      load();
    };

    source.onerror = () => {
      setConnected(false);
    };

    source.addEventListener(
  "challenges-updated",
  () => {
    window.dispatchEvent(
      new CustomEvent("challenges-updated")
    );
  }
);

    source.addEventListener(
      "friends-updated",
      () => {
        load();

        if (queryRef.current.trim()) {
          searchPeople(queryRef.current);
        }
      }
    );

    source.addEventListener(
      "message",
      (event) => {
        try {
          const message = JSON.parse(event.data);

          const other =
            id(message.sender) === id(userId)
              ? id(message.recipient)
              : id(message.sender);

          if (
            id(activeRef.current?._id) === other
          ) {
            setMessages((old) =>
              mergeMessages(old, [message])
            );

            // Mark incoming messages as read
            // while the conversation is open.
            if (
              id(message.recipient) === id(userId)
            ) {
              api
                .get(`/friends/messages/${other}`)
                .then(() => load())
                .catch(() => {});
            }
          }

          load();
        } catch (err) {
          console.error(
            "Invalid message event:",
            err
          );
        }
      }
    );

    source.addEventListener(
      "messages-read",
      () => {
        load();
      }
    );

    source.addEventListener(
      "conversation-revoked",
      (event) => {
        try {
          const result = JSON.parse(event.data);

          if (
            id(activeRef.current?._id) ===
            id(result.userId)
          ) {
            closeChat();

            setError(
              "This conversation is no longer available."
            );
          }

          load();
        } catch (err) {
          console.error(
            "Conversation event error:",
            err
          );
        }
      }
    );

    return () => {
      source.close();
    };
  }, [
    userId,
    load,
    searchPeople,
    closeChat,
  ]);

  // ==========================================
  // CLOSE CHAT IF FRIENDSHIP IS REMOVED
  // ==========================================

  useEffect(() => {
    if (loading || !activeRef.current) return;

    const stillFriends = data.friends.some(
      (friend) =>
        id(friend._id) ===
        id(activeRef.current?._id)
    );

    if (!stillFriends) {
      closeChat();
    }
  }, [data.friends, loading, closeChat]);

    // ==========================================
  // AUTOMATIC CHAT POLLING
  // ==========================================

  useEffect(() => {
    if (!userId || !active?._id || chatLoading) return;

    const friendId = id(active._id);
    const version = chatVersion.current;

    let cancelled = false;
    let polling = false;

    const controller = new AbortController();

    const pollMessages = async () => {
      if (
        cancelled ||
        polling ||
        document.visibilityState !== "visible" ||
        !navigator.onLine
      ) {
        return;
      }

      polling = true;

      try {
        const response = await api.get(
          `/friends/messages/${friendId}`,
          {
            signal: controller.signal,
            timeout: 10000,
          }
        );

        if (
          cancelled ||
          version !== chatVersion.current ||
          id(activeRef.current?._id) !== friendId
        ) {
          return;
        }

        const incoming = Array.isArray(response.data)
          ? response.data
          : [];

        setMessages((old) => {
          const merged = mergeMessages(old, incoming);

          if (
            JSON.stringify(old) === JSON.stringify(merged)
          ) {
            return old;
          }

          return merged;
        });

      } catch (err) {
        if (cancelled || controller.signal.aborted) {
          return;
        }

        if (
          err.response?.status === 403 ||
          err.response?.status === 404
        ) {
          closeChat();

          setError(
            "This conversation is no longer available."
          );

          void load();
          return;
        }

        console.warn(
          "Message polling failed:",
          err.message
        );

      } finally {
        polling = false;
      }
    };

    void pollMessages();

    const interval = setInterval(
      pollMessages,
      3000
    );

    window.addEventListener("focus", pollMessages);
    window.addEventListener("online", pollMessages);

    document.addEventListener(
      "visibilitychange",
      pollMessages
    );

    return () => {
      cancelled = true;

      controller.abort();

      clearInterval(interval);

      window.removeEventListener(
        "focus",
        pollMessages
      );

      window.removeEventListener(
        "online",
        pollMessages
      );

      document.removeEventListener(
        "visibilitychange",
        pollMessages
      );
    };
  }, [userId, active?._id, chatLoading, closeChat, load]);
  // ==========================================
  // SCROLL TO LATEST MESSAGE
  // ==========================================

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [messages]);

  // ==========================================
  // MANUAL REFRESH
  // ==========================================

  const refresh = async () => {
    if (refreshing) return;

    setRefreshing(true);
    setError("");

    try {
      await load();

      if (queryRef.current.trim()) {
        await searchPeople(queryRef.current);
      }
    } finally {
      setRefreshing(false);
    }
  };

  // ==========================================
  // COMMON FRIEND ACTION HANDLER
  // ==========================================

  const action = async (run, message = "") => {
    if (busyRef.current) return;

    busyRef.current = true;

    setBusy(true);
    setError("");
    setSuccess("");

    try {
      await run();

      if (message) {
        setSuccess(message);
      }

      await load();

      if (queryRef.current.trim()) {
        await searchPeople(queryRef.current);
      }
    } catch (err) {
      setError(
        errorMessage(
          err,
          "Something went wrong. Please try again."
        )
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // ==========================================
  // CHOOSE USERNAME
  // ==========================================

  const chooseUsername = async (event) => {
    event.preventDefault();

    const value = username.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,24}$/.test(value)) {
      setError(
        "Use 3–24 lowercase letters, numbers, or underscores."
      );
      return;
    }

    await action(async () => {
      const response = await api.put(
        "/friends/username",
        {
          username: value,
        }
      );

      updateUser(response.data.user);
    }, "Username saved successfully.");
  };

  // ==========================================
  // SEND FRIEND REQUEST
  // ==========================================

  const sendRequest = (person) => {
    return action(
      () =>
        api.post("/friends/requests", {
          userId: person._id,
        }),
      `Friend request sent to ${person.name}.`
    );
  };

  // ==========================================
  // ACCEPT FRIEND REQUEST
  // ==========================================

  const acceptRequest = (person) => {
    // Prefer requestId returned by the backend.
    // Fall back to the incoming requests list.

    const requestId =
      person.requestId ||
      data.incoming.find(
        (request) =>
          id(request._id) === id(person._id)
      )?.requestId;

    if (!requestId) {
      setError(
        "Friend request not found. Refresh and try again."
      );

      refresh();
      return;
    }

    return action(
      () =>
        api.post(
          `/friends/requests/${requestId}/accept`
        ),
      `You and ${person.name} are now friends!`
    );
  };

  // ==========================================
  // DECLINE FRIEND REQUEST
  // ==========================================

  const declineRequest = (person) => {
    return action(
      () =>
        api.delete(
          `/friends/requests/${person.requestId}`
        ),
      "Friend request declined."
    );
  };

  // ==========================================
  // CANCEL FRIEND REQUEST
  // ==========================================

  const cancelRequest = (person) => {
    return action(
      () =>
        api.delete(
          `/friends/requests/${person.requestId}/cancel`
        ),
      "Friend request cancelled."
    );
  };

  // ==========================================
  // REMOVE FRIEND
  // ==========================================

  const removeFriend = (friend) => {
    const confirmed = window.confirm(
      `Remove ${friend.name} from your friends?`
    );

    if (!confirmed) return;

    return action(async () => {
      await api.delete(
        `/friends/friends/${friend.requestId}`
      );

      if (
        id(activeRef.current?._id) ===
        id(friend._id)
      ) {
        closeChat();
      }
    }, "Friend removed.");
  };

  // ==========================================
  // OPEN CHAT
  // ==========================================

  const openChat = async (friend) => {
    const version = ++chatVersion.current;

    setError("");
    setChatLoading(true);

    activeRef.current = friend;

    setActive(friend);
    setMessages([]);
    setDraft("");

    try {
      const response = await api.get(
        `/friends/messages/${friend._id}`
      );

      if (version !== chatVersion.current) return;

      setMessages((old) =>
        mergeMessages(
          old,
          Array.isArray(response.data)
            ? response.data
            : []
        )
      );

      await load();
    } catch (err) {
      if (version === chatVersion.current) {
        closeChat();

        setError(
          errorMessage(
            err,
            "Conversation unavailable."
          )
        );
      }
    } finally {
      if (version === chatVersion.current) {
        setChatLoading(false);
      }
    }
  };

  // ==========================================
  // SEND MESSAGE
  // ==========================================

  const send = async (event) => {
    event.preventDefault();

    const body = draft.trim();
    const friend = activeRef.current;

    if (
      !body ||
      !friend ||
      sendingRef.current
    ) {
      return;
    }

    if (body.length > 2000) {
      setError(
        "Messages cannot exceed 2,000 characters."
      );
      return;
    }

    sendingRef.current = true;

    setSending(true);
    setError("");

    try {
      const response = await api.post(
        `/friends/messages/${friend._id}`,
        { body }
      );

      if (
        id(activeRef.current?._id) ===
        id(friend._id)
      ) {
        setMessages((old) =>
          mergeMessages(old, [response.data])
        );

        setDraft((current) =>
          current.trim() === body ? "" : current
        );
      }
    } catch (err) {
      setError(
        errorMessage(
          err,
          "Message could not be sent."
        )
      );
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  // ==========================================
  // SUCCESS MESSAGE TIMEOUT
  // ==========================================

  useEffect(() => {
    if (!success) return;

    const timeout = setTimeout(() => {
      setSuccess("");
    }, 4000);

    return () => clearTimeout(timeout);
  }, [success]);

  // ==========================================
  // CHALLENGE NOTIFICATION NAVIGATION
  // ==========================================

  useEffect(() => {
    if (hash !== "#social-challenges" || loading || !user?.username) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      document.getElementById("social-challenges")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [hash, loading, user?.username]);

  // ==========================================
  // AUTHENTICATION LOADING
  // ==========================================

  if (!user) {
    return (
      <div className="card p-8 flex justify-center">
        <Loader2 className="animate-spin text-brand-500" />
      </div>
    );
  }

  // ==========================================
  // USERNAME SETUP
  // ==========================================

  if (!user.username) {
    return (
      <div className="max-w-lg mx-auto card p-6 md:p-8 animate-fade-in">
        <Users className="text-brand-600 mb-4" />

        <h1 className="text-2xl font-semibold">
          Choose your username
        </h1>

        <p className="text-sm text-muted mt-2">
          Friends find you by this name.
          Your email stays private.
        </p>

        <form
          onSubmit={chooseUsername}
          className="mt-5 space-y-3"
        >
          <input
            className="input min-w-0"
            value={username}
            maxLength={24}
            onChange={(event) =>
              setUsername(
                event.target.value.toLowerCase()
              )
            }
            placeholder="e.g. habit_hero"
            autoFocus
          />

          <p className="text-xs text-muted">
            3–24 lowercase letters, numbers,
            or underscores.
          </p>

          {error && (
            <p className="text-sm text-rose-500">
              {error}
            </p>
          )}

          <button
            className="btn-primary"
            disabled={busy}
          >
            {busy ? (
              <>
                <Loader2
                  size={16}
                  className="animate-spin"
                />
                Saving...
              </>
            ) : (
              "Continue to Friends"
            )}
          </button>
        </form>
      </div>
    );
  }

  // ==========================================
  // MAIN FRIENDS PAGE
  // ==========================================

  return (
    <div className="w-full min-w-0 space-y-4 md:space-y-6 animate-fade-in">

      {/* PAGE HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            Friends
          </h1>

          <p className="text-sm text-muted mt-1">
            Cheer each other on without sharing
            your habit details.
          </p>

          <div className="flex items-center gap-2 mt-2">
            <span
              className={`w-2 h-2 rounded-full ${
                connected
                  ? "bg-green-500"
                  : "bg-amber-500"
              }`}
            />

            <span className="text-xs text-muted">
              {connected
                ? "Live updates connected"
                : "Automatic refresh enabled"}
            </span>
          </div>
        </div>

        <button
          className="btn-secondary"
          onClick={refresh}
          disabled={refreshing || busy}
        >
          <RefreshCw
            size={16}
            className={
              refreshing ? "animate-spin" : ""
            }
          />

          Refresh
        </button>
      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="flex items-center justify-between gap-3 text-sm text-rose-500 bg-rose-500/10 rounded-xl px-4 py-3">
          <span>{error}</span>

          <button
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* SUCCESS MESSAGE */}

      {success && (
        <div className="flex items-center gap-2 text-sm text-green-500 bg-green-500/10 rounded-xl px-4 py-3">
          <Check size={17} />
          {success}
        </div>
      )}

      {/* FRIEND SUMMARY */}

      <div className="grid grid-cols-3 gap-2 md:gap-3 min-w-0">
        <div className="card min-w-0 p-3 md:p-4 text-center">
          <div className="text-2xl font-semibold">
            {data.friends.length}
          </div>

          <div className="text-xs text-muted mt-1">
            Friends
          </div>
        </div>

        <div className="card min-w-0 p-3 md:p-4 text-center">
          <div className="text-2xl font-semibold text-brand-500">
            {data.incoming.length}
          </div>

          <div className="text-xs text-muted mt-1">
            Incoming
          </div>
        </div>

        <div className="card min-w-0 p-3 md:p-4 text-center">
          <div className="text-2xl font-semibold">
            {data.outgoing.length}
          </div>

          <div className="text-xs text-muted mt-1">
            Sent
          </div>
        </div>
      </div>

      {/* FIND FRIENDS */}

      <section className="card min-w-0 p-3 md:p-5">
        <div className="flex items-center gap-2">
          <Search
            size={18}
            className="text-muted"
          />

          <div>
            <h2 className="font-medium">
              Find friends
            </h2>

            <p className="text-xs text-muted">
              Search by username
            </p>
          </div>
        </div>

        <input
          className="input mt-4"
          value={query}
          maxLength={100}
          onChange={(event) => {
            queryRef.current = event.target.value;
            setQuery(event.target.value);
          }}
          placeholder="Search username..."
        />

        {searching && (
          <div className="flex items-center gap-2 text-sm text-muted mt-4">
            <Loader2
              size={16}
              className="animate-spin"
            />

            Searching...
          </div>
        )}

        {!searching &&
          query.trim() &&
          results.length === 0 && (
            <p className="text-sm text-muted py-5">
              No users found.
            </p>
          )}

        {results.length > 0 && (
          <div className="mt-3 divide-y divider">
            {results.map((person) => (
              <div
                key={person._id}
                className="py-3 flex flex-wrap items-center gap-3"
              >
                <Avatar person={person} />

                <div className="flex-1 min-w-0">
                  <div className="font-medium break-words">
                    {person.name}
                  </div>

                  <div className="text-xs text-muted">
                    @{person.username}
                  </div>
                </div>

                {person.action === "add" && (
                  <button
                    className="btn-secondary"
                    disabled={busy}
                    onClick={() =>
                      sendRequest(person)
                    }
                  >
                    <UserPlus size={15} />
                    Add Friend
                  </button>
                )}

                {person.action === "sent" && (
                  <span className="chip">
                    Request sent
                  </span>
                )}

                {person.action === "accept" && (
                  <button
                    className="btn-primary"
                    disabled={busy}
                    onClick={() =>
                      acceptRequest(person)
                    }
                  >
                    <Check size={15} />
                    Accept Request
                  </button>
                )}

                {person.action === "message" && (
                  <button
                    className="btn-secondary"
                    onClick={() =>
                      openChat(person)
                    }
                  >
                    <MessageCircle size={15} />
                    Message
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* FRIENDS AND REQUESTS */}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-5 min-w-0">

        {/* MY FRIENDS */}

        <section className="card min-w-0 p-3 md:p-5">
          <div className="flex items-center gap-2">
            <Users size={18} />

            <h2 className="font-medium">
              My friends
            </h2>

            <span className="chip">
              {data.friends.length}
            </span>
          </div>

          {loading ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="animate-spin text-brand-500" />
            </div>
          ) : data.friends.length > 0 ? (
            <div className="mt-4 space-y-3">
              {data.friends.map((friend) => (
                <div
                  className="flex items-center gap-3"
                  key={friend._id}
                >
                  <Avatar person={friend} />

                  <div className="flex-1 min-w-0">
                    <div className="font-medium break-words">
                      {friend.name}
                    </div>

                    <div className="text-xs text-muted">
                      @{friend.username}
                    </div>
                  </div>

                  {friend.unread > 0 && (
                    <span className="min-w-5 h-5 px-1 rounded-full bg-brand-500 text-white text-[11px] flex items-center justify-center">
                      {friend.unread > 99
                        ? "99+"
                        : friend.unread}
                    </span>
                  )}

                  <button
                    className="btn-ghost"
                    title="Message"
                    aria-label={`Message ${friend.name}`}
                    onClick={() =>
                      openChat(friend)
                    }
                  >
                    <MessageCircle size={18} />
                  </button>

                  <button
                    className="btn-ghost text-rose-500"
                    title="Remove friend"
                    aria-label={`Remove ${friend.name}`}
                    disabled={busy}
                    onClick={() =>
                      removeFriend(friend)
                    }
                  >
                    <X size={18} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted py-6">
              Search by username to add your
              first friend.
            </p>
          )}
        </section>

        {/* FRIEND REQUESTS */}

        <section className="card min-w-0 p-3 md:p-5">
          <div className="flex items-center gap-2">
            <UserPlus size={18} />

            <h2 className="font-medium">
              Friend Requests
            </h2>

            {data.incoming.length > 0 && (
              <span className="chip">
                {data.incoming.length} new
              </span>
            )}
          </div>

          {loading ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="animate-spin text-brand-500" />
            </div>
          ) : (
            <div className="mt-4 space-y-5">

              {/* INCOMING REQUESTS */}

              <div>
                <h3 className="text-sm font-medium text-muted mb-3">
                  Incoming requests
                  ({data.incoming.length})
                </h3>

                {data.incoming.length === 0 ? (
                  <p className="text-xs text-muted">
                    No incoming friend requests.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.incoming.map((person) => (
                      <div
                        className="flex flex-wrap items-center gap-3"
                        key={person.requestId}
                      >
                        <Avatar person={person} />

                        <div className="flex-1 min-w-0">
                          <div className="font-medium break-words">
                            {person.name}
                          </div>

                          <div className="text-xs text-muted">
                            @{person.username}
                          </div>
                        </div>

                        <button
                          className="btn-primary px-3"
                          disabled={busy}
                          onClick={() =>
                            acceptRequest(person)
                          }
                        >
                          <Check size={16} />
                          Accept
                        </button>

                        <button
                          className="btn-secondary px-3"
                          disabled={busy}
                          title="Decline request"
                          aria-label="Decline request"
                          onClick={() =>
                            declineRequest(person)
                          }
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* OUTGOING REQUESTS */}

              <div className="border-t divider pt-4">
                <h3 className="text-sm font-medium text-muted mb-3">
                  Sent requests
                  ({data.outgoing.length})
                </h3>

                {data.outgoing.length === 0 ? (
                  <p className="text-xs text-muted">
                    No sent friend requests.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.outgoing.map((person) => (
                      <div
                        className="flex items-center gap-3"
                        key={person.requestId}
                      >
                        <Avatar person={person} />

                        <div className="flex-1 min-w-0">
                          <div className="font-medium break-words">
                            {person.name}
                          </div>

                          <div className="text-xs text-muted">
                            @{person.username}
                          </div>

                          <div className="text-xs text-amber-500 mt-1">
                            Awaiting acceptance
                          </div>
                        </div>

                        <button
                          className="btn-ghost"
                          disabled={busy}
                          onClick={() =>
                            cancelRequest(person)
                          }
                        >
                          Cancel
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* SOCIAL CHALLENGES */}

      <Challenges friends={data.friends} />

      {/* WEEKLY LEADERBOARD */}

      <section className="card min-w-0 p-3 md:p-5">
        <div className="flex flex-wrap justify-between gap-3">
          <div>
            <h2 className="font-medium">
              This week's leaderboard
            </h2>

            <p className="text-xs text-muted mt-1">
              1 point per day with at least one
              completed habit · Monday–Sunday ·{" "}
              {leaderboard?.timezone ||
                "Server calendar"}
            </p>
          </div>

          {leaderboard?.start &&
            leaderboard?.end && (
              <span className="chip whitespace-nowrap">
                {format(
                  new Date(
                    `${leaderboard.start}T12:00:00`
                  ),
                  "MMM d"
                )}
                –
                {format(
                  new Date(
                    `${leaderboard.end}T12:00:00`
                  ),
                  "MMM d"
                )}
              </span>
            )}
        </div>

        {!leaderboard && !loading && (
          <p className="text-sm text-muted py-5">
            Leaderboard unavailable.
            Use Refresh to try again.
          </p>
        )}

        <div className="mt-4 divide-y divider">
          {leaderboard?.entries?.map((entry) => (
            <div
              className={`py-3 flex items-center gap-3 ${
                entry.isYou
                  ? "text-brand-700 dark:text-brand-300"
                  : ""
              }`}
              key={entry._id}
            >
              <span className="w-7 font-semibold">
                #{entry.rank}
              </span>

              <Avatar person={entry} />

              <div className="flex-1 min-w-0 break-words font-medium">
                {entry.username
                  ? `@${entry.username}`
                  : entry.name}

                {entry.isYou && (
                  <span className="text-xs ml-1">
                    (you)
                  </span>
                )}
              </div>

              <div className="font-semibold">
                {entry.points}

                <span className="text-xs text-muted ml-1">
                  pts
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CHAT SECTION */}

      {active && (
        <section className="card min-w-0 p-3 md:p-5">
          <div className="flex items-center gap-3 border-b divider pb-3">
            <Avatar person={active} />

            <div className="flex-1">
              <div className="font-medium">
                {active.name}
              </div>

              <div className="text-xs text-muted">
                @{active.username}
              </div>
            </div>

            <button
              className="btn-ghost"
              onClick={closeChat}
              aria-label="Close conversation"
            >
              <X size={18} />
            </button>
          </div>

          <div className="h-[min(45dvh,288px)] overflow-y-auto overscroll-contain py-4 space-y-3">
            {chatLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="animate-spin text-brand-500" />
              </div>
            ) : messages.length > 0 ? (
              messages.map((message) => {
                const isMine =
                  id(message.sender) === id(userId);

                return (
                  <div
                    key={message._id}
                    className={`flex ${
                      isMine
                        ? "justify-end"
                        : "justify-start"
                    }`}
                  >
                    <div
                      className={`min-w-0 max-w-[88%] md:max-w-[80%] rounded-2xl px-3 py-2 text-sm ${
                        isMine
                          ? "bg-brand-500 text-white"
                          : "glass"
                      }`}
                    >
                      <div className="break-words whitespace-pre-wrap">
                        {message.body}
                      </div>

                      <div className="text-[10px] opacity-70 mt-1">
                        {format(
                          new Date(message.createdAt),
                          "p"
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-sm text-muted text-center py-12">
                Start the conversation.
              </p>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form
            className="flex gap-2 min-w-0"
            onSubmit={send}
          >
            <input
              className="input min-w-0"
              value={draft}
              maxLength={2000}
              onChange={(event) =>
                setDraft(event.target.value)
              }
              placeholder="Write a message..."
            />

            <button
              className="btn-primary px-3"
              aria-label="Send message"
              disabled={
                sending ||
                chatLoading ||
                !draft.trim()
              }
            >
              {sending ? (
                <Loader2
                  size={17}
                  className="animate-spin"
                />
              ) : (
                <Send size={17} />
              )}
            </button>
          </form>
        </section>
      )}
    </div>
  );
}