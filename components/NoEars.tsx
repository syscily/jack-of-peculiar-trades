import { BY_LOUDNESS_ALONE, EARS_UNAVAILABLE } from "@/lib/boot";

/** Under the camera while the Lab can't tell a laugh from any other sound. */
export function NoEars() {
  return (
    <p className="no-ears">
      <i className="lamp unavailable" aria-hidden="true" />
      <span>
        <strong>{EARS_UNAVAILABLE}</strong> {BY_LOUDNESS_ALONE}
      </span>
    </p>
  );
}
