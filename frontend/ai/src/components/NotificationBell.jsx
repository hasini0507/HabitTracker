
import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useId,
} from "react";

import { useLocation } from "react-router-dom";
import { Bell, BellRing } from "lucide-react";

import { useNotifications } from "../context/NotificationContext";

import NotificationBadge from "./NotificationBadge.jsx";
import NotificationDropdown from "./NotificationDropdown";

export default function NotificationBell({
  className = "",
  showLabel = false,
  size = 22,
  placement = "bottom-right",
}) {
  const location = useLocation();

  const {
    unreadCount,
    refreshUnreadCount,
  } = useNotifications();

  const [isOpen, setIsOpen] = useState(false);
  const [animate, setAnimate] = useState(false);

  const containerRef = useRef(null);
  const buttonRef = useRef(null);
  const previousCountRef = useRef(unreadCount);
  const animationTimerRef = useRef(null);

  const dropdownId = useId();
  const hasUnread = unreadCount > 0;

  // Close notification dropdown
  const closeDropdown = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Close dropdown and restore keyboard focus
  const closeAndFocus = useCallback(() => {
    setIsOpen(false);
    buttonRef.current?.focus();
  }, []);

  // Open or close notification dropdown
  function toggleDropdown() {
    if (isOpen) {
      closeDropdown();
      return;
    }

    setIsOpen(true);
    void refreshUnreadCount();
  }

  // Close dropdown when navigating
  useEffect(() => {
    closeDropdown();
  }, [
    location.pathname,
    location.search,
    location.hash,
    closeDropdown,
  ]);

  // Handle outside clicks and Escape key
  useEffect(() => {
    if (!isOpen) return;

    function handleOutsideClick(event) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        closeDropdown();
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        closeAndFocus();
      }
    }

    document.addEventListener(
      "pointerdown",
      handleOutsideClick
    );

    document.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideClick
      );

      document.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [
    isOpen,
    closeDropdown,
    closeAndFocus,
  ]);

  // Animate when new unread notifications arrive
  useEffect(() => {
    const previousCount = previousCountRef.current;

    previousCountRef.current = unreadCount;

    if (unreadCount > previousCount) {
      setAnimate(true);

      window.clearTimeout(
        animationTimerRef.current
      );

      animationTimerRef.current =
        window.setTimeout(() => {
          setAnimate(false);
        }, 1200);
    }
  }, [unreadCount]);

  // Clean up animation timer
  useEffect(() => {
    return () => {
      window.clearTimeout(
        animationTimerRef.current
      );
    };
  }, []);

  // Desktop dropdown placement
  const placementClasses = {
    "bottom-right":
      "sm:absolute sm:top-full sm:right-0 sm:mt-3",

    "bottom-left":
      "sm:absolute sm:top-full sm:left-0 sm:mt-3",

    "top-right":
      "sm:absolute sm:bottom-full sm:right-0 sm:mb-3",

    "top-left":
      "sm:absolute sm:bottom-full sm:left-0 sm:mb-3",

    right:
      "sm:absolute sm:left-full sm:top-0 sm:ml-3",
  };

  const desktopPlacement =
    placementClasses[placement] ||
    placementClasses["bottom-right"];

  return (
    <div
      ref={containerRef}
      className={`
        relative
        ${showLabel ? "w-full" : "inline-flex"}
        ${className}
      `}
    >
      {/* Notification bell button */}
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleDropdown}
        aria-label={
          hasUnread
            ? `Notifications, ${unreadCount} unread`
            : "Notifications"
        }
        aria-expanded={isOpen}
        aria-controls={
          isOpen ? dropdownId : undefined
        }
        title={
          hasUnread
            ? `${unreadCount} unread notifications`
            : "Notifications"
        }
        className={`
          relative flex items-center
          rounded-xl transition-all
          duration-200
          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-orange-500

          ${
            showLabel
              ? "w-full gap-3 px-3 py-2.5"
              : "justify-center w-11 h-11"
          }

          ${
            isOpen
              ? "bg-orange-500/15 text-orange-500"
              : "text-muted hover:text-orange-500 hover:bg-orange-500/10"
          }
        `}
      >
        {/* Bell icon */}
        <span
          className={`
            relative inline-flex shrink-0
            ${
              animate
                ? "motion-safe:animate-bounce"
                : ""
            }
          `}
        >
          {hasUnread ? (
            <BellRing
              size={size}
              className="text-orange-500"
              aria-hidden="true"
            />
          ) : (
            <Bell
              size={size}
              aria-hidden="true"
            />
          )}

          {/* Mobile unread count badge */}
          {hasUnread && !showLabel && (
            <span
              aria-hidden="true"
              className="absolute -top-2 -right-2"
            >
              <NotificationBadge
                count={unreadCount}
                size="xs"
                animate={false}
              />
            </span>
          )}
        </span>

        {/* Desktop sidebar notification label */}
        {showLabel && (
          <>
            <span className="flex-1 text-left text-sm font-medium">
              Notifications
            </span>

            {/* Desktop unread count badge */}
            {hasUnread && (
              <span aria-hidden="true">
                <NotificationBadge
                  count={unreadCount}
                  size="sm"
                  animate={false}
                />
              </span>
            )}
          </>
        )}
      </button>

      {/* Accessible unread count announcement */}
      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {unreadCount} unread notifications
      </span>

      {/* Notification dropdown */}
      {isOpen && (
        <div
          id={dropdownId}
          className={`
            fixed z-[100]
            top-16 left-3 right-3

            sm:left-auto sm:right-auto
            sm:top-auto sm:w-max

            ${desktopPlacement}
          `}
        >
          <NotificationDropdown
            onClose={closeAndFocus}
          />
        </div>
      )}
    </div>
  );
}
