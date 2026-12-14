import React from "react";

// Kaydedilen rotalar ve favoriler için ortak "isim + sil butonu" listesi.
export default function NamedList({ title, items, getKey, getLabel, actionLabel, actionClassName, onAction }) {
  return (
    <>
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="grid gap-2 mb-4">
        {items.map((item) => (
          <div key={getKey(item)} className="p-2 border rounded flex justify-between items-center">
            <span>{getLabel(item)}</span>
            <button onClick={() => onAction(item)} className={`px-2 py-1 text-white rounded text-xs ${actionClassName}`}>
              {actionLabel}
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
