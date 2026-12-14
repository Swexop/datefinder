import React from "react";

export default function Badge({ children, className = "" }) {
  return (
    <span className={`px-2 py-1 text-sm rounded bg-gray-200 text-gray-800 ${className}`}>
      {children}
    </span>
  );
}
