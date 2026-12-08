import { router } from "expo-router";
import { View } from "react-native";

import { Button, Text } from "@/shared/components/ui";

const links = [
  { topic: "help", label: "Help and Support" },
  { topic: "privacy", label: "Privacy" },
  { topic: "terms", label: "Terms" },
  { topic: "about", label: "About AgentDesk" },
] as const;

export type InfoTopic = (typeof links)[number]["topic"];

export function DashboardFooter() {
  return (
    <View className="gap-2 border-t border-border pt-5">
      <View className="-ml-3 flex-row flex-wrap">
        {links.map((link) => (
          <Button
            key={link.topic}
            title={link.label}
            variant="text"
            size="sm"
            onPress={() => router.push({ pathname: "/patient/info", params: { topic: link.topic } })}
          />
        ))}
      </View>
      <Text variant="caption">
        AgentDesk
      </Text>
    </View>
  );
}
