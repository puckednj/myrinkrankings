p = "src/App.jsx"
s = open(p).read()

# 1. Add h.restaurant to hasAnyHours
target_1 = "    hasStr(h.pro_shop) ||\n    hasStr(h.food) ||"
replace_1 = "    hasStr(h.pro_shop) ||\n    hasStr(h.restaurant) ||\n    hasStr(h.food) ||"
assert target_1 in s, "target_1 not found"
s = s.replace(target_1, replace_1, 1)

# 2. Add restaurant to adminHoursForm state
target_2 = """  const [adminHoursForm, setAdminHoursForm] = useState({
    building: '',
    pro_shop: '',
    food: '',
    bar: '',
  });"""
replace_2 = """  const [adminHoursForm, setAdminHoursForm] = useState({
    building: '',
    pro_shop: '',
    restaurant: '',
    food: '',
    bar: '',
  });"""
assert target_2 in s, "target_2 not found"
s = s.replace(target_2, replace_2, 1)

# 3. Add restaurant to handleSelectAdminHoursRink and handleAdminSaveHours
target_3 = """    setAdminHoursForm({
      building: existing.building || '',
      pro_shop: existing.pro_shop || '',
      food: existing.food || existing.snack_bar || '',
      bar: existing.bar || existing.bar_restaurant || '',
    });"""
replace_3 = """    setAdminHoursForm({
      building: existing.building || '',
      pro_shop: existing.pro_shop || '',
      restaurant: existing.restaurant || '',
      food: existing.food || existing.snack_bar || '',
      bar: existing.bar || existing.bar_restaurant || '',
    });"""
assert target_3 in s, "target_3 not found"
s = s.replace(target_3, replace_3, 1)

target_4 = """      const payload = {
        building: adminHoursForm.building.trim(),
        pro_shop: adminHoursForm.pro_shop.trim(),
        food: adminHoursForm.food.trim(),
        bar: adminHoursForm.bar.trim(),
        updated_at: monthYear,
      };"""
replace_4 = """      const payload = {
        building: adminHoursForm.building.trim(),
        pro_shop: adminHoursForm.pro_shop.trim(),
        restaurant: adminHoursForm.restaurant.trim(),
        food: adminHoursForm.food.trim(),
        bar: adminHoursForm.bar.trim(),
        updated_at: monthYear,
      };"""
assert target_4 in s, "target_4 not found"
s = s.replace(target_4, replace_4, 1)

# 4. Shrink mini Clock pills to subtle w-5 h-5 micro-pills that blend in cleanly
old_pill_block_start = 'className={`w-6 h-6 rounded-full border inline-flex items-center justify-center shrink-0 transition active:scale-90 ${'
new_pill_block = """className={`w-5 h-5 rounded-full border inline-flex items-center justify-center shrink-0 transition active:scale-90 ${
                                isLight
                                  ? 'bg-slate-100/90 hover:bg-slate-200/80 text-slate-500 hover:text-slate-800 border-slate-200/90'
                                  : 'bg-white/[0.05] hover:bg-white/[0.12] text-zinc-400 hover:text-zinc-200 border-white/[0.09]'
                              }`}
                            >
                              <Clock className="w-2.5 h-2.5" />"""

import re
pattern = re.compile(
    r'className=\{`w-6 h-6 rounded-full border inline-flex items-center justify-center shrink-0 transition active:scale-90 \$\{.*?\}`\}\s*>\s*<Clock className="w-3 h-3" />',
    re.DOTALL
)
s, count = pattern.subn(new_pill_block, s)
assert count == 3, f"Expected 3 mini clock pills to shrink, got {count}"

# Also include restaurant in the Food & Dining mini-clock visibility check
target_food_vis = "selectedRink.amenity_hours?.food || selectedRink.amenity_hours?.snack_bar || ''"
replace_food_vis = "selectedRink.amenity_hours?.restaurant || selectedRink.amenity_hours?.food || selectedRink.amenity_hours?.snack_bar || ''"
assert target_food_vis in s, "target_food_vis not found"
s = s.replace(target_food_vis, replace_food_vis, 1)

# 5. Include separate Restaurant hours row in Hours modal when set (or for Full Sit-Down Restaurant)
target_modal_rows = """            {(() => {
              const foodTierTitle =
                normalizeFoodTierLabel(selectedRink) !== 'Not Verified'
                  ? `Food & Dining · ${normalizeFoodTierLabel(selectedRink)}`
                  : 'Food & Dining';
              const foodHoursVal =
                selectedRink.amenity_hours?.food || selectedRink.amenity_hours?.snack_bar;
              const barHoursVal =
                selectedRink.amenity_hours?.bar || selectedRink.amenity_hours?.bar_restaurant;

              const allHourRows = [
                {
                  key: 'building',
                  label: 'Building / Rink Doors',
                  value: selectedRink.amenity_hours?.building,
                  fallback: 'Typically opens 30–45 min before first ice slot',
                },
                {
                  key: 'pro_shop',
                  label: 'Pro Shop & Sharpening',
                  value: selectedRink.amenity_hours?.pro_shop,
                  fallback: selectedRink.pro_shop_status || 'Hours not listed yet',
                },
                {
                  key: 'food',
                  label: foodTierTitle,
                  value: foodHoursVal,
                  fallback: hasStaffedFood(selectedRink)
                    ? 'Varies by game/tournament schedule'
                    : normalizeFoodTierLabel(selectedRink),
                },
                {
                  key: 'bar',
                  label: 'Bar / Lounge',
                  value: barHoursVal,
                  fallback: hasOnSiteBar(selectedRink) ? 'Hours not listed yet' : 'None on-site',
                },
              ];

              const visibleRows =
                hoursFocus === 'pro_shop'
                  ? allHourRows.filter((r) => r.key === 'pro_shop')
                  : hoursFocus === 'food'
                  ? allHourRows.filter((r) => r.key === 'food')
                  : hoursFocus === 'bar'
                  ? allHourRows.filter((r) => r.key === 'bar')
                  : allHourRows;"""

replace_modal_rows = """            {(() => {
              const foodLabel = normalizeFoodTierLabel(selectedRink);
              const restaurantHoursVal = selectedRink.amenity_hours?.restaurant;
              const foodHoursVal =
                selectedRink.amenity_hours?.food || selectedRink.amenity_hours?.snack_bar;
              const barHoursVal =
                selectedRink.amenity_hours?.bar || selectedRink.amenity_hours?.bar_restaurant;
              const hasRestaurantRow =
                Boolean(restaurantHoursVal && restaurantHoursVal.trim()) ||
                foodLabel === 'Full Sit-Down Restaurant';

              const foodCounterTitle =
                foodLabel !== 'Not Verified' && foodLabel !== 'Full Sit-Down Restaurant'
                  ? `Snack Bar / Food Counter · ${foodLabel}`
                  : 'Snack Bar / Food Counter';

              const allHourRows = [
                {
                  key: 'building',
                  label: 'Building / Rink Doors',
                  value: selectedRink.amenity_hours?.building,
                  fallback: 'Typically opens 30–45 min before first ice slot',
                },
                {
                  key: 'pro_shop',
                  label: 'Pro Shop & Sharpening',
                  value: selectedRink.amenity_hours?.pro_shop,
                  fallback: selectedRink.pro_shop_status || 'Hours not listed yet',
                },
                ...(hasRestaurantRow
                  ? [
                      {
                        key: 'restaurant',
                        label: 'Restaurant (Sit-Down)',
                        value: restaurantHoursVal,
                        fallback: 'Hours not listed yet',
                      },
                    ]
                  : []),
                ...(!hasRestaurantRow || Boolean(foodHoursVal && foodHoursVal.trim())
                  ? [
                      {
                        key: 'food',
                        label: foodCounterTitle,
                        value: foodHoursVal,
                        fallback: hasStaffedFood(selectedRink)
                          ? 'Varies by game/tournament schedule'
                          : foodLabel,
                      },
                    ]
                  : []),
                {
                  key: 'bar',
                  label: 'Bar / Lounge',
                  value: barHoursVal,
                  fallback: hasOnSiteBar(selectedRink) ? 'Hours not listed yet' : 'None on-site',
                },
              ];

              const visibleRows =
                hoursFocus === 'pro_shop'
                  ? allHourRows.filter((r) => r.key === 'pro_shop')
                  : hoursFocus === 'food'
                  ? allHourRows.filter((r) => r.key === 'restaurant' || r.key === 'food')
                  : hoursFocus === 'bar'
                  ? allHourRows.filter((r) => r.key === 'bar')
                  : allHourRows;"""

assert target_modal_rows in s, "target_modal_rows not found"
s = s.replace(target_modal_rows, replace_modal_rows, 1)

# 6. Update mailto template & Admin Amenity Hours Editor to include separate Restaurant field
target_mailto = "`Building Doors:\\nPro Shop / Sharpening:\\nFood & Dining:\\nBar / Lounge:\\n`"
replace_mailto = "`Building Doors:\\nPro Shop / Sharpening:\\nRestaurant (if separate):\\nSnack Bar / Food Counter:\\nBar / Lounge:\\n`"
assert target_mailto in s, "target_mailto not found"
s = s.replace(target_mailto, replace_mailto, 1)

target_admin_input = """                      <div>
                        <label className={`block text-[11px] font-bold mb-1 ${isLight ? 'text-slate-600' : 'text-zinc-400'}`}>
                          Food &amp; Dining (Restaurant / Elevated Counter / Snack Bar)
                        </label>"""
replace_admin_input = """                      <div>
                        <label className={`block text-[11px] font-bold mb-1 ${isLight ? 'text-slate-600' : 'text-zinc-400'}`}>
                          Restaurant (If Separate from Snack Bar)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g., Wed-Sun 12p-9p (Leave blank if none)"
                          value={adminHoursForm.restaurant}
                          onChange={(e) => setAdminHoursForm({ ...adminHoursForm, restaurant: e.target.value })}
                          className={`w-full border rounded-xl px-3 py-2 text-xs focus:outline-none ${
                            isLight
                              ? 'bg-white border-slate-300 text-slate-900'
                              : 'bg-[#181B20] border-white/[0.1] text-white'
                          }`}
                        />
                      </div>

                      <div>
                        <label className={`block text-[11px] font-bold mb-1 ${isLight ? 'text-slate-600' : 'text-zinc-400'}`}>
                          Snack Bar / Food Counter
                        </label>"""
assert target_admin_input in s, "target_admin_input not found"
s = s.replace(target_admin_input, replace_admin_input, 1)

open(p, "w").write(s)
print("Successfully patched src/App.jsx")
