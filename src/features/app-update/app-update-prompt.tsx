import { useIsFocused } from 'expo-router';
import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Sheet } from '@/src/components/ui/sheet';
import { Text } from '@/src/components/ui/text';

/** Returning to the app more often than this does not ask the update server again. */
const RECHECK_AFTER_MS = 10 * 60_000;

/**
 * Offers to restart into a JS update once it has been downloaded. The app checks on launch by itself; this also checks
 * when the learner comes back to the app. It lives in the tab layout and only shows while a tab is in front, so a
 * restart never cuts off a test or a recording in progress. "Để sau" leaves the update to the next launch.
 */
export function AppUpdatePrompt() {
  const { isUpdatePending } = Updates.useUpdates();
  const focused = useIsFocused();
  const [dismissed, setDismissed] = useState(false);
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    if (!Updates.isEnabled) return;
    let lastCheck = Date.now();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || Date.now() - lastCheck < RECHECK_AFTER_MS) return;
      lastCheck = Date.now();
      void Updates.checkForUpdateAsync()
        .then((result) => (result.isAvailable ? Updates.fetchUpdateAsync() : undefined))
        .catch(() => undefined);
    });
    return () => subscription.remove();
  }, []);

  const reload = () => {
    setReloading(true);
    Updates.reloadAsync().catch(() => setReloading(false));
  };

  return (
    <Sheet
      visible={Updates.isEnabled && isUpdatePending && focused && !dismissed}
      title="Đã có bản mới"
      onClose={() => setDismissed(true)}
      scroll={false}
      footer={
        <>
          <Button label="Tải lại ngay" loading={reloading} loadingLabel="Đang tải lại…" onPress={reload} />
          <Button label="Để sau" variant="ghost" disabled={reloading} onPress={() => setDismissed(true)} />
        </>
      }>
      <Text className="text-sm text-muted">
        Tải lại để dùng ngay, hoặc để lần mở app sau.
      </Text>
    </Sheet>
  );
}
