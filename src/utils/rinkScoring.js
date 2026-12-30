export const SCORING_RUBRIC_VERSION = '100pt-v2-45-25-30-work';

function isDefinedBool(val) {
  return val === true || val === false;
}

function hasText(val) {
  return (
    typeof val === 'string' &&
    val.trim().length > 0 &&
    !/^(none|no|n\/a|unverified|unknown|baseline pending)$/i.test(val.trim())
  );
}

/**
 * Computes 100-point baseline score and Data Verified % across:
 * - Facility (45 pts): Sheets (15), Gym & Training (12 max: gym 7, training 5),
 *   ADA (5), Parking (5: huge/overflow 3, standard 2, paid-only 0),
 *   Water bottle filling station (3), Rubber flooring lobby/common (2),
 *   Working lobby monitors (3).
 * - Pro Shop & Food (25 pts): Pro Shop (12: full 12, sharpening+essentials 8,
 *   desk/vending essentials 4, none 0), Food (9: full restaurant 9, snack bar 6,
 *   vending 3, none 0), Bar/Lounge (4).
 * - Viewing, Comfort & Work Setup (30 pts): Heated viewing (5), Overhead bleacher heaters (4),
 *   Clear glass & sightlines (4), Rubber flooring around sheets (3), Streaming (4),
 *   Remote work parent setup up to 10 pts (Wi-Fi 4, power outlets 3, work tables 3).
 *
 * Unconfirmed slots receive modest baseline credit so mid-pack rinks land around 67-77,
 * flagship rinks land around 85-89, and verified/well-equipped rinks can reach the 90s
 * without requiring major renovations.
 */
export function computeConfirmedRinkScore(rink = {}) {
  let points = 0;
  let verifiedSlots = 0;
  let totalSlots = 0;

  const track = (isVerified, earnedPts, unverifiedPts = 0) => {
    totalSlots += 1;
    if (isVerified) {
      verifiedSlots += 1;
      points += Number(earnedPts) || 0;
    } else {
      points += Number(unverifiedPts) || 0;
    }
  };

  // 1. FACILITY (45 pts)
  const sheetsNum = Number(rink.sheets);
  const hasSheets = Number.isFinite(sheetsNum) && sheetsNum > 0;
  let sheetPts = 0;
  if (hasSheets) {
    if (sheetsNum >= 4) sheetPts = 15;
    else if (sheetsNum >= 2) sheetPts = 10;
    else sheetPts = 5;
  }
  track(hasSheets, sheetPts, 8);

  const hasGymVerified =
    isDefinedBool(rink.has_gym) ||
    isDefinedBool(rink.weight_room) ||
    Boolean(rink.gym_verified) ||
    hasText(rink.gym_status);
  const gymEarned =
    rink.has_gym === true || rink.weight_room === true || rink.gym_verified === true ? 7 : 0;

  const hasTrainingVerified =
    isDefinedBool(rink.has_synthetic_ice) ||
    isDefinedBool(rink.shooting_room) ||
    Boolean(rink.training_verified) ||
    hasText(rink.training_status) ||
    hasText(rink.off_ice_training);
  const trainingEarned =
    rink.has_synthetic_ice === true || rink.shooting_room === true || rink.training_verified === true
      ? 5
      : 0;

  const gymTrainingPts = Math.min(12, gymEarned + trainingEarned);
  const hasAnyGymOrTrainingVerified = hasGymVerified || hasTrainingVerified;
  totalSlots += 1;
  if (hasAnyGymOrTrainingVerified) {
    verifiedSlots += 1;
    points += gymTrainingPts;
  } else {
    points += 3;
  }

  const adaVerified =
    isDefinedBool(rink.wheelchair_accessible) ||
    isDefinedBool(rink.wheelchair_access_verified) ||
    hasText(rink.wheelchair_accessible_status);
  const adaEarned =
    rink.wheelchair_accessible === true ||
    rink.wheelchair_access_verified === true ||
    /^(yes|accessible|full)$/i.test(String(rink.wheelchair_accessible_status || '').trim())
      ? 5
      : 0;
  track(adaVerified, adaEarned, 4);

  const lotRaw = String(rink.parking_lot_size || '').toLowerCase();
  const hasParkingData = hasText(rink.parking_lot_size) || isDefinedBool(rink.parking_is_paid);
  let parkingPts = 0;
  if (hasParkingData && rink.parking_is_paid !== true) {
    if (/huge|overflow|tourney|tournament|massive|multi-lot/.test(lotRaw)) parkingPts = 3;
    else if (/standard|large|garage|lot|parking/.test(lotRaw)) parkingPts = 2;
  }
  track(hasParkingData, parkingPts, 2);

  const waterVerified = Boolean(rink.water_bottle_fillers_verified) || (Number(rink.condition_rating_count || 0) > 0 && isDefinedBool(rink.water_bottle_fillers));
  track(waterVerified, waterVerified && rink.water_bottle_fillers === true ? 3 : 0, 2);

  const floorText = String(rink.skate_friendly_floors || '').toLowerCase();
  const lobbyFloorVerified = hasText(rink.skate_friendly_floors);
  const lobbyFloorPts =
    lobbyFloorVerified &&
    /rubber|matting|full|common|lobby/.test(floorText) &&
    !/none|concrete\s*only/i.test(floorText)
      ? 2
      : 0;
  track(lobbyFloorVerified, lobbyFloorPts, 1);

  const monitorText = String(rink.locker_room_monitors || '').toLowerCase();
  const monitorVerified = hasText(rink.locker_room_monitors) || /none|no\b/i.test(monitorText);
  const monitorPts =
    monitorVerified && !/none|no\b|off\b|broken|out\b/i.test(monitorText) ? 3 : 0;
  track(monitorVerified, monitorPts, 2);

  // 2. PRO SHOP & FOOD (25 pts)
  const tierVal =
    rink.pro_shop_tier !== null && rink.pro_shop_tier !== undefined
      ? Number(rink.pro_shop_tier)
      : null;
  const shopText = String(rink.pro_shop_status || '').toLowerCase();
  const shopVerified =
    tierVal !== null || hasText(rink.pro_shop_status) || isDefinedBool(rink.has_hockey_vending);
  let shopPts = 0;
  if (shopVerified) {
    if (tierVal === 3 || /full\s*pro\s*shop/.test(shopText)) shopPts = 12;
    else if (tierVal === 2 || (/sharpening/.test(shopText) && /essential|tape|lace/.test(shopText)))
      shopPts = 8;
    else if (
      tierVal === 1 ||
      rink.has_hockey_vending === true ||
      /vending|essential|desk/.test(shopText)
    )
      shopPts = 4;
  }
  track(shopVerified, shopPts, 6);

  const foodText = String(rink.food_options || '').toLowerCase();
  const hospTier =
    rink.hospitality_tier !== null && rink.hospitality_tier !== undefined
      ? Number(rink.hospitality_tier)
      : null;
  const foodVerified = hasText(rink.food_options) || hospTier !== null;
  let foodPts = 0;
  if (foodVerified) {
    if (hospTier >= 3 || /restaurant|sit[-\s]?down|full\s*menu|elevated/.test(foodText)) foodPts = 9;
    else if (hospTier === 2 || /snack\s*bar|concession|cafe|grill/.test(foodText)) foodPts = 6;
    else if (hospTier === 1 || /vending/.test(foodText)) foodPts = 3;
  }
  track(foodVerified, foodPts, 4);

  const barVerified = isDefinedBool(rink.has_bar_restaurant) || Boolean(rink.amenity_hours?.bar);
  track(barVerified, barVerified && rink.has_bar_restaurant === true ? 4 : 0, 2);

  // 3. VIEWING, COMFORT & WORK SETUP (30 pts)
  const heatedViewingVerified =
    hasText(rink.viewing_comfort) || isDefinedBool(rink.heated_viewing_verified);
  const heatedViewingPts =
    heatedViewingVerified && !/none|no\b|unheated/i.test(String(rink.viewing_comfort || ''))
      ? 5
      : 0;
  track(heatedViewingVerified, heatedViewingPts, 4);

  const bleachersVerified =
    isDefinedBool(rink.overhead_bleacher_heaters) ||
    Boolean(rink.overhead_bleacher_heaters_verified);
  const bleachersPts =
    bleachersVerified &&
    (rink.overhead_bleacher_heaters === true || rink.overhead_bleacher_heaters_verified === true)
      ? 4
      : 0;
  track(bleachersVerified, bleachersPts, 2);

  const glassVerified =
    hasText(rink.glass_clarity) ||
    hasText(rink.sightlines_notes) ||
    Boolean(rink.glass_verified);
  const glassPts =
    glassVerified &&
    !/none|no\b|poor|blocked/i.test(`${rink.glass_clarity || ''} ${rink.sightlines_notes || ''}`)
      ? 4
      : 0;
  track(glassVerified, glassPts, 3);

  const sheetFloorVerified =
    isDefinedBool(rink.corner_padded_mats) ||
    Boolean(rink.corner_mats_verified) ||
    /rubber|mat/i.test(floorText);
  const sheetFloorPts =
    sheetFloorVerified &&
    (rink.corner_padded_mats === true ||
      Boolean(rink.corner_mats_verified) ||
      /full\s*rubber|around\s*sheet/i.test(floorText))
      ? 3
      : 0;
  track(sheetFloorVerified, sheetFloorPts, 2);

  const streamVerified =
    hasText(rink.streaming_provider) || /none|no\b/i.test(String(rink.streaming_provider || ''));
  track(streamVerified, hasText(rink.streaming_provider) ? 4 : 0, 3);

  // Remote work parent setup: Wi-Fi (4) + Power outlets (3) + Work tables (3) = 10 pts max
  const wifiVerified = isDefinedBool(rink.has_wifi);
  track(wifiVerified, wifiVerified && rink.has_wifi === true ? 4 : 0, 3);

  const outletsVerified = isDefinedBool(rink.has_power_outlets);
  track(outletsVerified, outletsVerified && rink.has_power_outlets === true ? 3 : 0, 2);

  const tablesVerified = isDefinedBool(rink.has_work_tables);
  track(tablesVerified, tablesVerified && rink.has_work_tables === true ? 3 : 0, 2);

  const baselineScore = Math.max(0, Math.min(100, Math.round(points)));
  const verifiedPct = totalSlots > 0 ? Math.round((verifiedSlots / totalSlots) * 100) : 0;

  return {
    baseline_score: baselineScore,
    verified_pct: verifiedPct,
    verified_slots: verifiedSlots,
    total_slots: totalSlots,
  };
}
