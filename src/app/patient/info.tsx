import { useLocalSearchParams } from "expo-router";

import { PendingScreen } from "@/features/patients/components/PendingScreen";

const topics = {
  help: { title: "Help and Support", description: "Help articles and a way to contact the clinic from the app are coming soon." },
  privacy: { title: "Privacy", description: "The clinic's privacy policy will be published here." },
  terms: { title: "Terms", description: "The terms of use will be published here." },
  about: {
    title: "About AgentDesk",
    description: "AgentDesk lets you book, move, and cancel your clinic visits, and helps the clinic team manage the day. More about AgentDesk is coming soon.",
  },
} as const;

export default function InfoRoute() {
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  const key = topic && topic in topics ? (topic as keyof typeof topics) : "about";
  const t = topics[key];
  return <PendingScreen stage="soon" icon={topic === "help" ? "help" : "info"} title={t.title} description={t.description} />;
}
