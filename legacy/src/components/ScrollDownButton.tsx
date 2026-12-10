import React from "react";

export default function ScrollDownButton({ targetId = "" }: { targetId?: string }) {
  const handleClick = () => {
    if (targetId) {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
      }
    } else {
      // Scroll to next section by viewport height if no id provided
      window.scrollBy({ top: window.innerHeight, left: 0, behavior: "smooth" });
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="fixed z-50 right-6 bottom-6 bg-red-600 hover:bg-red-700 text-white rounded-full shadow-lg w-14 h-14 flex items-center justify-center transition-colors"
      aria-label="Scroll Down"
    >
      <svg width="32" height="32" fill="none" viewBox="0 0 24 24">
        <path d="M12 5v14m0 0l-7-7m7 7l7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
    </button>
  );
}
