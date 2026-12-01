/** Điều phối API và thao tác cài/xóa gói. Component chỉ đọc state và render. */
import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { getPublishedPackages, installPackage, listInstalledPackages, removeInstalledPackage } from "../services/offline-packages";
import type { InstalledPackage, PublishedPackage } from "../types/packages";

interface Catalog {
  origin: string;
  packages: PublishedPackage[];
}
export interface DownloadProgress {
  id: string;
  done: number;
  total: number;
}

export function useOfflinePackages(onStorageChanged?: () => void) {
  const [installed, setInstalled] = useState<InstalledPackage[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const refreshingRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [localReady, setLocalReady] = useState(false);
  const [catalogError, setCatalogError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [message, setMessage] = useState("");
  const [operation, setOperation] = useState<DownloadProgress | null>(null);

  const refresh = useCallback(async function refresh(): Promise<void> {
    if (busyRef.current || refreshingRef.current) {
      return;
    }
    refreshingRef.current = true;
    setLoading(true);
    setCatalogError("");
    setStorageError("");
    setCatalog(null);

    // Đọc bộ nhớ độc lập với mạng: mất mạng không làm mất danh sách gói đã tải.
    try {
      setInstalled(await listInstalledPackages());
      setLocalReady(true);
    } catch (cause) {
      console.warn("Offline storage:", cause);
      setLocalReady(false);
      setStorageError("Unable to read data stored on this device.");
    }
    try {
      setCatalog(await getPublishedPackages());
    } catch (cause) {
      console.warn("Offline catalog:", cause);
      setCatalogError("Unable to load packages. Check your network connection or the API address in Settings.");
    } finally {
      refreshingRef.current = false;
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(function onFocus() {
    void refresh();
  }, [refresh]));

  async function reloadInstalled(): Promise<void> {
    try {
      setInstalled(await listInstalledPackages());
      setLocalReady(true);
      setStorageError("");
      onStorageChanged?.();
    } catch (cause) {
      console.warn("Offline storage:", cause);
      setLocalReady(false);
      setStorageError("Unable to read data stored on this device.");
    }
  }

  /** Khóa đồng bộ bằng ref để hai lần nhấn nhanh không chạy hai tác vụ. */
  async function download(record: PublishedPackage): Promise<void> {
    if (busyRef.current || refreshingRef.current || catalog === null) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setMessage("");
    setOperation({ id: record.id, done: 0, total: 0 });
    try {
      await installPackage(catalog.origin, record, function report(done, total) {
        setOperation({ id: record.id, done, total });
      });
      setMessage("Downloaded " + record.package_name + ".");
    } catch (cause) {
      console.warn("Offline download:", cause);
      if (cause instanceof Error) {
        setMessage(cause.message);
      } else {
        setMessage("Unable to download the package. Please try again.");
      }
    } finally {
      await reloadInstalled();
      busyRef.current = false;
      setBusy(false);
      setOperation(null);
    }
  }

  async function remove(pkg: InstalledPackage): Promise<void> {
    if (busyRef.current || refreshingRef.current) {
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setMessage("");
    try {
      await removeInstalledPackage(pkg);
      setMessage("Removed " + pkg.record.package_name + ".");
    } catch (cause) {
      console.warn("Offline delete:", cause);
      setMessage("Unable to remove the package. Please try again.");
    } finally {
      await reloadInstalled();
      busyRef.current = false;
      setBusy(false);
    }
  }

  return { installed, catalog, busy, loading, localReady, catalogError, storageError, message, operation, refresh, download, remove };
}
