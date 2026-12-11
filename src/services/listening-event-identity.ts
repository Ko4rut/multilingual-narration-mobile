/** Tạo định danh dùng chung cho các listening event trên cùng thiết bị. */
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

const INSTALLATION_STORAGE_KEY = "mnr.listening.installationId";
const INSTALLATION_STORAGE_FILE = "mnr-listening-installation-id.txt";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type ListeningEventIdentity = {
  id: string;
  installationId: string;
};

function randomHex8(): string {
  // Đây là ID chống trùng, không phải token bảo mật.
  return Math.floor(Math.random() * 0x100000000)
    .toString(16)
    .padStart(8, "0");
}

function makeInstallationId(): string {
  const a = randomHex8();
  const b = randomHex8();
  const c = randomHex8();
  const d = randomHex8();

  return (
    a +
    "-" +
    b.slice(0, 4) +
    "-4" +
    b.slice(5) +
    "-8" +
    c.slice(1, 4) +
    "-" +
    c.slice(4) +
    d
  );
}

function makeEventId(now: Date): string {
  const day = String(now.getUTCDate()).padStart(2, "0");
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const year = String(now.getUTCFullYear() % 100).padStart(2, "0");
  return "listen-" + day + month + year + "-" + randomHex8();
}

async function loadOrCreateInstallationId(): Promise<string> {
  if (Platform.OS === "web") {
    const saved = window.localStorage.getItem(INSTALLATION_STORAGE_KEY);
    if (saved !== null && UUID_PATTERN.test(saved)) {
      return saved;
    }

    const created = makeInstallationId();
    window.localStorage.setItem(INSTALLATION_STORAGE_KEY, created);
    return created;
  }

  const file = new File(Paths.document, INSTALLATION_STORAGE_FILE);
  if (file.exists) {
    const saved = (await file.text()).trim();
    if (UUID_PATTERN.test(saved)) {
      return saved;
    }
  }

  const created = makeInstallationId();
  if (!file.exists) {
    file.create();
  }
  file.write(created);
  return created;
}

let installationIdPromise: Promise<string> | null = null;

async function getInstallationId(): Promise<string> {
  if (installationIdPromise === null) {
    installationIdPromise = loadOrCreateInstallationId().catch(
      function resetFailedInstallationLoad(cause: unknown): never {
        installationIdPromise = null;
        throw cause;
      },
    );
  }
  return installationIdPromise;
}

/** Tạo event ID mới nhưng giữ installation ID ổn định qua các lần mở ứng dụng. */
export async function createListeningEventIdentity(
  now: Date,
): Promise<ListeningEventIdentity> {
  return {
    id: makeEventId(now),
    installationId: await getInstallationId(),
  };
}
