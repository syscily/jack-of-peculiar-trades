const KEY = "jack.instrumentLog";

/** Whether the Instrument log was left on, in this browser. It's on unless someone switched it off. */
export function readLogSwitch(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function rememberLogSwitch(isOn: boolean): void {
  try {
    localStorage.setItem(KEY, isOn ? "on" : "off");
  } catch {
    // Storage is full or blocked. The log will be on next time, which is fine.
  }
}
