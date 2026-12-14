import { useIsPhone } from "@/shared/components/phone";

import { PatientAssistantPhone } from "./phone/PatientAssistantPhone";
import { PatientAssistantScreen } from "./PatientAssistantScreen";

/** Plan 69 seam (native): phones get the phone layout; native tablets keep the website's. */
export function PatientAssistant({ prompt }: { prompt: string }) {
  return useIsPhone() ? <PatientAssistantPhone prompt={prompt} /> : <PatientAssistantScreen prompt={prompt} />;
}
