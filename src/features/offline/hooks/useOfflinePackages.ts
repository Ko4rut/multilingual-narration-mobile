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
      setStorageError("Không đọc được dữ liệu đã lưu trên thiết bị.");
    }
    try {
      setCatalog(await getPublishedPackages());
    } catch (cause) {
      console.warn("Offline catalog:", cause);
      setCatalogError("Không tải được danh sách gói. Kiểm tra mạng hoặc địa chỉ API trong Cài đặt.");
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
      setStorageError("Không đọc được dữ liệu đã lưu trên thiết bị.");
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
      setMessage("Đã tải " + record.package_name + ".");
    } catch (cause) {
      console.warn("Offline download:", cause);
      if (cause instanceof Error) {
        setMessage(cause.message);
      } else {
        setMessage("Không tải được gói. Vui lòng thử lại.");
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
      setMessage("Đã xóa " + pkg.record.package_name + ".");
    } catch (cause) {
      console.warn("Offline delete:", cause);
      setMessage("Không xóa được gói. Vui lòng thử lại.");
    } finally {
      await reloadInstalled();
      busyRef.current = false;
      setBusy(false);
    }
  }

  return { installed, catalog, busy, loading, localReady, catalogError, storageError, message, operation, refresh, download, remove };
}
