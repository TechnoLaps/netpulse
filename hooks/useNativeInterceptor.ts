/**
 * useNativeInterceptor
 *
 * Connects the native VpnService bridge to the Zustand store. On a development
 * build (expo run:android) it subscribes to `onTransaction` events and pushes
 * each captured TrafficEntry into the store. In Expo Go the module is a no-op
 * shim (isAvailable === false), so this hook does nothing and the app stays in
 * Simulation Mode.
 */

import { useEffect } from 'react';
import VpnInterceptor, {
  type NativeTransactionEvent,
  type VpnStatusEvent,
} from '../modules/vpn-interceptor';
import { useTrafficStore } from '../store/useTrafficStore';

export const useNativeInterceptor = (): { nativeAvailable: boolean } => {
  const ingest = useTrafficStore((s) => s.ingest);
  const setApps = useTrafficStore((s) => s.setApps);
  const setMock = (mock: boolean) => useTrafficStore.setState({ mockMode: mock });

  useEffect(() => {
    if (!VpnInterceptor.isAvailable) {
      setMock(true);
      return;
    }
    setMock(false);

    // Replace the mock app list with the device's real installed apps so the
    // Targets tab lets the user pick actual packages. Preselect nothing until
    // the list loads (mock packages would otherwise be targeted).
    useTrafficStore.setState({ apps: [], selectedPackages: [] });
    VpnInterceptor.listInstalledApps(false)
      .then((installed) => {
        if (installed.length) {
          setApps(
            installed.map((a) => ({
              packageName: a.packageName,
              label: a.label,
              icon: a.iconBase64 ? `data:image/png;base64,${a.iconBase64}` : undefined,
              system: a.system,
            }))
          );
        }
      })
      .catch(() => {
        /* keep the empty list; user can still not select anything */
      });

    const txSub = VpnInterceptor.addListener(
      'onTransaction',
      (event: NativeTransactionEvent) => {
        if (event?.payload) ingest(event.payload);
      }
    );
    const statusSub = VpnInterceptor.addListener(
      'onStatus',
      (event: VpnStatusEvent) => {
        if (event.state === 'running') {
          useTrafficStore.setState({ captureMode: event.mode ?? 'proxy' });
        }
        if (event.state === 'stopped' || event.state === 'error') {
          useTrafficStore.setState({ capturing: false, captureMode: null });
        }
      }
    );

    return () => {
      txSub.remove();
      statusSub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { nativeAvailable: VpnInterceptor.isAvailable };
};
