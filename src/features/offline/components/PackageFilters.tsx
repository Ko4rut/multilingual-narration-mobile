/** Hộp chọn bộ lọc gói; không gọi API hoặc sửa Package. */
import { useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { EMPTY_FILTERS, packageOptions, type FilterOption, type PackageFilters as Filters } from "../services/package-filters";
import type { PublishedPackage } from "../types/packages";

type FilterKey = keyof Filters;
interface FilterGroup {
  key: FilterKey;
  label: string;
  options: FilterOption[];
}
interface Props {
  records: PublishedPackage[];
  value: Filters;
  onChange(next: Filters): void;
}

function selectedLabel(group: FilterGroup, value: string): string {
  for (const option of group.options) {
    if (option.value === value) {
      return option.label;
    }
  }
  return group.label;
}

export function PackageFilterControls({ records, value, onChange }: Props) {
  const theme = useTheme();
  const [open, setOpen] = useState<FilterKey | null>(null);
  const options = packageOptions(records);
  const groups: FilterGroup[] = [
    { key: "region", label: "Region", options: options.regions },
    { key: "language", label: "Language", options: options.languages },
    { key: "category", label: "Category", options: options.categories },
  ];

  function closeSheet(): void {
    setOpen(null);
  }
  function resetFilters(): void {
    onChange({ ...EMPTY_FILTERS });
  }
  function selectOption(key: FilterKey, selectedValue: string): void {
    onChange({ ...value, [key]: selectedValue });
    closeSheet();
  }

  // Chuẩn bị danh sách nút và nhóm đang chọn trước khi render JSX.
  let selectedGroup: FilterGroup | null = null;
  let hasActiveFilter = false;
  const chips: ReactNode[] = [];
  for (const group of groups) {
    if (group.key === open) {
      selectedGroup = group;
    }
    let backgroundColor = theme.colors.card;
    let textColor = theme.colors.textPrimary;
    if (value[group.key]) {
      hasActiveFilter = true;
      backgroundColor = theme.colors.primary;
      textColor = theme.colors.white;
    }
    chips.push(
      <Pressable key={group.key} accessibilityRole="button"
        onPress={function openGroup() { setOpen(group.key); }}
        style={[styles.chip, { backgroundColor }]}>
        <ThemedText style={{ color: textColor }}>{selectedLabel(group, value[group.key])} ▾</ThemedText>
      </Pressable>,
    );
  }

  // Mỗi lựa chọn giữ ID gốc của Backend, không dùng tên làm khóa lọc.
  const optionRows: ReactNode[] = [];
  if (selectedGroup !== null) {
    const group = selectedGroup;
    const choices = [{ value: "", label: "All" }, ...group.options];
    for (const option of choices) {
      const isSelected = value[group.key] === option.value;
      let backgroundColor = theme.colors.background;
      let label = option.label;
      if (isSelected) {
        backgroundColor = theme.colors.card;
        label += " ✓";
      }
      optionRows.push(
        <Pressable key={option.value} accessibilityRole="button"
          accessibilityState={{ selected: isSelected }}
          onPress={function choose() { selectOption(group.key, option.value); }}
          style={[styles.option, { backgroundColor }]}>
          <ThemedText>{label}</ThemedText>
        </Pressable>,
      );
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.chips}>
        {chips}
        {hasActiveFilter && (
          <Pressable accessibilityRole="button" onPress={resetFilters} style={styles.chip}>
            <ThemedText color="textSecondary">Clear filters</ThemedText>
          </Pressable>
        )}
      </View>
      <Modal visible={selectedGroup !== null} transparent animationType="slide" onRequestClose={closeSheet}>
        <View style={styles.overlay}>
          <Pressable
            accessibilityLabel="Close filter"
            accessibilityRole="button"
            onPress={closeSheet}
            style={styles.backdrop}
          />
          <View style={[styles.sheet, { backgroundColor: theme.colors.background }]}>
            <ThemedText style={theme.typography.heading}>{selectedGroup?.label}</ThemedText>
            <ScrollView style={styles.options}>
              {optionRows}
              {selectedGroup !== null && selectedGroup.options.length === 0 && (
                <ThemedText color="textSecondary">No {selectedGroup.label.toLocaleLowerCase()} data is available. Refresh the list while online to retrieve names from the backend.</ThemedText>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10 },
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  sheet: { padding: 20, paddingBottom: 36, borderTopLeftRadius: 20, borderTopRightRadius: 20, gap: 12 },
  options: { maxHeight: 340 },
  option: { padding: 14, borderRadius: 8 },
});
