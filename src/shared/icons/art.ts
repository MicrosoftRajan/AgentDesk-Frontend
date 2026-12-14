import type { ArtKey, DarkArtKey } from "./art-model";

/* Plan 67: the art files. Rebuild them with `assets/icons/render-icons.sh`. */

export const art: Record<ArtKey, number> = {
  appointment: require("@/assets/icons/appointment.png"),
  "bell-empty": require("@/assets/icons/bell-empty.png"),
  calendar: require("@/assets/icons/calendar.png"),
  cancel: require("@/assets/icons/cancel.png"),
  dashboard: require("@/assets/icons/dashboard.png"),
  doctor: require("@/assets/icons/doctor.png"),
  email: require("@/assets/icons/email.png"),
  envelope: require("@/assets/icons/envelope.png"),
  eye: require("@/assets/icons/eye.png"),
  "eye-off": require("@/assets/icons/eye-off.png"),
  folder: require("@/assets/icons/folder.png"),
  home: require("@/assets/icons/home.png"),
  monitor: require("@/assets/icons/monitor.png"),
  moon: require("@/assets/icons/moon.png"),
  password: require("@/assets/icons/password.png"),
  prescription: require("@/assets/icons/prescription.png"),
  profile: require("@/assets/icons/profile.png"),
  reschedule: require("@/assets/icons/reschedule.png"),
  settings: require("@/assets/icons/settings.png"),
  sun: require("@/assets/icons/sun.png"),
};

export const darkArt: Record<DarkArtKey, number> = {
  cancel: require("@/assets/icons/cancel-dark.png"),
  dashboard: require("@/assets/icons/dashboard-dark.png"),
  envelope: require("@/assets/icons/envelope-dark.png"),
  eye: require("@/assets/icons/eye-dark.png"),
  "eye-off": require("@/assets/icons/eye-off-dark.png"),
  home: require("@/assets/icons/home-dark.png"),
  password: require("@/assets/icons/password-dark.png"),
  prescription: require("@/assets/icons/prescription-dark.png"),
  profile: require("@/assets/icons/profile-dark.png"),
};
