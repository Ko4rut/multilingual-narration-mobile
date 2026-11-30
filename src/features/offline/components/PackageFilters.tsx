/** Thanh tìm kiếm và hộp chọn bộ lọc; không gọi API hoặc sửa Package. */
import { useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { EMPTY_FILTERS, packageOptions, type FilterOption, type PackageFilters as Filters } from "../services/package-filters";
import type { PublishedPackage } from "../types/packages";

type FilterKey = Exclude<keyof Filters, "query">;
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
    { key: "region", label: "Khu vực", options: options.regions },
    { key: "language", label: "Ngôn ngữ", options: options.languages },
    { key: "category", label: "Danh mục", options: options.categories },
    { key: "status", label: "Trạng thái", options: [
      { value: "available", label: "Có thể tải" },
      { value: "installed", label: "Đã tải" },
      { value: "update", label: "Có bản cập nhật" },
    ] },
    { key: "version", label: "Phiên bản", options: options.versions },
  ];

  function closeSheet(): void {
    setOpen(null);
  }
  function changeQuery(query: string): void {
    onChange({ ...value, query });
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
  let hasActiveFilter = value.query.length > 0;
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
    const choices = [{ value: "", label: "Tất cả" }, ...group.options];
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
      <TextInput accessibilityLabel="Tìm gói thuyết minh" placeholder="Tìm tên gói, khu vực..."
        placeholderTextColor={theme.colors.textSecondary} value={value.query}
        onChangeText={changeQuery}
        style={[styles.input, { backgroundColor: theme.colors.card, color: theme.colors.textPrimary }]} />
      <View style={styles.chips}>
        {chips}
        {hasActiveFilter && (
          <Pressable accessibilityRole="button" onPress={resetFilters} style={styles.chip}>
            <ThemedText color="textSecondary">Xóa lọc</ThemedText>
          </Pressable>
        )}
      </View>
      <Modal visible={selectedGroup !== null} transparent animationType="slide" onRequestClose={closeSheet}>
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: theme.colors.background }]}>
            <ThemedText style={theme.typography.heading}>{selectedGroup?.label}</ThemedText>
            <ScrollView style={styles.options}>
              {optionRows}
              {selectedGroup !== null && selectedGroup.options.length === 0 && (
                <ThemedText color="textSecondary">Chưa có dữ liệu {selectedGroup.label.toLocaleLowerCase()}. Làm mới danh sách khi có mạng để nhận tên từ Backend.</ThemedText>
              )}
            </ScrollView>
            <Pressable accessibilityRole="button" onPress={closeSheet} style={styles.option}>
              <ThemedText>Đóng</ThemedText>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  input: { borderRadius: 10, paddingHorizontal: 14, minHeight: 44 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10 },
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.35)" },
  sheet: { padding: 20, paddingBottom: 36, borderTopLeftRadius: 20, borderTopRightRadius: 20, gap: 12 },
  options: { maxHeight: 340 },
  option: { padding: 14, borderRadius: 8 },
});
