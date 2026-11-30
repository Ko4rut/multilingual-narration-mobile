import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { EMPTY_FILTERS, packageOptions, type PackageFilters as Filters } from "../services/package-filters";
import type { PublishedPackage } from "../types/packages";
type Option = { value: string; label: string };
export function PackageFilterControls({ records, value, onChange }: { records: PublishedPackage[]; value: Filters; onChange: (next: Filters) => void }) {
  const theme = useTheme();
  const [open,setOpen] = useState<keyof Filters | null>(null);
  const options = packageOptions(records);
  const groups: { key: keyof Filters; label: string; options: Option[] }[] = [
    { key:"region",label:"Khu vực",options:options.regions },
    { key:"language",label:"Ngôn ngữ",options:options.languages },
    { key:"category",label:"Danh mục",options:options.categories },
    { key:"status",label:"Trạng thái",options:[{value:"available",label:"Có thể tải"},{value:"installed",label:"Đã tải"},{value:"update",label:"Có bản cập nhật"}] },
    { key:"version",label:"Phiên bản",options:options.versions },
  ];
  const selected = groups.find(g=>g.key===open);
  const active = Object.values(value).some(Boolean);
  return <View style={styles.container}>
    <TextInput accessibilityLabel="Tìm gói thuyết minh" placeholder="Tìm tên gói, khu vực..."
      placeholderTextColor={theme.colors.textSecondary} value={value.query}
      onChangeText={query=>onChange({...value,query})}
      style={[styles.input,{backgroundColor:theme.colors.card,color:theme.colors.textPrimary}]} />
    <View style={styles.chips}>
      {groups.map(g=><Pressable key={g.key} accessibilityRole="button" onPress={()=>setOpen(g.key)}
        style={[styles.chip,{backgroundColor:value[g.key]?theme.colors.primary:theme.colors.card}]}>
        <ThemedText color={value[g.key]?"white":"textPrimary"}>{g.options.find(o=>o.value===value[g.key])?.label ?? g.label} ▾</ThemedText>
      </Pressable>)}
      {active && <Pressable accessibilityRole="button" onPress={()=>onChange({...EMPTY_FILTERS})} style={styles.chip}><ThemedText color="textSecondary">Xóa lọc</ThemedText></Pressable>}
    </View>
    <Modal visible={selected!==undefined} transparent animationType="slide" onRequestClose={()=>setOpen(null)}>
      <View style={styles.overlay}>
        <View style={[styles.sheet,{backgroundColor:theme.colors.background}]}>
          <ThemedText style={theme.typography.heading}>{selected?.label}</ThemedText>
          <ScrollView style={{maxHeight:340}}>
            {selected && [{value:"",label:"Tất cả"},...selected.options].map(o=><Pressable key={o.value}
              accessibilityRole="button" accessibilityState={{selected:value[selected.key]===o.value}}
              onPress={()=>{onChange({...value,[selected.key]:o.value});setOpen(null);}}
              style={[styles.option,{backgroundColor:value[selected.key]===o.value?theme.colors.card:theme.colors.background}]}>
              <ThemedText>{o.label}{value[selected.key]===o.value?" ✓":""}</ThemedText>
            </Pressable>)}
            {selected?.key==="category" && selected.options.length===0 && <ThemedText color="textSecondary">Chưa có thông tin danh mục từ Backend.</ThemedText>}
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={()=>setOpen(null)} style={styles.option}><ThemedText>Đóng</ThemedText></Pressable>
        </View>
      </View>
    </Modal>
  </View>;
}
const styles=StyleSheet.create({container:{gap:10},input:{borderRadius:10,paddingHorizontal:14,minHeight:44},chips:{flexDirection:"row",flexWrap:"wrap",gap:8},chip:{paddingHorizontal:12,paddingVertical:9,borderRadius:10},overlay:{flex:1,justifyContent:"flex-end",backgroundColor:"rgba(0,0,0,0.35)"},sheet:{padding:20,paddingBottom:36,borderTopLeftRadius:20,borderTopRightRadius:20,gap:12},option:{padding:14,borderRadius:8}});
