import { useEffect, useState } from "react";
import { api } from "../api/client";
import { texts } from "../texts/de";

type Status = "checking" | "ok" | "error";

/** Zeigt an, ob das Backend erreichbar ist. */
export function ServerStatus() {
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    let active = true;
    api
      .health()
      .then(() => active && setStatus("ok"))
      .catch(() => active && setStatus("error"));
    return () => {
      active = false;
    };
  }, []);

  return (
    <p role="status" className={`server-status server-status--${status}`}>
      {texts.status[status]}
    </p>
  );
}
