import assert from "node:assert/strict";
import { EMPTY_FILTERS, matchesPackage, packageOptions } from "../src/features/offline/services/package-filters.ts";
const p={package_name:"District 3 (English)",package_key:"region:d3|lang:en",region_id:"d3",language_id:"en",region_name:"District 3",language_name:"English",package_version:1,included_categories:[{id:"food",name:"Food"},{id:"history",name:"History"}]};
assert(matchesPackage(p,"available",{...EMPTY_FILTERS,category:"food",region:"d3",language:"en",status:"available",version:"1"}));
assert(matchesPackage(p,"installed",{...EMPTY_FILTERS,category:"history",query:"english"}));
assert(!matchesPackage(p,"available",{...EMPTY_FILTERS,category:"other"}));
assert(!matchesPackage(p,"available",{...EMPTY_FILTERS,status:"installed"}));
assert(!matchesPackage(p,"available",{...EMPTY_FILTERS,version:"2"}));
assert(!matchesPackage({...p,included_categories:undefined},"available",{...EMPTY_FILTERS,category:"food"}));
assert.equal(packageOptions([p,p]).categories.length,2);
// ID chỉ là value; tên hiển thị phải đến từ API, kể cả khi dữ liệu cũ thiếu tên.
const missingNames = { ...p, region_name: null, language_name: "  ", included_categories: [{ id: "unknown", name: "" }] };
const missingOptions = packageOptions([missingNames]);
assert.deepEqual(missingOptions.regions, []);
assert.deepEqual(missingOptions.languages, []);
assert.deepEqual(missingOptions.categories, []);
const actualOptions = packageOptions([missingNames, p, { ...p, region_name: undefined, language_name: null }]);
assert.deepEqual(actualOptions.regions, [{ value: "d3", label: "District 3" }]);
assert.deepEqual(actualOptions.languages, [{ value: "en", label: "English" }]);
assert.deepEqual(actualOptions.categories, [{ value: "food", label: "Food" }, { value: "history", label: "History" }]);
// Catalog được ưu tiên hơn metadata local cũ.
const preferred = packageOptions([p, { ...p, region_name: "Old district" }]);
assert.equal(preferred.regions[0].label, "District 3");
console.log("Package filter cases passed");
