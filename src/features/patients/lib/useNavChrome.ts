import * as Device from "expo-device";
import { Platform, useWindowDimensions } from "react-native";

import { navChromeFor, type NavChrome } from "./layout";

/* Read once: a device does not change type while the app runs. */
const NATIVE_TABLET = Platform.OS !== "web" && Device.deviceType === Device.DeviceType.TABLET;

/** Plan 52: the navigation chrome for this device and window (bottom tabs, floating bar, or pill navbar). */
export function useNavChrome(): NavChrome {
  const { width } = useWindowDimensions();
  return navChromeFor({ width, platform: Platform.OS === "web" ? "web" : "native", tablet: NATIVE_TABLET });
}
