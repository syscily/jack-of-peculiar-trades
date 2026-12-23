import { useEffect, useState } from "react";

/** What the browser says about the camera and microphone. "unknown" means it won't say. */
export type DeviceAccess = "granted" | "prompt" | "denied" | "unknown";

/** Both are needed, so one refusal is enough. */
export function combineAccess(states: PermissionState[]): DeviceAccess {
  if (states.includes("denied")) return "denied";
  return states.every((state) => state === "granted") ? "granted" : "prompt";
}

/** Follows the permission without asking for it. Null until the browser has answered. */
export function useDeviceAccess(): DeviceAccess | null {
  const [access, setAccess] = useState<DeviceAccess | null>(null);

  useEffect(() => {
    let stopped = false;
    let permissions: PermissionStatus[] = [];
    const read = () => setAccess(combineAccess(permissions.map(({ state }) => state)));

    const ask = async () => {
      const names = ["camera", "microphone"] as PermissionName[];
      const answers = await Promise.all(names.map((name) => navigator.permissions.query({ name })));
      if (stopped) return;
      permissions = answers;
      for (const permission of permissions) permission.addEventListener("change", read);
      read();
    };
    ask().catch(() => {
      if (!stopped) setAccess("unknown"); // some browsers don't know these names
    });

    return () => {
      stopped = true;
      for (const permission of permissions) permission.removeEventListener("change", read);
    };
  }, []);

  return access;
}
