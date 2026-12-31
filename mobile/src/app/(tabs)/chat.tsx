// The Chat tab: opens Chat as a full page (app/conversation.tsx). Back from that page,
// it goes on to the Inbox (lib/chat-nav.ts). Buttons elsewhere ("Answer in Chat", a
// report's action, "Import a list") open the page directly with what they carry.
import { router, useFocusEffect, useRootNavigationState } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { usePalette } from '@/components/ui';
import { leftChat } from '@/lib/chat-nav';

export default function ChatTab() {
  const c = usePalette();
  // Navigation must be ready first: when Android rebuilds the screen (the phone's text
  // size changed with the app open), this tab can be focused before the router is, and
  // navigating then crashed the app (found on the emulator, 31 Dec 2026).
  const ready = Boolean(useRootNavigationState()?.key);
  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      const timer = setTimeout(() => {
        if (leftChat.take()) {
          router.navigate('/inbox');
          return;
        }
        router.push('/conversation');
      }, 0);
      return () => clearTimeout(timer);
    }, [ready]),
  );
  return <View style={{ flex: 1, backgroundColor: c.background }} />;
}
