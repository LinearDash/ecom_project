"use client";
import { useEffect, useRef } from "react";
export default function EsewaRedirect({ action, fields }) {
  const form = useRef(null);
  useEffect(() => form.current.submit(), []);
  return (
    <form ref={form} action={action} method="POST" className="form-stack">
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <p role="status">Taking you to eSewa…</p>
      <button className="button">Continue to eSewa</button>
    </form>
  );
}
