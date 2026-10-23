const LEGACY_BED_TYPE_LABELS = {
  single: "Bedsheet + Pillow (Single)",
  double: "Bedsheet + Pillow (Double)",
};

const cleanBedType = (bedType) =>
  typeof bedType === "string" ? bedType.trim() : "";

export function normalizePlanBedType(bedType) {
  const cleanedBedType = cleanBedType(bedType);
  const legacyLabel = LEGACY_BED_TYPE_LABELS[cleanedBedType.toLowerCase()];

  return legacyLabel || cleanedBedType;
}

export function arePlanBedTypesEqual(firstBedType, secondBedType) {
  return (
    normalizePlanBedType(firstBedType).toLowerCase() ===
    normalizePlanBedType(secondBedType).toLowerCase()
  );
}

export function getDefaultPlanBedType(categories = []) {
  const activeCategory = categories.find(
    (category) => cleanBedType(category?.name) && category.status !== "INACTIVE"
  );
  const firstNamedCategory = categories.find((category) =>
    cleanBedType(category?.name)
  );

  return cleanBedType(activeCategory?.name || firstNamedCategory?.name);
}

export function getDefaultPlanName(bedType, itemQuantity = 1) {
  const quantity = Math.max(1, Number(itemQuantity) || 1);
  const categoryName = normalizePlanBedType(bedType) || "Item";

  return `${quantity} × ${categoryName} / Month`;
}

export function getPlanBedTypeOptions(categories = [], currentBedType = "") {
  const options = [];
  const seenBedTypes = new Set();

  categories.forEach((category) => {
    const value = cleanBedType(category?.name);
    const key = value.toLowerCase();
    if (!value || seenBedTypes.has(key)) return;

    seenBedTypes.add(key);
    options.push({
      value,
      label: category.status === "INACTIVE" ? `${value} (Inactive)` : value,
      disabled:
        category.status === "INACTIVE" &&
        !arePlanBedTypesEqual(value, currentBedType),
    });
  });

  const cleanedCurrentBedType = cleanBedType(currentBedType);
  const normalizedCurrentBedType = normalizePlanBedType(cleanedCurrentBedType);
  const hasCurrentBedType = options.some((option) =>
    arePlanBedTypesEqual(option.value, normalizedCurrentBedType)
  );

  if (cleanedCurrentBedType && !hasCurrentBedType) {
    options.push({
      value: cleanedCurrentBedType,
      label: `${normalizedCurrentBedType} (Legacy plan)`,
      disabled: false,
    });
  }

  return options;
}

export function getPlanBedTypeGroups(categories = [], plans = []) {
  const groups = [];
  const seenBedTypes = new Set();

  const addGroup = (bedType) => {
    const value = normalizePlanBedType(bedType);
    const key = value.toLowerCase();
    if (!value || seenBedTypes.has(key)) return;

    seenBedTypes.add(key);
    groups.push({ key, value, label: `${value} Plans` });
  };

  categories.forEach((category) => addGroup(category?.name));
  plans.forEach((plan) => addGroup(plan?.bedType));

  return groups;
}
