import { useState, useEffect, useRef, useCallback, useId } from "react";
import { useLocation } from "react-router-dom";
import { Bell, BellRing } from "lucide-react";
import { useNotifications } from "../context/NotificationContext";
import NotificationBadge from "./NotificationBadge.jsx";
import NotificationDropdown from "./NotificationDropdown";

export default function NotificationBell({ className = "", showLabel = false, size = 22, placement = "bottom-right" }) {
  const location = useLocation();
  const { unreadCount, refreshUnreadCount } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const [animate, setAnimate] = useState(false);
  const containerRef = useRef(null), buttonRef = useRef(null);
  const previousCountRef = useRef(unreadCount), animationTimerRef = useRef(null);
  const dropdownId = useId();
  const hasUnread = unreadCount > 0;
  const closeDropdown = useCallback(() => setIsOpen(false), []);
  const closeAndFocus = useCallback(() => { setIsOpen(false); buttonRef.current?.focus(); }, []);
  function toggleDropdown() {
    if (isOpen) return closeDropdown();
    setIsOpen(true);
    void refreshUnreadCount();
  }
  useEffect(() => { closeDropdown(); }, [location.pathname, location.search, location.hash, closeDropdown]);
  useEffect(() => {
    if (!isOpen) return;
    const outside = e => { if (containerRef.current && !containerRef.current.contains(e.target)) closeDropdown(); };
    const key = e => { if (e.key === "Escape") closeAndFocus(); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); };
  }, [isOpen, closeDropdown, closeAndFocus]);
  useEffect(() => {
    const previous = previousCountRef.current;
    previousCountRef.current = unreadCount;
    if (unreadCount > previous) {
      setAnimate(true);
      window.clearTimeout(animationTimerRef.current);
      animationTimerRef.current = window.setTimeout(() => setAnimate(false), 1200);
    }
  }, [unreadCount]);
  useEffect(() => () => window.clearTimeout(animationTimerRef.current), []);
  const placements = {
    "bottom-right": "lg:top-full lg:right-0 lg:mt-3",
    "bottom-left": "lg:top-full lg:left-0 lg:mt-3",
    "top-right": "lg:top-auto lg:bottom-full lg:right-0 lg:mb-3",
    "top-left": "lg:top-auto lg:bottom-full lg:left-0 lg:mb-3",
    right: "lg:left-full lg:top-0 lg:ml-3",
  };
  return <div ref={containerRef} className={`relative ${showLabel ? "w-full" : "inline-flex shrink-0"} ${className}`}>
    <button ref={buttonRef} type="button" onClick={toggleDropdown} aria-label={hasUnread ? `Notifications, ${unreadCount} unread` : "Notifications"} aria-expanded={isOpen} aria-controls={isOpen ? dropdownId : undefined} title="Notifications" className={`relative flex items-center rounded-xl transition-all focus-visible:ring-2 focus-visible:ring-orange-500 ${showLabel ? "w-full gap-3 px-3 py-2.5" : "justify-center w-[44px] h-[44px] shrink-0"} ${isOpen ? "bg-orange-500/15 text-orange-500" : "text-muted hover:text-orange-500 hover:bg-orange-500/10"}`}>
      <span className={`relative inline-flex shrink-0 ${animate ? "motion-safe:animate-bounce" : ""}`}>
        {hasUnread ? <BellRing size={size} className="text-orange-500" aria-hidden="true" /> : <Bell size={size} aria-hidden="true" />}
        {hasUnread && !showLabel && <span aria-hidden="true" className="absolute -top-2 -right-2"><NotificationBadge count={unreadCount} size="xs" animate={false} /></span>}
      </span>
      {showLabel && <><span className="flex-1 text-left text-sm font-medium">Notifications</span>{hasUnread && <span aria-hidden="true"><NotificationBadge count={unreadCount} size="sm" animate={false} /></span>}</>}
    </button>
    <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">{unreadCount} unread notifications</span>
    {isOpen && <div id={dropdownId} className={`fixed z-[100] top-[64px] left-3 right-3 max-h-[calc(100dvh-140px)] overflow-y-auto rounded-2xl lg:absolute lg:left-auto lg:right-auto lg:w-max lg:max-h-[80dvh] ${placements[placement] || placements["bottom-right"]}`}><NotificationDropdown onClose={closeAndFocus} /></div>}
  </div>;
}
