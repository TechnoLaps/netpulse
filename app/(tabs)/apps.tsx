import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Package, RefreshCw, Search } from 'lucide-react-native';
import { colors, radius, spacing } from '../../theme/colors';
import { useTrafficStore } from '../../store/useTrafficStore';
import VpnInterceptor from '../../modules/vpn-interceptor';
import type { InstalledApp } from '../../utils/types';

export default function AppSelectorScreen() {
  const insets = useSafeAreaInsets();
  const apps = useTrafficStore((s) => s.apps);
  const selected = useTrafficStore((s) => s.selectedPackages);
  const setApps = useTrafficStore((s) => s.setApps);
  const toggleApp = useTrafficStore((s) => s.toggleApp);
  const selectAll = useTrafficStore((s) => s.selectAllApps);
  const clearSel = useTrafficStore((s) => s.clearAppSelection);

  const nativeAvailable = VpnInterceptor.isAvailable;
  const [query, setQuery] = useState('');
  const [includeSystem, setIncludeSystem] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(
    async (withSystem: boolean) => {
      if (!nativeAvailable) return; // simulation mode keeps the mock list
      setLoading(true);
      try {
        const installed = await VpnInterceptor.listInstalledApps(withSystem);
        setApps(
          installed.map((a) => ({
            packageName: a.packageName,
            label: a.label,
            icon: a.iconBase64 ? `data:image/png;base64,${a.iconBase64}` : undefined,
            system: a.system,
          }))
        );
      } catch {
        setApps([]);
      } finally {
        setLoading(false);
        setLoaded(true);
      }
    },
    [nativeAvailable, setApps]
  );

  useEffect(() => {
    load(includeSystem);
    // Reload whenever the system-apps toggle changes.
  }, [load, includeSystem]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return apps;
    return apps.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.packageName.toLowerCase().includes(q)
    );
  }, [apps, query]);

  return (
    <View style={styles.container}>
      <Text style={styles.subtitle}>
        Select which apps NetPulse should intercept. Only traffic from checked apps is
        routed through the VPN interceptor.
      </Text>

      <View style={styles.searchWrap}>
        <Search size={16} color={colors.textFaint} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search apps or package name…"
          placeholderTextColor={colors.textFaint}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      {nativeAvailable && (
        <View style={styles.toolRow}>
          <Pressable
            onPress={() => setIncludeSystem((v) => !v)}
            style={styles.toggle}
            hitSlop={8}
          >
            <View style={[styles.toggleBox, includeSystem && styles.toggleBoxOn]}>
              {includeSystem && <Check size={12} color={colors.bg} strokeWidth={3} />}
            </View>
            <Text style={styles.toggleLabel}>Show system apps</Text>
          </Pressable>
          <View style={{ flex: 1 }} />
          <Pressable onPress={() => load(includeSystem)} style={styles.refresh} hitSlop={8}>
            <RefreshCw size={13} color={colors.indigo} />
            <Text style={styles.action}>Refresh</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.actionsRow}>
        <Text style={styles.count}>
          {selected.length} of {apps.length} selected
        </Text>
        <View style={{ flex: 1 }} />
        <Pressable onPress={selectAll} hitSlop={8}>
          <Text style={styles.action}>Select all</Text>
        </Pressable>
        <Text style={styles.sep}>·</Text>
        <Pressable onPress={clearSel} hitSlop={8}>
          <Text style={styles.action}>Clear</Text>
        </Pressable>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(a) => a.packageName}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: insets.bottom + spacing.xl,
          flexGrow: 1,
        }}
        renderItem={({ item }) => (
          <AppRow
            app={item}
            checked={selected.includes(item.packageName)}
            onToggle={() => toggleApp(item.packageName)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            {loading ? (
              <>
                <ActivityIndicator color={colors.emerald} />
                <Text style={styles.emptyText}>Loading installed apps…</Text>
              </>
            ) : (
              <>
                <Package size={30} color={colors.border} />
                <Text style={styles.emptyText}>
                  {!nativeAvailable
                    ? 'Simulation mode — the sample apps appear here on a device build.'
                    : query
                      ? 'No apps match your search.'
                      : loaded && !includeSystem
                        ? 'No third-party apps found. Turn on “Show system apps” to include built-in apps.'
                        : 'No apps found.'}
                </Text>
              </>
            )}
          </View>
        }
      />
    </View>
  );
}

const AppRow: React.FC<{
  app: InstalledApp;
  checked: boolean;
  onToggle: () => void;
}> = ({ app, checked, onToggle }) => (
  <Pressable
    onPress={onToggle}
    style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
  >
    <View style={styles.iconWrap}>
      <Package size={20} color={colors.indigo} />
    </View>
    <View style={styles.rowText}>
      <Text style={styles.appName} numberOfLines={1}>
        {app.label}
        {app.system && <Text style={styles.systemTag}>  system</Text>}
      </Text>
      <Text style={styles.pkg} numberOfLines={1}>
        {app.packageName}
      </Text>
    </View>
    <View style={[styles.checkbox, checked && styles.checkboxOn]}>
      {checked && <Check size={15} color={colors.bg} strokeWidth={3} />}
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  subtitle: {
    color: colors.textMuted,
    fontSize: 12.5,
    lineHeight: 18,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    margin: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, color: colors.text, paddingVertical: 10, fontSize: 14 },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  toggleBox: {
    width: 18,
    height: 18,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBoxOn: { backgroundColor: colors.emerald, borderColor: colors.emerald },
  toggleLabel: { color: colors.textMuted, fontSize: 12.5 },
  refresh: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  count: { color: colors.emerald, fontSize: 12, fontWeight: '700' },
  action: { color: colors.indigo, fontSize: 12, fontWeight: '600' },
  sep: { color: colors.textFaint },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  rowPressed: { backgroundColor: colors.surfaceHover },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1 },
  appName: { color: colors.text, fontSize: 14, fontWeight: '700' },
  systemTag: { color: colors.textFaint, fontSize: 10, fontWeight: '500' },
  pkg: {
    color: colors.textMuted,
    fontSize: 12,
    fontFamily: 'monospace',
    marginTop: 2,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.emerald, borderColor: colors.emerald },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingTop: 60,
  },
  emptyText: {
    color: colors.textFaint,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
